/**
 * POST /api/ai/parse-intent
 *
 * Browser-facing endpoint: authenticated user submits a Dutch free-text description
 * and receives a matched template slug + draft config.
 *
 * Auth: Better Auth session (browser cookie). 401 if no session.
 * Rate-limit: 5 calls per user per minute (in-memory map; Redis-backed post-PoC).
 *
 * Privacy:
 *  - Raw user input is NEVER logged (it may contain sensitive business info).
 *  - Log only: { userId, latencyMs, tokensIn, tokensOut, templateSlug, confidence }
 *  - Token counts and latency are not returned to the client.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { parseIntent } from "@/lib/ai/intent-parser";
import { IntentParseError } from "@/lib/ai/intent-parser.types";
import type { ParsedIntent } from "@/lib/ai/intent-parser.types";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// Rate limiter — simple in-memory map (5 calls / user / minute)
// ---------------------------------------------------------------------------

/** Map: userId → list of call timestamps (ms) */
const rateLimitStore = new Map<string, number[]>();

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 60_000; // 1 minute

/**
 * Returns true if the user is within the rate limit (call allowed).
 * Mutates the store to record this call.
 */
function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const windowStart = now - RATE_LIMIT_WINDOW_MS;

  const calls = (rateLimitStore.get(userId) ?? []).filter(
    (ts) => ts >= windowStart,
  );

  if (calls.length >= RATE_LIMIT_MAX) {
    return false;
  }

  calls.push(now);
  rateLimitStore.set(userId, calls);
  return true;
}

// ---------------------------------------------------------------------------
// Input schema
// ---------------------------------------------------------------------------

const parseIntentBodySchema = z.object({
  input: z.string().min(1, "input is required"),
});

// ---------------------------------------------------------------------------
// Error response helper
// ---------------------------------------------------------------------------

function errorResponse(
  code: string,
  message: string,
  status: number,
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status });
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── 1. Auth ────────────────────────────────────────────────────────────────
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    return errorResponse("UNAUTHORIZED", "Authentication required.", 401);
  }

  const userId = session.user.id;

  // ── 2. Rate limit ──────────────────────────────────────────────────────────
  if (!checkRateLimit(userId)) {
    logger.info({ userId }, "intent-parser: rate limit exceeded");
    return errorResponse(
      "RATE_LIMITED",
      "Te veel verzoeken. Wacht even en probeer het opnieuw.",
      429,
    );
  }

  // ── 3. Parse + validate body ───────────────────────────────────────────────
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("BAD_REQUEST", "Request body must be valid JSON.", 400);
  }

  const parseResult = parseIntentBodySchema.safeParse(body);
  if (!parseResult.success) {
    return errorResponse(
      "VALIDATION_ERROR",
      "Invalid request body: 'input' string is required.",
      400,
    );
  }

  const { input } = parseResult.data;

  // ── 4. Parse intent ────────────────────────────────────────────────────────
  let intent: ParsedIntent;

  try {
    const result = await parseIntent(input, { userId });
    intent = result.intent;
    // tokensIn, tokensOut, latencyMs are logged inside parseIntent — not returned to client.
  } catch (caughtError: unknown) {
    if (caughtError instanceof IntentParseError) {
      logger.warn(
        {
          userId,
          errorName: caughtError.name,
          errorMessage: caughtError.message,
        },
        "intent-parser: IntentParseError in route handler",
      );

      return errorResponse(
        "SERVICE_UNAVAILABLE",
        "Even niet gelukt. Probeer het over een paar tellen opnieuw.",
        503,
      );
    }

    // Unexpected error
    logger.error(
      {
        userId,
        error: caughtError instanceof Error ? caughtError.name : "unknown",
      },
      "intent-parser: unexpected error in route handler",
    );

    return errorResponse(
      "INTERNAL_ERROR",
      "Er ging iets mis. Probeer het nog eens.",
      500,
    );
  }

  // ── 5. Return parsed intent (no metadata) ─────────────────────────────────
  return NextResponse.json({ intent }, { status: 200 });
}
