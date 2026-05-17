/**
 * GET /api/oauth/gmail/start
 *
 * Initiates the Gmail OAuth 2.0 flow.
 * - Requires authentication (returns 401 otherwise).
 * - Generates a cryptographically random `state` value.
 * - Stores state in a signed HttpOnly cookie (TTL: 10 minutes) with the user ID.
 * - Redirects to Google's OAuth authorization URL.
 *
 * State cookie format: "<userId>:<state>" signed via HMAC-SHA256 with SESSION_SECRET.
 * This avoids a DB round-trip for the state check and is the standard Next.js pattern.
 */

import { type NextRequest, NextResponse } from "next/server";
import { randomBytes, createHmac } from "crypto";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { buildGmailAuthUrl } from "@/lib/oauth/gmail";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

/** State cookie name. */
export const OAUTH_STATE_COOKIE = "gmail_oauth_state";

/** TTL for the state cookie: 10 minutes. */
const STATE_COOKIE_TTL_SECONDS = 60 * 10;

/**
 * Sign a value with HMAC-SHA256 using the session secret.
 * Returns "<value>.<signature_hex>".
 */
export function signState(value: string): string {
  const sig = createHmac("sha256", env.SESSION_SECRET)
    .update(value)
    .digest("hex");
  return `${value}.${sig}`;
}

/**
 * Verify and extract the raw value from a signed state string.
 * Returns null if the signature is invalid.
 */
export function verifySignedState(signed: string): string | null {
  const lastDot = signed.lastIndexOf(".");
  if (lastDot === -1) return null;
  const value = signed.slice(0, lastDot);
  const expectedSigned = signState(value);
  // Constant-time comparison to prevent timing attacks.
  if (signed.length !== expectedSigned.length) return null;
  let diff = 0;
  for (let i = 0; i < signed.length; i++) {
    diff |= signed.charCodeAt(i) ^ expectedSigned.charCodeAt(i);
  }
  return diff === 0 ? value : null;
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  // Auth check
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session) {
    logger.warn({ path: request.nextUrl.pathname }, "Unauthenticated Gmail OAuth start attempt");
    return NextResponse.json(
      { error: { code: "UNAUTHORIZED", message: "Niet ingelogd." } },
      { status: 401 },
    );
  }

  const userId = session.user.id;
  const state = randomBytes(32).toString("hex");
  // Cookie payload: "<userId>:<state>"
  const cookiePayload = `${userId}:${state}`;
  const signedPayload = signState(cookiePayload);

  const authUrl = buildGmailAuthUrl(state);

  logger.info({ userId }, "Starting Gmail OAuth flow");

  const response = NextResponse.redirect(authUrl);
  response.cookies.set(OAUTH_STATE_COOKIE, signedPayload, {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: STATE_COOKIE_TTL_SECONDS,
    path: "/",
  });

  return response;
}
