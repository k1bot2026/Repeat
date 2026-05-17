/**
 * Signed-state helpers for OAuth flows.
 *
 * State value (typically "<userId>:<random>") is stored in an HttpOnly cookie
 * signed with HMAC-SHA256 using SESSION_SECRET. The signature lets us verify
 * the cookie wasn't tampered with, without a DB round-trip.
 *
 * Moved out of `app/api/oauth/gmail/start/route.ts` because Next.js 15 only
 * permits a fixed set of named exports from `route.ts` files (GET, POST,
 * runtime, dynamic, etc.) — `signState`/`verifySignedState` failed the
 * typed-Route export check.
 */

import { createHmac } from "crypto";
import { env } from "@/lib/env";

/** Gmail OAuth state cookie name. */
export const OAUTH_STATE_COOKIE = "gmail_oauth_state";

/**
 * Sign a value with HMAC-SHA256 using the session secret.
 * Returns "<value>.<signature_hex>".
 */
export function signState(value: string): string {
  const sig = createHmac("sha256", env.SESSION_SECRET).update(value).digest("hex");
  return `${value}.${sig}`;
}

/**
 * Verify and extract the raw value from a signed state string.
 * Returns null if the signature is invalid. Uses constant-time comparison.
 */
export function verifySignedState(signed: string): string | null {
  const lastDot = signed.lastIndexOf(".");
  if (lastDot === -1) return null;
  const value = signed.slice(0, lastDot);
  const expectedSigned = signState(value);
  if (signed.length !== expectedSigned.length) return null;
  let diff = 0;
  for (let i = 0; i < signed.length; i++) {
    diff |= signed.charCodeAt(i) ^ expectedSigned.charCodeAt(i);
  }
  return diff === 0 ? value : null;
}
