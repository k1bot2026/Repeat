/**
 * /api/automations/[id]
 *
 * GET    — Fetch a single automation owned by the authenticated user.
 * DELETE — Delete an automation (n8n workflow + DB row).
 *
 * Both routes require a valid Better Auth session (401 if missing).
 * Errors returned as: { error: { code, message, action } }
 *
 * Error handling is centralised via translateError() + respondWithError()
 * (TASK-025).
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { getAutomation, deleteAutomation, AutomationNotFoundError } from "@/lib/automations/lifecycle";
import { translateError } from "@/lib/errors/translate";
import { respondWithError } from "@/lib/errors/respond";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// GET /api/automations/[id]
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

  try {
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
    return NextResponse.json({ automation }, { status: 200 });
  } catch (err: unknown) {
    const translated = translateError(err);
    return respondWithError(translated, {
      userId,
      automationId: id,
      route: "GET /api/automations/[id]",
    });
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
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Je bent niet ingelogd.", action: null } },
      { status: 401 },
    );
  }

  const { id } = await params;
  const userId = session.user.id;

  try {
    await deleteAutomation(id, userId);
    // 204 No Content — no body
    return new NextResponse(null, { status: 204 });
  } catch (err: unknown) {
    // AutomationNotFoundError: specific 404 (not wired through the dictionary
    // as it's an app-layer 404, not an n8n 404)
    if (err instanceof AutomationNotFoundError) {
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

    const translated = translateError(err);
    return respondWithError(translated, {
      userId,
      automationId: id,
      route: "DELETE /api/automations/[id]",
    });
  }
}
