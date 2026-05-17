/**
 * /api/automations
 *
 * GET  — List all automations for the authenticated user.
 * POST — Deploy a new automation from a template + config (status: inactive).
 *
 * Both routes require a valid Better Auth session (401 if missing).
 * All inputs validated with Zod. Errors returned as:
 *   { error: { code: string, message: string, details?: unknown } }
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { deployAutomation } from "@/lib/automations/deploy";
import { listAutomationsForUser } from "@/lib/automations/lifecycle";
import { logger } from "@/lib/logger";
import {
  TemplateNotFoundError,
  TemplateConfigInvalidError,
  MissingConnectionError,
  UnresolvedPlaceholderError,
  NotImplementedError,
} from "@/lib/templates/errors";
import { N8nError } from "@/lib/n8n/errors";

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
// GET /api/automations
// ---------------------------------------------------------------------------

export async function GET(_request: NextRequest): Promise<NextResponse> {
  // Auth
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return errorResponse("UNAUTHORIZED", "Je bent niet ingelogd.", 401);
  }

  const userId = session.user.id;

  try {
    const automationList = await listAutomationsForUser(userId);
    return NextResponse.json({ automations: automationList }, { status: 200 });
  } catch (err: unknown) {
    logger.warn(
      { userId, "error.code": err instanceof Error ? err.name : "UNKNOWN" },
      "GET /api/automations: failed to list automations",
    );
    return errorResponse(
      "INTERNAL_ERROR",
      "Er ging iets mis bij het ophalen van je automatiseringen.",
      500,
    );
  }
}

// ---------------------------------------------------------------------------
// POST /api/automations
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  // Auth
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return errorResponse("UNAUTHORIZED", "Je bent niet ingelogd.", 401);
  }

  const userId = session.user.id;

  // Parse + validate body
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("BAD_REQUEST", "Request body moet geldige JSON zijn.", 400);
  }

  const parseResult = createAutomationSchema.safeParse(body);
  if (!parseResult.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      "Ongeldige invoer.",
      400,
      parseResult.error.issues,
    );
  }

  const { templateSlug, name, config } = parseResult.data;

  try {
    const automation = await deployAutomation({ userId, templateSlug, name, config });
    return NextResponse.json({ automation }, { status: 201 });
  } catch (err: unknown) {
    // Template not found
    if (err instanceof TemplateNotFoundError) {
      return errorResponse(
        "TEMPLATE_NOT_FOUND",
        `Template "${templateSlug}" bestaat niet.`,
        400,
      );
    }

    // Invalid config
    if (err instanceof TemplateConfigInvalidError) {
      return errorResponse(
        "TEMPLATE_CONFIG_INVALID",
        "De configuratie is ongeldig.",
        400,
        err.zodError.issues,
      );
    }

    // Missing connection (user must re-auth)
    if (err instanceof MissingConnectionError) {
      return errorResponse(
        "MISSING_CONNECTION",
        `Je hebt geen actieve verbinding voor ${err.provider}. Verbind je account opnieuw.`,
        404,
      );
    }

    // Unresolved placeholders or not-implemented (programmer errors)
    if (err instanceof UnresolvedPlaceholderError || err instanceof NotImplementedError) {
      logger.warn(
        { userId, templateSlug, "error.code": err.name, message: err.message },
        "POST /api/automations: injection error",
      );
      return errorResponse(
        "INJECTION_ERROR",
        "Er ging iets mis bij het klaarmaken van je automatisering.",
        500,
      );
    }

    // n8n errors
    if (err instanceof N8nError) {
      logger.warn(
        {
          userId,
          templateSlug,
          stage: "n8n-create",
          "error.code": err.name,
        },
        "POST /api/automations: n8n error",
      );
      return errorResponse(
        "N8N_ERROR",
        "De automatiseringsmotor kon de workflow niet aanmaken.",
        500,
      );
    }

    // Unexpected errors
    logger.warn(
      {
        userId,
        templateSlug,
        "error.code": err instanceof Error ? err.name : "UNKNOWN",
      },
      "POST /api/automations: unexpected error",
    );
    return errorResponse(
      "INTERNAL_ERROR",
      "Er ging iets mis. Probeer het nog eens.",
      500,
    );
  }
}
