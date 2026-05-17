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
import { randomBytes } from "crypto";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { buildGmailAuthUrl } from "@/lib/oauth/gmail";
import { OAUTH_STATE_COOKIE, signState } from "@/lib/oauth/state";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

const STATE_COOKIE_TTL_SECONDS = 60 * 10;

export async function GET(request: NextRequest): Promise<NextResponse> {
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
