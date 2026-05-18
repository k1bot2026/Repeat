# Secrets strategy — Repeat PoC

## PoC approach: env file on the VPS

For the PoC, all secrets live in `/opt/repeat/.env.production` on the Hetzner VPS.

**What this means:**
- The file is NOT in the git repo (`.gitignore` excludes `.env.production`)
- The file is NOT in any Docker image
- The file is read by `docker compose --env-file .env.production` at deploy time
- Secrets are injected as environment variables into each container

This is simple, auditable, and appropriate for a single-server PoC with one operator.

## Where to get each secret

| Secret | Where to get it |
|--------|----------------|
| `SESSION_SECRET` | `openssl rand -hex 32` |
| `BETTER_AUTH_SECRET` | `openssl rand -hex 32` |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` (must be 32 bytes when decoded) |
| `INTERNAL_API_TOKEN` | `openssl rand -hex 32` |
| `GOOGLE_CLIENT_ID` | [Google Cloud Console](https://console.cloud.google.com) → APIs & Services → Credentials → OAuth 2.0 Client IDs |
| `GOOGLE_CLIENT_SECRET` | Same as above |
| `POSTGRES_PASSWORD` | `openssl rand -hex 24` |
| `AWS_ACCESS_KEY_ID` | AWS IAM Console → Users → Create user → Attach BedrockFullAccess policy |
| `AWS_SECRET_ACCESS_KEY` | Same as above (shown once on creation) |
| `POSTMARK_API_TOKEN` | [Postmark Console](https://account.postmarkapp.com) → Servers → API Tokens |
| `N8N_ENCRYPTION_KEY` | `openssl rand -hex 16` |
| `N8N_API_KEY` | After n8n first start: n8n UI → Settings → API → Create API key. Then SSH tunnel to access n8n UI (see provisioning README). |
| `ACME_EMAIL` | Your email address (for Let's Encrypt cert expiry alerts) |
| `DOMAIN` | Your app subdomain, e.g. `app.yourdomain.nl` |

## Backup recipe

After every change to `.env.production`:

1. Copy the file content into your password manager (1Password / Bitwarden) as a secure note named "Repeat production env".
2. Label it with the date of change.
3. Do NOT email it, do NOT paste it in Slack, do NOT screenshot it.

```bash
# Quick check: print all var names (no values) to confirm none are missing
grep -v '^#' /opt/repeat/.env.production | grep -v '^$' | cut -d= -f1 | sort
```

## Rotation recipe

### Rotating app secrets (SESSION_SECRET, BETTER_AUTH_SECRET, ENCRYPTION_KEY)

Rotating `ENCRYPTION_KEY` will invalidate all stored OAuth tokens — users will need to re-authenticate their Gmail/other connections. Do this during a maintenance window.

1. Generate new value: `openssl rand -base64 32`
2. Update `/opt/repeat/.env.production`
3. `cd /opt/repeat && docker compose -f docker-compose.production.yml --env-file .env.production up -d web`
4. Verify: `curl https://<DOMAIN>/api/health`
5. Update your password manager backup.

### Rotating database password

1. Generate new password: `openssl rand -hex 24`
2. Update in Postgres: `docker exec -it repeat-postgres-1 psql -U repeat -c "ALTER USER repeat PASSWORD 'newpassword';"`
3. Update `POSTGRES_PASSWORD` in `.env.production`
4. Restart affected services: `docker compose -f docker-compose.production.yml --env-file .env.production up -d web n8n`

### Rotating AWS credentials

1. Create new access key in AWS IAM (do not delete the old one yet)
2. Update `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` in `.env.production`
3. Restart the web service: `docker compose -f docker-compose.production.yml --env-file .env.production up -d web`
4. Verify Bedrock calls work (trigger a test automation)
5. Delete the old AWS access key in IAM

### Rotating Google OAuth credentials

Note: rotating the client secret will not invalidate existing user sessions, but users who have not yet connected Gmail will need the new redirect URI if it changed.

1. In Google Cloud Console, create a new client secret (keep the client ID)
2. Update `GOOGLE_CLIENT_SECRET` in `.env.production`
3. Restart the web service: `docker compose -f docker-compose.production.yml --env-file .env.production up -d web`

## Post-PoC plan

Before commercial launch, migrate to a proper secrets manager:

**Option A: Doppler** (recommended for simplicity)
- Syncs secrets to the VPS via a sidecar
- Web UI for management
- Audit log

**Option B: AWS Secrets Manager**
- Already using AWS for Bedrock — natural fit
- More complex setup, but no extra vendor

**Option C: Hetzner Vault (future)**
- Hetzner may offer managed Vault — watch their roadmap

The migration is mechanical: replace `--env-file .env.production` with the secrets manager's Docker integration. App code does not change (it reads `process.env` regardless of source).

## What we do NOT do

- No secrets in Docker images (they would be visible in `docker inspect` and image layers)
- No secrets in git (`.gitignore` covers `.env.production`)
- No secrets in shell history (use `read -s VAR; export VAR` pattern if needed)
- No secrets in logs (app validates at startup but never logs secret values)
- No hardcoded secrets in source code anywhere
