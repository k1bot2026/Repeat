/**
 * respondWithError — API route helper that converts a TranslatedError into a
 * properly-shaped NextResponse.
 *
 * Response shape:
 *   { "error": { "code": "<code>", "message": "<userMessage>", "action": <action|null> } }
 *
 * - `code`    — stable machine-readable code for the client.
 * - `message` — Dutch user-facing sentence. The ONLY text shown in the UI.
 * - `action`  — optional CTA (label + optional href). null if not present.
 *
 * The `cause` field from `TranslatedErrorWithCause` is deliberately NOT
 * included in the response body — it is logged server-side only.
 *
 * Logging:
 *   Uses the `logSeverity` from the TranslatedError to call either
 *   `logger.warn` or `logger.error`. The cause (original error) goes into
 *   the log payload so operators have full context.
 */

import { NextResponse } from "next/server";
import { logger } from "@/lib/logger";
import type { TranslatedError } from "@/lib/errors/types";
import type { TranslatedErrorWithCause } from "@/lib/errors/translate";

// ---------------------------------------------------------------------------
// API response shape
// ---------------------------------------------------------------------------

type ErrorResponseBody = {
  error: {
    code: string;
    message: string;
    action: TranslatedError["action"] | null;
  };
};

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Build a NextResponse from a translated error.
 *
 * @param translated - The output of `translateError()`.
 * @param context    - Optional extra fields added to the log entry (e.g.
 *                     `{ userId, automationId }`). Never appears in the
 *                     response body.
 */
export function respondWithError(
  translated: TranslatedErrorWithCause,
  context?: Record<string, unknown>,
): NextResponse {
  const body: ErrorResponseBody = {
    error: {
      code: translated.code,
      message: translated.userMessage,
      action: translated.action ?? null,
    },
  };

  // Log with the appropriate level. Include cause for debuggability.
  const logPayload = {
    ...context,
    errorCode: translated.code,
    httpStatus: translated.httpStatus,
    ...(translated.cause !== undefined ? { cause: translated.cause } : {}),
  };

  if (translated.logSeverity === "error") {
    logger.error(logPayload, `[error-translation] ${translated.code}`);
  } else {
    logger.warn(logPayload, `[error-translation] ${translated.code}`);
  }

  return NextResponse.json(body, { status: translated.httpStatus });
}
