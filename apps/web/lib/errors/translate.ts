/**
 * translateError — the single entry point for turning any thrown value into
 * a user-facing Dutch TranslatedError.
 *
 * Priority order (first match wins):
 *   1. Already a TranslatedError                  → passthrough
 *   2. MissingConnectionError (gmail)             → MISSING_CONNECTION_GMAIL
 *   3. MissingConnectionError (other provider)    → MISSING_CONNECTION_OTHER
 *   4. UnresolvedPlaceholderError                 → UNRESOLVED_PLACEHOLDER
 *   5. TokenExpiredError                          → OAUTH_EXPIRED
 *   6. N8nAuthError                               → N8N_AUTH
 *   7. N8nNotFoundError                           → N8N_NOT_FOUND
 *   8. N8nValidationError                         → N8N_VALIDATION
 *   9. N8nServerError                             → N8N_DOWN
 *  10. N8nNetworkError                            → N8N_NETWORK
 *  11. Anything else                              → UNKNOWN
 *
 * Contract:
 *   - NEVER throws. If translateError itself errors, it returns UNKNOWN.
 *   - Returns a fully-populated TranslatedError (all required fields set).
 *   - The original error's message is stashed in the non-user-facing `cause`
 *     field so log handlers can capture it without exposing it to the client.
 *
 * `cause` field convention:
 *   The returned object extends TranslatedError with an optional `cause` property
 *   (string or undefined). API route handlers log `cause`; they MUST NOT send it
 *   in the response body.
 */

import type { TranslatedError } from "@/lib/errors/types";
import { ERROR_DICTIONARY } from "@/lib/errors/dictionary";
import {
  MissingConnectionError,
  UnresolvedPlaceholderError,
} from "@/lib/templates/errors";
import { TokenExpiredError } from "@/lib/oauth/token-expired-error";
import {
  N8nAuthError,
  N8nNotFoundError,
  N8nValidationError,
  N8nServerError,
  N8nNetworkError,
} from "@/lib/n8n/errors";

// ---------------------------------------------------------------------------
// Extended TranslatedError — with internal-only cause field
// ---------------------------------------------------------------------------

export type TranslatedErrorWithCause = TranslatedError & {
  /**
   * Internal-only: the original error message or description.
   * Logged on the server. NEVER included in API response bodies.
   */
  cause?: string;
};

// ---------------------------------------------------------------------------
// Guard: detect passthrough (already a TranslatedError)
// ---------------------------------------------------------------------------

function isTranslatedError(err: unknown): err is TranslatedError {
  if (err === null || typeof err !== "object") return false;
  const e = err as Record<string, unknown>;
  return (
    typeof e["code"] === "string" &&
    typeof e["userMessage"] === "string" &&
    typeof e["httpStatus"] === "number"
  );
}

// ---------------------------------------------------------------------------
// Helper: extract a string cause from an unknown thrown value
// ---------------------------------------------------------------------------

function extractCause(err: unknown): string {
  if (err instanceof Error) return `${err.name}: ${err.message}`;
  if (typeof err === "string") return err;
  try {
    return JSON.stringify(err);
  } catch {
    return String(err);
  }
}

// ---------------------------------------------------------------------------
// Helper: build a TranslatedErrorWithCause from a dictionary code + cause
// ---------------------------------------------------------------------------

