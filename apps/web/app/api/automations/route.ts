/**
 * /api/automations
 *
 * GET  — List all automations for the authenticated user.
 * POST — Deploy a new automation from a template + config (status: inactive).
 *
 * Both routes require a valid Better Auth session (401 if missing).
 * All inputs validated with Zod. Errors returned as:
 *   { error: { code: string, message: string, action: {...}|null } }
 *
 * Error handling is centralised via translateError() + respondWithError()
 * (TASK-025).
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { deployAutomation } from "@/lib/automations/deploy";
import { listAutomationsForUser } from "@/lib/automations/lifecycle";
import { translateError } from "@/lib/errors/translate";
import { respondWithError } from "@/lib/errors/respond";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// Input schema
// ---------------------------------------------------------------------------

const createAutomationSchema = z.object({
  templateSlug: z.string().min(1, "templateSlug is required"),
  name: z.string().min(1, "name is required").max(200, "name is too long"),
  config: z.unknown(),
});

// ---------------------------------------------------------------------------
// GET /api/automations
// ---------------------------------------------------------------------------

export async function GET(_request: NextRequest): Promise<NextResponse> {
  // Auth
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Je bent niet ingelogd.", action: null } },
      { status: 401 },
    );
  }

  const userId = session.user.id;

  try {
    const automationList = await listAutomationsForUser(userId);
    return NextResponse.json({ automations: automationList }, { status: 200 });
  } catch (err: unknown) {
    const translated = translateError(err);
    return respondWithError(translated, { userId, route: "GET /api/automations" });
  }
}

// ---------------------------------------------------------------------------
// POST /api/automations
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Auth
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Je bent niet ingelogd.", action: null } },
      { status: 401 },
    );
  }

  const userId = session.user.id;

  // Parse + validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: { code: "BAD_REQUEST", message: "Request body moet geldige JSON zijn.", action: null } },
      { status: 400 },
    );
  }

  const parseResult = createAutomationSchema.safeParse(body);
  if (!parseResult.success) {
    return NextResponse.json(
      {
        error: {
          code: "VALIDATION_ERROR",
          message: "Ongeldige invoer.",
          action: null,
          details: parseResult.error.issues,
        },
      },
      { status: 400 },
    );
  }

  const { templateSlug, name, config } = parseResult.data;

  try {
    const automation = await deployAutomation({ userId, templateSlug, name, config });
    return NextResponse.json({ automation }, { status: 201 });
  } catch (err: unknown) {
    const translated = translateError(err);
    return respondWithError(translated, {
      userId,
      templateSlug,
      route: "POST /api/automations",
    });
  }
}
