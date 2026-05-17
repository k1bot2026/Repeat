/**
 * GET /api/automations/[id]/runs
 *
 * On-demand sync + list of recent runs for an automation.
 *
 * Flow:
 *   1. Authenticate session (401 if missing)
 *   2. Load automation + verify ownership (404 if not found or wrong user)
 *   3. Sync latest executions from n8n (best-effort — never throws)
 *   4. List runs from local DB
 *   5. Return { runs, syncedAt }
 *
 * `syncedAt` is the server-side ISO-8601 timestamp captured after sync ran.
 * The "Bijgewerkt om HH:MM" label in the UI uses this value.
 *
 * No POST/PUT — read-only endpoint.
 * n8n unavailability → 200 with stale local data (sync failure is logged).
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { getAutomation } from "@/lib/automations/lifecycle";
import { syncRunsForAutomation } from "@/lib/automations/runs-sync";
import { listRunsByAutomation } from "@/lib/db/queries/runs";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// Error response helper
// ---------------------------------------------------------------------------

function errorResponse(
  code: string,
  message: string,
  status: number,
): NextResponse {
  return NextResponse.json(
    { error: { code, message } },
    { status },
  );
}

// ---------------------------------------------------------------------------
// GET /api/automations/[id]/runs
// ---------------------------------------------------------------------------

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return errorResponse("UNAUTHORIZED", "Je bent niet ingelogd.", 401);
  }

  const { id } = await params;
  const userId = session.user.id;

  // Load automation and verify ownership.
  // getAutomation returns null if not found OR if user doesn't own it.
  const automation = await getAutomation(id, userId);
  if (!automation) {
    return errorResponse("NOT_FOUND", "Automatisering niet gevonden.", 404);
  }

  // Sync executions from n8n — best-effort, never throws.
  await syncRunsForAutomation(automation);

  // Capture the sync timestamp AFTER sync has completed.
  const syncedAt = new Date().toISOString();

  // Query local DB for the runs list.
  let runs;
  try {
    runs = await listRunsByAutomation(id, 20);
  } catch (err: unknown) {
    logger.warn(
      {
        userId,
        automationId: id,
        error: err instanceof Error ? err.message : String(err),
      },
      "GET /api/automations/[id]/runs: DB query failed",
    );
    return errorResponse("INTERNAL_ERROR", "Er ging iets mis.", 500);
  }

  return NextResponse.json({ runs, syncedAt }, { status: 200 });
}
