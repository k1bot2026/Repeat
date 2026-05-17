/**
 * GET /api/oauth/gmail/callback?code=...&state=...
 *
 * Handles the OAuth 2.0 callback from Google after user authorization.
 *
 * Flow:
 * 1. Validate `state` against signed cookie (CSRF protection).
 * 2. Exchange `code` for access + refresh tokens.
 * 3. Fetch Gmail address via userinfo endpoint.
 * 4. Encrypt tokens with AES-256-GCM.
 * 5. Insert `connections` row with encrypted metadata.
 * 6. Create matching n8n credential via TASK-013 client.
 * 7. Update connection row with n8n_credential_id.
 * 8. Redirect to /instellingen/verbindingen?status=connected.
 *
 * On any failure: redirect to /instellingen/verbindingen?error=<code>
 * Error codes map to Dutch messages via t.connections.errors.*.
 */

import { type NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import {
  exchangeCodeForTokens,
  fetchGmailUserInfo,
  encryptTokens,
  GmailOAuthError,
} from "@/lib/oauth/gmail";
import { createConnection, updateConnectionN8nCredentialId } from "@/lib/db/queries/connections";
import { createN8nClient } from "@/lib/n8n/client";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { OAUTH_STATE_COOKIE, verifySignedState } from "@/app/api/oauth/gmail/start/route";

const CONNECTIONS_PATH = "/instellingen/verbindingen";

/** Build the success redirect URL. */
function successUrl(): string {
  return `${env.NEXT_PUBLIC_APP_URL}${CONNECTIONS_PATH}?status=connected`;
}

/** Build an error redirect URL with a Dutch-mapped error code. */
function errorUrl(code: string): string {
  return `${env.NEXT_PUBLIC_APP_URL}${CONNECTIONS_PATH}?error=${encodeURIComponent(code)}`;
}

/** Map a GmailOAuthErrorCode to a query-param error code used in redirects. */
function mapErrorCode(err: unknown): string {
  if (err instanceof GmailOAuthError) {
    switch (err.code) {
      case "state_mismatch":
        return "state_mismatch";
      case "token_exchange_failed":
        return "token_exchange";
      case "fetch_user_info_failed":
        return "fetch_user_info";
      case "save_connection_failed":
        return "save_connection";
      case "n8n_credential_failed":
        return "n8n_credential";
      default:
        return "unknown";
    }
  }
  return "unknown";
}

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");
  const stateParam = searchParams.get("state");

  // -------------------------------------------------------------------------
  // 1. Validate state (CSRF)
  // -------------------------------------------------------------------------
  const signedCookie = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
  if (!signedCookie || !stateParam || !code) {
    logger.warn("Gmail callback missing required params or cookie");
    return NextResponse.redirect(errorUrl("state_mismatch"));
  }

  const cookiePayload = verifySignedState(signedCookie);
  if (!cookiePayload) {
    logger.warn("Gmail callback: cookie signature invalid");
    return NextResponse.redirect(errorUrl("state_mismatch"));
  }

  // Cookie payload format: "<userId>:<state>"
  const colonIdx = cookiePayload.indexOf(":");
  if (colonIdx === -1) {
    logger.warn("Gmail callback: malformed cookie payload");
    return NextResponse.redirect(errorUrl("state_mismatch"));
  }

  const cookieUserId = cookiePayload.slice(0, colonIdx);
  const cookieState = cookiePayload.slice(colonIdx + 1);

  if (cookieState !== stateParam) {
    logger.warn({ cookieUserId }, "Gmail callback: state mismatch");
    return NextResponse.redirect(errorUrl("state_mismatch"));
  }

  // -------------------------------------------------------------------------
  // 2. Verify session matches cookie userId
  // -------------------------------------------------------------------------
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session || session.user.id !== cookieUserId) {
    logger.warn({ cookieUserId }, "Gmail callback: session/user mismatch or not authenticated");
    return NextResponse.redirect(errorUrl("state_mismatch"));
  }

  const userId = session.user.id;

  // Clear the state cookie immediately
  const clearCookieResponse = new NextResponse();
  clearCookieResponse.cookies.delete(OAUTH_STATE_COOKIE);

  // -------------------------------------------------------------------------
  // 3. Exchange code for tokens
  // -------------------------------------------------------------------------
  let tokenResponse: Awaited<ReturnType<typeof exchangeCodeForTokens>>;
  try {
    tokenResponse = await exchangeCodeForTokens(code);
  } catch (err) {
    logger.error({ userId, err: err instanceof Error ? err.message : String(err) }, "Gmail token exchange failed");
    return NextResponse.redirect(errorUrl(mapErrorCode(err)));
  }

  // -------------------------------------------------------------------------
  // 4. Fetch Gmail address
  // -------------------------------------------------------------------------
  let userInfo: Awaited<ReturnType<typeof fetchGmailUserInfo>>;
  try {
    userInfo = await fetchGmailUserInfo(tokenResponse.access_token);
  } catch (err) {
    logger.error({ userId, err: err instanceof Error ? err.message : String(err) }, "Gmail userinfo fetch failed");
    return NextResponse.redirect(errorUrl(mapErrorCode(err)));
  }

  // -------------------------------------------------------------------------
  // 5. Encrypt tokens
  // -------------------------------------------------------------------------
  const metadata = encryptTokens(
    tokenResponse.access_token,
    tokenResponse.refresh_token ?? "",
    tokenResponse.expires_in,
  );

  // -------------------------------------------------------------------------
  // 6. Insert connection row
  // -------------------------------------------------------------------------
  let connection: Awaited<ReturnType<typeof createConnection>>;
  try {
    connection = await createConnection({
      userId,
      provider: "gmail",
      accountIdentifier: userInfo.email,
      metadata,
      status: "active",
    });
  } catch (err) {
    logger.error({ userId, err: err instanceof Error ? err.message : String(err) }, "Gmail connection save failed");
    return NextResponse.redirect(errorUrl("save_connection"));
  }

  logger.info({ userId, connectionId: connection.id, email: userInfo.email }, "Gmail connection created");

  // -------------------------------------------------------------------------
  // 7. Create n8n credential
  // -------------------------------------------------------------------------
  try {
    const n8nClient = createN8nClient({
      baseUrl: env.N8N_API_URL,
      apiKey: env.N8N_API_KEY,
    });

    const credential = await n8nClient.createCredential({
      name: `Gmail — ${userInfo.email}`,
      type: "gmailOAuth2",
      data: {
        // n8n Gmail OAuth2 credential data shape.
        // n8n stores its own encrypted copy; we pass the raw tokens here.
        // These are NOT logged.
        clientId: env.GOOGLE_CLIENT_ID,
        clientSecret: env.GOOGLE_CLIENT_SECRET,
        accessToken: tokenResponse.access_token,
        refreshToken: tokenResponse.refresh_token,
        oauthTokenData: {
          access_token: tokenResponse.access_token,
          refresh_token: tokenResponse.refresh_token,
          scope: tokenResponse.scope,
          token_type: tokenResponse.token_type,
          expiry_date: (Math.floor(Date.now() / 1000) + tokenResponse.expires_in) * 1000,
        },
      },
    });

    await updateConnectionN8nCredentialId(connection.id, credential.id);
    logger.info({ userId, connectionId: connection.id, n8nCredentialId: credential.id }, "n8n Gmail credential created");
  } catch (err) {
    // Non-fatal for the user experience — connection row exists, n8n credential can be retried.
    // Log and redirect with a warning but still consider it a partial success for now.
    logger.error(
      { userId, connectionId: connection.id, err: err instanceof Error ? err.message : String(err) },
      "n8n credential creation failed — connection saved but n8n not configured",
    );
    return NextResponse.redirect(errorUrl("n8n_credential"));
  }

  // -------------------------------------------------------------------------
  // 8. Success redirect
  // -------------------------------------------------------------------------
  const response = NextResponse.redirect(successUrl());
  response.cookies.delete(OAUTH_STATE_COOKIE);
  return response;
}