function fromDictionary(
  code: TranslatedError["code"],
  cause?: string,
): TranslatedErrorWithCause {
  return {
    code,
    ...ERROR_DICTIONARY[code],
    ...(cause !== undefined ? { cause } : {}),
  };
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Translate any thrown value into a user-facing Dutch TranslatedError.
 *
 * @param err - Any value: Error instance, string, null, etc.
 * @returns   A fully-populated TranslatedErrorWithCause. Never throws.
 */
export function translateError(err: unknown): TranslatedErrorWithCause {
  try {
    // 1. Passthrough — already translated
    if (isTranslatedError(err)) {
      return err as TranslatedErrorWithCause;
    }

    const cause = extractCause(err);

    // 2 + 3. MissingConnectionError
    if (err instanceof MissingConnectionError) {
      if (err.provider === "gmail") {
        return fromDictionary("MISSING_CONNECTION_GMAIL", cause);
      }
      // Other provider — interpolate provider name into userMessage
      const base = fromDictionary("MISSING_CONNECTION_OTHER", cause);
      return {
        ...base,
        userMessage: `Je hebt nog geen ${err.provider}-koppeling. Verbind je account eerst.`,
      };
    }

    // 4. UnresolvedPlaceholderError
    if (err instanceof UnresolvedPlaceholderError) {
      return fromDictionary("UNRESOLVED_PLACEHOLDER", cause);
    }

    // 5. TokenExpiredError
    if (err instanceof TokenExpiredError) {
      return fromDictionary("OAUTH_EXPIRED", cause);
    }

    // 6. N8nAuthError
    if (err instanceof N8nAuthError) {
      return fromDictionary("N8N_AUTH", cause);
    }

    // 7. N8nNotFoundError
    if (err instanceof N8nNotFoundError) {
      return fromDictionary("N8N_NOT_FOUND", cause);
    }

    // 8. N8nValidationError
    if (err instanceof N8nValidationError) {
      return fromDictionary("N8N_VALIDATION", cause);
    }

    // 9. N8nServerError
    if (err instanceof N8nServerError) {
      return fromDictionary("N8N_DOWN", cause);
    }

    // 10. N8nNetworkError
    if (err instanceof N8nNetworkError) {
      return fromDictionary("N8N_NETWORK", cause);
    }

    // 11. Catch-all
    return fromDictionary("UNKNOWN", cause);
  } catch {
    // translateError itself threw (should never happen) — hard fallback
    return {
      code: "UNKNOWN",
      ...ERROR_DICTIONARY["UNKNOWN"],
      cause: "translateError threw unexpectedly",
    };
  }
}

// ---------------------------------------------------------------------------
// translateExecutionError — specialised helper for runs-sync
// ---------------------------------------------------------------------------

/**
 * Translate the raw n8n execution error payload (from `resultData.error`) into
 * a user-facing Dutch message.
 *
 * Called by `mapExecutionToRun` when a run has status "failed".
 *
 * @param errorData - The `resultData.error` value from the n8n execution payload.
 * @returns         `{ code, userMessage }` to store in `runs.errorMessage`.
 */
export function translateExecutionError(
  errorData: unknown,
): { code: string; userMessage: string } {
  if (errorData === null || errorData === undefined) {
    return {
      code: "UNKNOWN",
      userMessage:
        "De automatisering liep ergens vast. Bekijk de details.",
    };
  }

  // n8n wraps execution errors with a `message` field. Try to match it to
  // known error patterns for better Dutch messages.
  const message =
    typeof errorData === "object" && errorData !== null
      ? String((errorData as Record<string, unknown>)["message"] ?? "")
      : String(errorData);

  const lc = message.toLowerCase();

  // Gmail/OAuth credential issues
  if (
    lc.includes("401") ||
    lc.includes("unauthorized") ||
    lc.includes("authentication") ||
    lc.includes("credential") ||
    lc.includes("oauth")
  ) {
    const entry = ERROR_DICTIONARY["OAUTH_EXPIRED"];
    return { code: "OAUTH_EXPIRED", userMessage: entry.userMessage };
  }

  // Network issues during execution
  if (
    lc.includes("econnrefused") ||
    lc.includes("timeout") ||
    lc.includes("network") ||
    lc.includes("fetch")
  ) {
    const entry = ERROR_DICTIONARY["N8N_NETWORK"];
    return { code: "N8N_NETWORK", userMessage: entry.userMessage };
  }

  // Fallback
  return {
    code: "UNKNOWN",
    userMessage:
      "De automatisering liep ergens vast. Bekijk de details.",
  };
}
