/**
 * TokenExpiredError — marker class for OAuth refresh failures.
 *
 * Thrown when a silent token refresh attempt fails (e.g. the user revoked
 * access in Google, or the refresh token expired).
 *
 * Why a dedicated class and not a string flag?
 *   - `translateError()` uses `instanceof` checks. A class is the only way to
 *     reliably detect this error type without fragile string matching.
 *   - Co-locating it in lib/oauth/ keeps it near the refresh logic.
 *   - TASK-025 judgement call: `lib/oauth/gmail.ts` currently doesn't throw a
 *     typed error on refresh failure — callers catch generic errors. This class
 *     establishes the contract so refresh failure can be wrapped here in future.
 *
 * Usage:
 *   throw new TokenExpiredError("gmail", originalError);
 *
 * The `translateError` function maps this to OAUTH_EXPIRED → Dutch message.
 */

export class TokenExpiredError extends Error {
  /** OAuth provider that failed (e.g. "gmail", "outlook"). */
  readonly provider: string;

  constructor(provider: string, cause?: unknown) {
    super(`OAuth token expired or refresh failed for provider "${provider}"`);
    this.name = "TokenExpiredError";
    this.provider = provider;
    // Preserve the underlying cause for logging (never sent to the client).
    this.cause = cause;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
