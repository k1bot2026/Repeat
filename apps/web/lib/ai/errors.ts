/**
 * Typed AI error classes for the Repeat AI client.
 *
 * All errors that can be thrown by `generateStructured` and `classify` are
 * mapped from AI SDK / Bedrock errors into one of these four classes so
 * callers have a stable, typed error surface.
 *
 * Hierarchy:
 *   AiError (base)
 *   ├── AiRateLimitError   — HTTP 429 or throttling response from Bedrock
 *   ├── AiTimeoutError     — Request exceeded deadline / retry budget exhausted
 *   ├── AiInvalidResponseError — Model output could not be parsed / validated
 *   └── AiNetworkError     — Connectivity failure or unexpected HTTP error
 */

import {
  APICallError,
  RetryError,
  NoObjectGeneratedError,
  TypeValidationError,
  JSONParseError,
  AISDKError,
} from "ai";

// ---------------------------------------------------------------------------
// Base class
// ---------------------------------------------------------------------------

/**
 * Base class for all AI client errors.
 * Carry the original cause so call sites can log it at debug level if needed.
 */
export class AiError extends Error {
  public override readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "AiError";
    this.cause = cause;
    // Restore prototype chain for `instanceof` checks across module boundaries.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// Specific error subclasses
// ---------------------------------------------------------------------------

/** Bedrock returned HTTP 429 or a throttling error code. */
export class AiRateLimitError extends AiError {
  constructor(cause?: unknown) {
    super("AI rate limit exceeded. Retry after a short delay.", cause);
    this.name = "AiRateLimitError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * The request exceeded the configured deadline or the AI SDK exhausted its
 * internal retry budget (RetryError with reason "maxRetriesExceeded").
 */
export class AiTimeoutError extends AiError {
  constructor(cause?: unknown) {
    super("AI request timed out or max retries exceeded.", cause);
    this.name = "AiTimeoutError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/**
 * The model returned output that could not be parsed as valid JSON or failed
 * Zod schema validation after the AI SDK's built-in retry.
 */
export class AiInvalidResponseError extends AiError {
  constructor(cause?: unknown) {
    super("AI returned an invalid or unexpected response.", cause);
    this.name = "AiInvalidResponseError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

/** Network-level failure: DNS error, TCP reset, unexpected HTTP status. */
export class AiNetworkError extends AiError {
  constructor(cause?: unknown) {
    super("AI request failed due to a network error.", cause);
    this.name = "AiNetworkError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// Error mapping
// ---------------------------------------------------------------------------

/**
 * Map an unknown error thrown by the AI SDK / Bedrock into a typed `AiError`.
 *
 * Mapping rules:
 *   - HTTP 429                 → AiRateLimitError
 *   - "ThrottlingException"    → AiRateLimitError
 *   - RetryError               → AiTimeoutError
 *   - NoObjectGeneratedError   → AiInvalidResponseError
 *   - TypeValidationError      → AiInvalidResponseError
 *   - JSONParseError           → AiInvalidResponseError
 *   - APICallError (non-429)   → AiNetworkError
 *   - anything else            → AiNetworkError (safe fallback)
 */
export function mapAiError(error: unknown): AiError {
  // Rate-limit: HTTP 429 or Bedrock "ThrottlingException"
  if (APICallError.isInstance(error)) {
    const isRateLimit =
      error.statusCode === 429 ||
      (typeof error.message === "string" &&
        error.message.toLowerCase().includes("throttling"));
    if (isRateLimit) {
      return new AiRateLimitError(error);
    }
    return new AiNetworkError(error);
  }

  // Retry budget exhausted → treat as timeout
  if (RetryError.isInstance(error)) {
    return new AiTimeoutError(error);
  }

  // Model produced no parseable object
  if (NoObjectGeneratedError.isInstance(error)) {
    return new AiInvalidResponseError(error);
  }

  // Zod schema validation failure
  if (TypeValidationError.isInstance(error)) {
    return new AiInvalidResponseError(error);
  }

  // JSON parse failure
  if (JSONParseError.isInstance(error)) {
    return new AiInvalidResponseError(error);
  }

  // Generic AI SDK error — treat as network/unknown
  if (AISDKError.isInstance(error)) {
    return new AiNetworkError(error);
  }

  // Non-SDK error (e.g. Node.js ECONNREFUSED, ETIMEDOUT)
  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("timeout") || msg.includes("etimedout") || msg.includes("econnreset")) {
      return new AiTimeoutError(error);
    }
    return new AiNetworkError(error);
  }

  return new AiNetworkError(error);
}
