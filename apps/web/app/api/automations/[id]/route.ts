/**
 * /api/automations/[id]
 *
 * GET    — Fetch a single automation owned by the authenticated user.
 * DELETE — Delete an automation (n8n workflow + DB row).
 *
 * Both routes require a valid Better Auth session (401 if missing).
 * Errors returned as: { error: { code, message, details? } }
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { getAutomation, deleteAutomation, AutomationNotFoundError } from "@/lib/automations/lifecycle";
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
// GET /api/automations/[id]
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

  try {
    const automation = await getAutomation(id, userId);
    if (!automation) {
      return errorResponse(
        "NOT_FOUND",
        "Automatisering niet gevonden.",
        404,
      );
    }
    return NextResponse.json({ automation }, { status: 200 });
  } catch (err: unknown) {
    logger.warn(
      { userId, automationId: id, "error.code": err instanceof Error ? err.name : "UNKNOWN" },
      "GET /api/automations/[id]: unexpected error",
    );
    return errorResponse("INTERNAL_ERROR", "Er ging iets mis.", 500);
  }
}

// ---------------------------------------------------------------------------
// DELETE /api/automations/[id]
// ---------------------------------------------------------------------------

export async function DELETE(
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
    await deleteAutomation(id, userId);
    // 204 No Content — no body
    return new NextResponse(null, { status: 204 });
  } catch (err: unknown) {
    if (err instanceof AutomationNotFoundError) {
      return errorResponse("NOT_FOUND", "Automatisering niet gevonden.", 404);
    }

    if (err instanceof N8nError) {
      logger.warn(
        { userId, automationId: id, "error.code": err.name, stage: "delete" },
        "DELETE /api/automations/[id]: n8n error",
      );
      return errorResponse(
        "N8N_ERROR",
        "De automatiseringsmotor kon de workflow niet verwijderen.",
        500,
      );
    }

    logger.warn(
      { userId, automationId: id, "error.code": err instanceof Error ? err.name : "UNKNOWN" },
      "DELETE /api/automations/[id]: unexpected error",
    );
    return errorResponse("INTERNAL_ERROR", "Er ging iets mis.", 500);
  }
}
