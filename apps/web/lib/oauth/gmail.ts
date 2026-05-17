/**
 * Gmail OAuth 2.0 helpers.
 *
 * Implements the Google Web Server Application flow:
 * https://developers.google.com/identity/protocols/oauth2/web-server
 *
 * Scopes requested for Gmail integration:
 *   - https://www.googleapis.com/auth/gmail.readonly
 *   - https://www.googleapis.com/auth/gmail.labels
 *
 * IMPORTANT: Never log access tokens, refresh tokens, or token fragments.
 */

import { z } from "zod";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";
import { encrypt, decrypt, type EncryptedBlob } from "@/lib/crypto/encryption";
import {
  markConnectionExpired,
  updateConnectionMetadata,
  type ConnectionTokenMetadata,
} from "@/lib/db/queries/connections";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_USERINFO_URL = "https://www.googleapis.com/oauth2/v2/userinfo";

export const GMAIL_SCOPES = [
  "https://www.googleapis.com/auth/gmail.readonly",
  "https://www.googleapis.com/auth/gmail.labels",
] as const;

// ---------------------------------------------------------------------------
// Zod schemas for external API responses
// ---------------------------------------------------------------------------

const TokenResponseSchema = z.object({
  access_token: z.string(),
  refresh_token: z.string().optional(),
  expires_in: z.number(),
  token_type: z.string(),
  scope: z.string().optional(),
});

const UserInfoSchema = z.object({
  id: z.string(),
  email: z.string().email(),
  verified_email: z.boolean().optional(),
  name: z.string().optional(),
  picture: z.string().optional(),
});

export type GoogleTokenResponse = z.infer<typeof TokenResponseSchema>;
export type GoogleUserInfo = z.infer<typeof UserInfoSchema>;

// ---------------------------------------------------------------------------
// OAuth URL builder
// ---------------------------------------------------------------------------

/**
 * Build the Google OAuth authorization URL.
 * `state` should be a cryptographically random value stored server-side for CSRF protection.
 */
export function buildGmailAuthUrl(state: string): string {
  const redirectUri = `${env.NEXT_PUBLIC_APP_URL}/api/oauth/gmail/callback`;

  const params = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri,
    response_type: "code",
    scope: GMAIL_SCOPES.join(" "),
    state,
    access_type: "offline",
    prompt: "consent", // Force refresh token on every authorization
  });

  return `${GOOGLE_AUTH_URL}?${params.toString()}`;
}

// ---------------------------------------------------------------------------
// Token exchange
// ---------------------------------------------------------------------------

/**
 * Exchange an authorization code for access + refresh tokens.
 * Throws on network error or non-2xx response.
 */
export async function exchangeCodeForTokens(
  code: string,
): Promise<GoogleTokenResponse> {
  const redirectUri = `${env.NEXT_PUBLIC_APP_URL}/api/oauth/gmail/callback`;

  const body = new URLSearchParams({
    code,
    client_id: env.GOOGLE_CLIENT_ID ?? "",
    client_secret: env.GOOGLE_CLIENT_SECRET ?? "",
    redirect_uri: redirectUri,
    grant_type: "authorization_code",
  });

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const raw: unknown = await response.json();

  if (!response.ok) {
    logger.error(
      { status: response.status },
      "Gmail token exchange failed",
    );
    throw new GmailOAuthError("token_exchange_failed");
  }

  const parsed = TokenResponseSchema.safeParse(raw);
  if (!parsed.success) {
    logger.error({ issues: parsed.error.issues }, "Gmail token response schema mismatch");
    throw new GmailOAuthError("token_exchange_failed");
  }

  return parsed.data;
}

// ---------------------------------------------------------------------------
// User info
// ---------------------------------------------------------------------------

/**
 * Fetch the Gmail address for the authorized user.
 */
