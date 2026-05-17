/**
 * Shared types for the error translation layer.
 *
 * This file is types-only — no runtime values. Dictionary entries and the
 * `translateError` function live in their respective modules.
 *
 * Design rationale:
 *   Errors carry more than just a user-facing string: they have an HTTP status
 *   (so API routes can use the right code), a severity (so the UI picks the
 *   right toast variant), and an optional action (so toasts can show a CTA
 *   like "Verbind Gmail"). A flat t.errors.* string map loses all of that.
 */

// ---------------------------------------------------------------------------
// ErrorCode — stable machine-readable codes
// ---------------------------------------------------------------------------

/**
 * All known error codes in the system.
 *
 * Adding a new code here forces you to add a dictionary entry (type system
 * enforces full coverage via Record<ErrorCode, ...>).
 */
export type ErrorCode =
  | "N8N_AUTH"
  | "N8N_NOT_FOUND"
  | "N8N_VALIDATION"
  | "N8N_DOWN"
  | "N8N_NETWORK"
  | "MISSING_CONNECTION_GMAIL"
  | "MISSING_CONNECTION_OTHER"
  | "OAUTH_EXPIRED"
  | "UNRESOLVED_PLACEHOLDER"
  | "UNKNOWN";

// ---------------------------------------------------------------------------
// TranslatedError — the shape returned by translateError()
// ---------------------------------------------------------------------------

export type TranslatedError = {
  /** Stable machine-readable code — e.g. "N8N_AUTH", "MISSING_CONNECTION_GMAIL". */
  code: ErrorCode;

  /**
   * Dutch sentence shown to the user.
   * Must never contain English jargon, stack traces, or raw error messages.
   */
  userMessage: string;

  /** UI severity — drives toast variant / callout colour. */
  severity: "info" | "warning" | "error";

  /**
   * Optional CTA to show alongside the error message.
   * `label` is the button text; `href` is the target URL.
   */
  action?: {
    label: string;
    href?: string;
  };

  /**
   * HTTP status code for API route responses.
   * Chosen per the spec:
   *   MISSING_CONNECTION   → 400
   *   N8N_NOT_FOUND        → 404
   *   OAUTH_EXPIRED        → 401
   *   N8N_DOWN / NETWORK   → 503
   *   Everything else      → 500
   */
  httpStatus: number;

  /**
   * Pino log level for server-side logging.
   * "warn" for user-caused issues (missing connection), "error" for
   * internal/infra problems (n8n auth, unknown errors).
   */
  logSeverity: "warn" | "error";
};
