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
 *
 * Error handling is centralised via translateError() + respondWithError()
 * (TASK-025).
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { getAutomation } from "@/lib/automations/lifecycle";
import { syncRunsForAutomation } from "@/lib/automations/runs-sync";
import { listRunsByAutomation } from "@/lib/db/queries/runs";
import { translateError } from "@/lib/errors/translate";
import { respondWithError } from "@/lib/errors/respond";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// GET /api/automations/[id]/runs
// ---------------------------------------------------------------------------

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Je bent niet ingelogd.", action: null } },
      { status: 401 },
    );
  }

  const { id } = await params;
  const userId = session.user.id;

  // Load automation and verify ownership.
  // getAutomation returns null if not found OR if user doesn't own it.
  const automation = await getAutomation(id, userId);
  if (!automation) {
    return NextResponse.json(
      {
        error: {
          code: "NOT_FOUND",
          message: "Automatisering niet gevonden.",
          action: null,
        },
      },
      { status: 404 },
    );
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
    const translated = translateError(err);
    return respondWithError(translated, {
      userId,
      automationId: id,
      route: "GET /api/automations/[id]/runs",
    });
  }

  return NextResponse.json({ runs, syncedAt }, { status: 200 });
}
