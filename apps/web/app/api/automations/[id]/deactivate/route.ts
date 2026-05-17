/**
 * POST /api/automations/[id]/deactivate
 *
 * Deactivate an existing automation (n8n workflow + update DB status to "inactive").
 *
 * Requires a valid Better Auth session (401 if missing).
 * Errors returned as: { error: { code, message, details? } }
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { deactivateAutomation, AutomationNotFoundError } from "@/lib/automations/lifecycle";
import { logger } from "@/lib/logger";
import { N8nError } from "@/lib/n8n/errors";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// Error response helper
// ---------------------------------------------------------------------------

function errorResponse(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status },
  );
}

// ---------------------------------------------------------------------------
// POST /api/automations/[id]/deactivate
// ---------------------------------------------------------------------------

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> },
): Promise<NextResponse> {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return errorResponse("UNAUTHORIZED", "Je bent niet ingelogd.", 401);
  }

  const { id } = await params;
  const userId = session.user.id;

  try {
    const automation = await deactivateAutomation(id, userId);
    return NextResponse.json({ automation }, { status: 200 });
  } catch (err: unknown) {
    if (err instanceof AutomationNotFoundError) {
      return errorResponse("NOT_FOUND", "Automatisering niet gevonden.", 404);
    }

    if (err instanceof N8nError) {
      logger.warn(
        { userId, automationId: id, "error.code": err.name, stage: "deactivate" },
        "POST /api/automations/[id]/deactivate: n8n error",
      );
      return errorResponse(
        "N8N_ERROR",
        "De automatiseringsmotor kon de workflow niet deactiveren.",
        500,
      );
    }

    logger.warn(
      { userId, automationId: id, "error.code": err instanceof Error ? err.name : "UNKNOWN" },
      "POST /api/automations/[id]/deactivate: unexpected error",
    );
    return errorResponse("INTERNAL_ERROR", "Er ging iets mis.", 500);
  }
}
