/**
 * Typed error hierarchy for the n8n REST API client.
 *
 * All errors extend `N8nError` so callers can catch a single base class or
 * narrow to a specific subclass for tailored handling.
 *
 * Error mapping table:
 *   HTTP 400            → N8nValidationError
 *   HTTP 401 / 403      → N8nAuthError
 *   HTTP 404            → N8nNotFoundError
 *   HTTP 5xx            → N8nServerError
 *   Network / timeout   → N8nNetworkError
 */

// ---------------------------------------------------------------------------
// Base error
// ---------------------------------------------------------------------------

/**
 * Base class for all n8n client errors.
 *
 * `statusCode` is present for HTTP-originated errors; absent for network
 * failures where no HTTP response was received.
 */
export class N8nError extends Error {
  readonly statusCode: number | undefined;
  /** Raw response body text, if available. */
  readonly body: string | undefined;

  constructor(message: string, statusCode?: number, body?: string) {
    super(message);
    this.name = "N8nError";
    this.statusCode = statusCode;
    this.body = body;
    // Maintain proper prototype chain in transpiled code.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// HTTP-originated subclasses
// ---------------------------------------------------------------------------

/**
 * Thrown when n8n returns HTTP 401 or 403.
 *
 * Likely causes: missing or expired API key, insufficient permissions.
 * Translation hint: "Je verbinding met de automatiseringsmotor is niet geautoriseerd."
 */
export class N8nAuthError extends N8nError {
  constructor(body?: string) {
    super("n8n authentication failed (401/403)", 401, body);
    this.name = "N8nAuthError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when n8n returns HTTP 404.
 *
 * Likely causes: workflow/execution/credential ID does not exist.
 * Translation hint: "De aangevraagde automatisering bestaat niet (meer)."
 */
export class N8nNotFoundError extends N8nError {
  constructor(body?: string) {
    super("n8n resource not found (404)", 404, body);
    this.name = "N8nNotFoundError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when n8n returns HTTP 400 (invalid request body / validation failure).
 *
 * Likely causes: malformed workflow JSON, missing required fields.
 * Translation hint: "De automatisering kon niet worden aangemaakt door een ongeldige configuratie."
 */
export class N8nValidationError extends N8nError {
  constructor(body?: string) {
    super("n8n validation error (400)", 400, body);
    this.name = "N8nValidationError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * Thrown when n8n returns HTTP 5xx.
 *
 * Likely causes: n8n is down, crashing, or overloaded.
 * Translation hint: "De automatiseringsmotor is tijdelijk niet beschikbaar. We proberen het opnieuw."
 */
export class N8nServerError extends N8nError {
  constructor(statusCode: number, body?: string) {
    super(`n8n server error (${statusCode})`, statusCode, body);
    this.name = "N8nServerError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// Network / infrastructure error
// ---------------------------------------------------------------------------

/**
 * Thrown when the HTTP request cannot be completed at the network level:
 * - DNS / ECONNREFUSED / ECONNRESET
 * - AbortController timeout
 * - Any `fetch` rejection that isn't an HTTP response
 *
 * Translation hint: "We kunnen de automatiseringsmotor niet bereiken. Controleer de verbinding."
 */
export class N8nNetworkError extends N8nError {
  /** Original cause (e.g., the native fetch Error or DOMException). */
  override readonly cause: unknown;

  constructor(message: string, cause?: unknown) {
    super(message, undefined, undefined);
    this.name = "N8nNetworkError";
    this.cause = cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// HTTP status → error factory
// ---------------------------------------------------------------------------

/**
 * Map an HTTP status code + body to the appropriate typed N8nError subclass.
 * Used internally by the client after receiving a non-2xx response.
 */
export function mapHttpError(statusCode: number, body: string): N8nError {
  if (statusCode === 400) return new N8nValidationError(body);
  if (statusCode === 401 || statusCode === 403) return new N8nAuthError(body);
  if (statusCode === 404) return new N8nNotFoundError(body);
  if (statusCode >= 500) return new N8nServerError(statusCode, body);
  // Other 4xx — treat as validation-ish
  return new N8nError(`n8n returned HTTP ${statusCode}`, statusCode, body);
}
