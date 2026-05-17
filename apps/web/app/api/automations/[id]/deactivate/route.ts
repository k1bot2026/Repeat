/**
 * POST /api/automations/[id]/deactivate
 *
 * Deactivate an existing automation (n8n workflow + update DB status to "inactive").
 *
 * Requires a valid Better Auth session (401 if missing).
 * Errors returned as: { error: { code, message, action } }
 *
 * Error handling is centralised via translateError() + respondWithError()
 * (TASK-025).
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { deactivateAutomation, AutomationNotFoundError } from "@/lib/automations/lifecycle";
import { translateError } from "@/lib/errors/translate";
import { respondWithError } from "@/lib/errors/respond";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// POST /api/automations/[id]/deactivate
// ---------------------------------------------------------------------------

export async function POST(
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
    const automation = await deactivateAutomation(id, userId);
    return NextResponse.json({ automation }, { status: 200 });
  } catch (err: unknown) {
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
      route: "POST /api/automations/[id]/deactivate",
    });
  }
}