export async function fetchGmailUserInfo(
  accessToken: string,
): Promise<GoogleUserInfo> {
  const response = await fetch(GOOGLE_USERINFO_URL, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  const raw: unknown = await response.json();

  if (!response.ok) {
    logger.error({ status: response.status }, "Gmail userinfo fetch failed");
    throw new GmailOAuthError("fetch_user_info_failed");
  }

  const parsed = UserInfoSchema.safeParse(raw);
  if (!parsed.success) {
    logger.error({ issues: parsed.error.issues }, "Gmail userinfo schema mismatch");
    throw new GmailOAuthError("fetch_user_info_failed");
  }

  return parsed.data;
}

// ---------------------------------------------------------------------------
// Token encryption helpers
// ---------------------------------------------------------------------------

/**
 * Encrypt access + refresh tokens into a ConnectionTokenMetadata blob.
 * Both tokens are encrypted separately (different IV per encrypt() call).
 * The IV and authTag stored are for the accessToken only;
 * the refreshToken has its own IV embedded via the encrypt() function's blob.
 *
 * Actual storage uses ONE blob per token — the metadata stores both blobs inline.
 */
export function encryptTokens(
  accessToken: string,
  refreshToken: string,
  expiresInSeconds: number,
): ConnectionTokenMetadata {
  const accessBlob: EncryptedBlob = encrypt(accessToken);
  const refreshBlob: EncryptedBlob = encrypt(refreshToken);

  return {
    // Use access token's iv/authTag as the top-level fields for backwards compatibility.
    // Each token blob embeds its own iv + authTag in the ciphertext fields below.
    iv: accessBlob.iv,
    authTag: accessBlob.authTag,
    accessTokenCiphertext: accessBlob.ciphertext,
    // Encode the full refresh blob as a JSON string in the ciphertext field.
    // This preserves the separate IV per token without changing the metadata shape.
    // Format: "<iv>:<authTag>:<ciphertext>" — colon-delimited hex strings.
    refreshTokenCiphertext: `${refreshBlob.iv}:${refreshBlob.authTag}:${refreshBlob.ciphertext}`,
    expiresAt: Math.floor(Date.now() / 1000) + expiresInSeconds,
  };
}

/**
 * Decrypt the access token from a ConnectionTokenMetadata blob.
 */
export function decryptAccessToken(metadata: ConnectionTokenMetadata): string {
  return decrypt({
    iv: metadata.iv,
    authTag: metadata.authTag,
    ciphertext: metadata.accessTokenCiphertext,
  });
}

/**
 * Decrypt the refresh token from a ConnectionTokenMetadata blob.
 * Refresh blob is stored as "<iv>:<authTag>:<ciphertext>".
 */
export function decryptRefreshToken(metadata: ConnectionTokenMetadata): string {
  const parts = metadata.refreshTokenCiphertext.split(":");
  if (parts.length !== 3) {
    throw new Error("Invalid refresh token ciphertext format");
  }
  const [iv, authTag, ciphertext] = parts;
  return decrypt({ iv: iv!, authTag: authTag!, ciphertext: ciphertext! });
}

// ---------------------------------------------------------------------------
// Token refresh
// ---------------------------------------------------------------------------

/**
 * Refresh an access token using the stored refresh token.
 * Returns updated metadata with new access token + expiry.
 * Does NOT decrypt/return the refresh token — it stays encrypted.
 */
async function refreshAccessTokenInternal(
  metadata: ConnectionTokenMetadata,
): Promise<ConnectionTokenMetadata> {
  const refreshToken = decryptRefreshToken(metadata);

  const body = new URLSearchParams({
    client_id: env.GOOGLE_CLIENT_ID ?? "",
    client_secret: env.GOOGLE_CLIENT_SECRET ?? "",
    refresh_token: refreshToken,
    grant_type: "refresh_token",
  });

  const response = await fetch(GOOGLE_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  const raw: unknown = await response.json();

  if (!response.ok) {
    throw new GmailOAuthError("refresh_failed");
  }

  const parsed = TokenResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new GmailOAuthError("refresh_failed");
  }

  const newAccessBlob = encrypt(parsed.data.access_token);

  return {
    ...metadata,
    iv: newAccessBlob.iv,
    authTag: newAccessBlob.authTag,
    accessTokenCiphertext: newAccessBlob.ciphertext,
    expiresAt: Math.floor(Date.now() / 1000) + parsed.data.expires_in,
  };
}

// ---------------------------------------------------------------------------
// Public: getGmailAccessToken
// ---------------------------------------------------------------------------

/**
 * Get a valid Gmail access token for a connection.
 *
 * - If the stored token is not expired, decrypts and returns it.
 * - If expired (or within 60s buffer), refreshes via Google's token endpoint,
 *   persists updated metadata, and returns the new access token.
 * - On refresh failure: marks connection as expired and rethrows.
 *
 * NEVER logs the returned access token.
 */
export async function getGmailAccessToken(
  connectionId: string,
  metadata: ConnectionTokenMetadata,
): Promise<string> {
  const nowSeconds = Math.floor(Date.now() / 1000);
  const bufferSeconds = 60;

  if (metadata.expiresAt > nowSeconds + bufferSeconds) {
    // Token still valid — return decrypted access token directly.
    return decryptAccessToken(metadata);
  }

  // Token expired or expiring soon — refresh.
  logger.info({ connectionId }, "Gmail access token expired, refreshing");

  let updatedMetadata: ConnectionTokenMetadata;
  try {
    updatedMetadata = await refreshAccessTokenInternal(metadata);
  } catch (err) {
    logger.error(
      { connectionId, err: err instanceof Error ? err.message : String(err) },
      "Gmail token refresh failed — marking connection expired",
    );
    await markConnectionExpired(connectionId);
    throw err instanceof GmailOAuthError
      ? err
      : new GmailOAuthError("refresh_failed");
  }

  await updateConnectionMetadata(connectionId, updatedMetadata);
  logger.info({ connectionId }, "Gmail access token refreshed successfully");

  return decryptAccessToken(updatedMetadata);
}

// ---------------------------------------------------------------------------
// Error type
// ---------------------------------------------------------------------------

export type GmailOAuthErrorCode =
  | "token_exchange_failed"
  | "fetch_user_info_failed"
  | "refresh_failed"
  | "state_mismatch"
  | "save_connection_failed"
  | "n8n_credential_failed";

export class GmailOAuthError extends Error {
  readonly code: GmailOAuthErrorCode;

  constructor(code: GmailOAuthErrorCode, cause?: unknown) {
    super(`Gmail OAuth error: ${code}`);
    this.name = "GmailOAuthError";
    this.code = code;
    if (cause instanceof Error) {
      this.cause = cause;
    }
  }
}
