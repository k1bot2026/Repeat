---
id: TASK-014
title: Gmail OAuth flow with encrypted token storage + n8n credential injection
tier: 2
agent: app-engineer
status: review
estimated_hours: 5
created: 2026-05-17
dependencies: [TASK-007, TASK-011, TASK-012, TASK-013]  # TASK-007 enables type-aware lint (no-floating-promises) — important for this task's async OAuth code
files:
  - apps/web/lib/crypto/encryption.ts
  - apps/web/tests/lib/crypto/encryption.test.ts  # convention: tests mirror source under apps/web/tests/
  - apps/web/lib/oauth/gmail.ts
  - apps/web/app/api/oauth/gmail/start/route.ts
  - apps/web/app/api/oauth/gmail/callback/route.ts
  - apps/web/lib/db/queries/connections.ts
roadmap_week: 2
priority: high
---

# Task: Gmail OAuth + encrypted token storage

## Goal

A logged-in user can click "Verbind je Gmail" → go through Google OAuth → return with their Gmail tokens **encrypted-at-rest** in our `connections` table, AND a matching n8n credential created in the configured n8n instance. This is the first credentialed integration; it sets the pattern for Outlook, Google Sheets, etc. later.

## Acceptance criteria

### Encryption helper

- [ ] AES-256-GCM helpers in `apps/web/lib/crypto/encryption.ts`:
  - `encrypt(plaintext: string): EncryptedBlob` → `{ iv, authTag, ciphertext }` (all hex-encoded)
  - `decrypt(blob: EncryptedBlob): string` (throws on tamper or wrong key)
- [ ] Key derived from `ENCRYPTION_KEY` env var (32 bytes, base64; already in `.env.example`)
- [ ] Unit tests: round-trip; tampered ciphertext rejected; tampered IV rejected; wrong key throws

### OAuth start endpoint

- [ ] `GET /api/oauth/gmail/start` (must be authenticated, returns 401 otherwise)
- [ ] Generates a cryptographically random `state` value, stores it server-side (signed cookie or short-TTL row in DB) with `user_id`
- [ ] Redirects to Google's OAuth URL with scopes `https://www.googleapis.com/auth/gmail.readonly` + `https://www.googleapis.com/auth/gmail.labels`
- [ ] `redirect_uri` = `${NEXT_PUBLIC_APP_URL}/api/oauth/gmail/callback`
- [ ] `access_type=offline` + `prompt=consent` (to ensure refresh token returned)

### OAuth callback endpoint

- [ ] `GET /api/oauth/gmail/callback?code=...&state=...`
- [ ] Validates `state` against stored value for current user; rejects on mismatch with Dutch error
- [ ] Exchanges code for tokens against Google's token endpoint
- [ ] Fetches user's Gmail address via `https://www.googleapis.com/oauth2/v2/userinfo` (to store as `account_identifier`)
- [ ] Encrypts access + refresh tokens via the crypto helper
- [ ] Inserts row into `connections` table: `provider: 'gmail'`, `account_identifier: <email>`, encrypted tokens stored in metadata column (extend `connections` schema if needed — see implementation notes), `status: 'active'`
- [ ] Calls TASK-013's n8n client to create a matching credential in the user's n8n instance (use `N8N_API_URL` + `N8N_API_KEY` from env as the demo n8n endpoint for now)
- [ ] Stores returned `n8n_credential_id` in the `connections` row
- [ ] Redirects to `/instellingen/verbindingen?status=connected`
- [ ] On any failure: redirects to `/instellingen/verbindingen?error=<code>`; error codes mapped to Dutch messages via `t.connections.errors.*`

### Refresh + lifecycle

- [ ] Helper `getGmailAccessToken(connectionId)` decrypts, returns access token, and refreshes via Google's token endpoint if expired or 401-rejected (single retry)
- [ ] On refresh failure: marks connection `status: 'expired'` and rethrows
- [ ] No tokens or token fragments ever logged (use `logger.safe()` when TASK-006 lands; until then explicit no-log)

### General

- [ ] Manual end-to-end test passes: real Google account → connect → row visible in `connections` (encrypted) → n8n credential exists
- [ ] All CI checks pass

## Implementation notes

- The `connections` schema from TASK-011 may need a `metadata jsonb` column to hold the encrypted blob — add it via a small follow-up migration if so. Alternative: dedicated `iv`/`auth_tag`/`ciphertext` columns. Pick whichever the agent prefers; document choice.
- Google OAuth uses the standard Web Server Application flow — see https://developers.google.com/identity/protocols/oauth2/web-server
- Document required Google Cloud Console setup in `docs/01-quickstart.md`: create OAuth client, add `redirect_uri`, request Gmail API scopes for the test app
- Encryption key generation for `.env.local`: document `openssl rand -base64 32` in quickstart
- For PoC: we assume ONE n8n instance (the env-configured one) per user. The per-tenant n8n endpoint mapping is TASK-016 (not yet specced). `connections.n8n_credential_id` is the integration point that matters now.

## Out of scope

- Outlook OAuth (separate task, later)
- Per-tenant n8n endpoint configuration (TASK-016, not yet specced)
- Disconnect / revoke connection (separate small task, ~1h)
- Re-authentication UI when connection expires (separate UX task)
- Token rotation auditing (post-PoC compliance)

## Definition of done

- [ ] All AC met
- [ ] Manual end-to-end test passes (founder verifies in dev with a personal Gmail account)
- [ ] No `any`, no logged tokens, no inline Dutch strings in JSX
- [ ] Branch + commits referencing TASK-014
- [ ] Task file frontmatter `status: review`
