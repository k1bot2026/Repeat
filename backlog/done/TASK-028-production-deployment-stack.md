---
id: TASK-028
title: Production deployment stack — Hetzner + Docker Compose + Caddy + provisioning
tier: 2
agent: devops-engineer
status: done
estimated_hours: 8
actual_hours: 0.3  # ~10 min agent + ~3 min team-lead merge/close (direct merge — founder direction)
created: 2026-05-18
completed: 2026-05-18
dependencies: [TASK-002, TASK-003]  # both partial/resolved 2026-05-18
files:
  - infrastructure/docker-compose.production.yml
  - infrastructure/caddy/Caddyfile
  - infrastructure/provisioning/hetzner-setup.sh
  - infrastructure/provisioning/install-docker.sh
  - infrastructure/provisioning/README.md
  - infrastructure/.env.production.example  # template; no real secrets
  - infrastructure/secrets/README.md  # secrets strategy
  - apps/web/Dockerfile
  - apps/web/.dockerignore
  - scripts/deploy.sh
  - scripts/db-migrate-prod.sh
  - docs/02-architecture.md  # add "PoC architecture" section noting single-VPS pattern + post-PoC self-host roadmap
  - .github/workflows/deploy.yml  # optional — manual or auto
roadmap_week: 4
priority: high
---

# Task: Production deployment stack

## Goal

Produce all the artifacts needed for a fresh Hetzner Cloud VPS to run the full Repeat stack via a single `docker compose up -d`. **No deploy executed in this task** — that's TASK-029. This task delivers the recipes; TASK-029 cooks the meal.

Per TASK-003 resolution: **single VPS, all services on it** (Next.js app + Postgres 16 + Redis + n8n self-hosted + Caddy reverse proxy). PoC scope, not self-host yet.

## Architecture (informative — finalised by TASK-003)

```
Hetzner CX32 (or upsize if benchmarks demand)
└── Docker network: repeat-net
    ├── caddy        (80, 443) → reverse proxy + Let's Encrypt
    ├── web          (3000)    → Next.js app (Repeat)
    ├── postgres     (5432)    → shared DB (app + better-auth + n8n)
    ├── redis        (6379)    → shared queue (app jobs + n8n)
    └── n8n          (5678)    → workflow engine (NO public UI exposed)
└── Volumes:
    ├── postgres-data
    ├── redis-data
    ├── n8n-data
    └── caddy-data       (certs)
```

Caddy routes:
- `https://<DOMAIN>/`            → web:3000 (everything user-facing)
- `https://<DOMAIN>/api/n8n/*`   → n8n:5678 (only internal — auth required, not exposed in JS bundle)
- n8n's own UI (`:5678`) is **never exposed publicly**; only reachable via SSH tunnel for admin.

## Required reading

1. `docs/02-architecture.md` — current architecture doc; update with PoC section
2. `docs/03-tech-stack.md` — confirms Hetzner Falkenstein, n8n self-hosted, Postgres 16, Redis, Caddy
3. `apps/web/lib/env.ts` — env vars the app expects (Better Auth secrets, DB URL, AWS, OAuth, Postmark, etc.) — your `.env.production.example` must cover all of these
4. `apps/web/lib/db/schema.ts` + `apps/web/lib/db/migrations/` — what `scripts/db-migrate-prod.sh` runs
5. `backlog/done/TASK-003-reconcile-hosting-model.md` — Resolution section confirms single-VPS pattern
6. `.claude/agents/devops-engineer.md` — agent contract; tone + scope

## Acceptance criteria

### `infrastructure/docker-compose.production.yml`

- [ ] Defines 5 services: `caddy`, `web`, `postgres`, `redis`, `n8n`
- [ ] All services on internal Docker network `repeat-net`
- [ ] Postgres + Redis + n8n volumes for data persistence (named volumes, not host paths — easier to backup)
- [ ] Caddy volumes for `/data` (certs) and `/config`
- [ ] Healthchecks on web, postgres, redis (n8n's healthcheck is optional)
- [ ] `restart: unless-stopped` on all services
- [ ] `depends_on` with healthchecks: web waits for postgres healthy, n8n waits for postgres + redis healthy, caddy waits for web
- [ ] All env vars sourced from `.env.production` (single file at deploy)
- [ ] No image tags as `latest` — pin to specific Postgres 16.x, Redis 7.x, n8n version, Caddy 2.x
- [ ] Only ports 80 and 443 exposed to the host (caddy); everything else internal
- [ ] `web` image built from `apps/web/Dockerfile`; image tag from `.env` for easy rollback

### `apps/web/Dockerfile`

- [ ] Multi-stage build:
  1. `deps` — install pnpm deps (with cache mount for `~/.local/share/pnpm/store`)
  2. `builder` — `pnpm build` (Next.js standalone output)
  3. `runner` — Node 20 alpine, copy standalone + static, run as non-root user, `CMD ["node", "server.js"]`
- [ ] Uses Next.js `output: "standalone"` — add to `apps/web/next.config.ts` if not already
- [ ] Multi-arch builds NOT required (we deploy to one Hetzner amd64); document this in image layer comment
- [ ] Image size goal: <250 MB final
- [ ] HEALTHCHECK directive: GET `http://localhost:3000/api/health` returns 200 (write a tiny `/api/health` route if it doesn't exist — see Misc section)

### `apps/web/.dockerignore`

- [ ] Excludes `node_modules`, `.next`, `tests/`, `coverage/`, `.git`, `.env*`, `*.md`, `.vscode`, etc.
- [ ] Verified: `docker build` from a fresh checkout produces a working image without surprises

### `infrastructure/caddy/Caddyfile`

- [ ] Uses `{$DOMAIN}` env-var substitution so same Caddyfile works for any subdomain
- [ ] HTTPS automatic via Let's Encrypt (staging env-var for testing — see Security section)
- [ ] Routes:
  - `{$DOMAIN}` → `reverse_proxy web:3000`
  - `:80` → redirect 308 to `:443`
- [ ] Strict-Transport-Security header
- [ ] No path to n8n's UI from public Caddy — n8n's port is NOT in Caddy's routing
- [ ] Compression (gzip + zstd)
- [ ] Access logs to stdout in JSON format

### `infrastructure/provisioning/hetzner-setup.sh`

- [ ] Bash script that uses `hcloud` CLI to:
  1. Create a CX32 VPS in `fsn1` (Falkenstein) with Ubuntu 24.04
  2. Add the founder's SSH key (read from `HETZNER_SSH_KEY_NAME` env var)
  3. Output the new server's IPv4 address to stdout
- [ ] Idempotent: if VPS named `repeat-prod` already exists, just print its IP and exit 0
- [ ] Pre-flight check: `hcloud version` works (script fails with helpful message if not installed)
- [ ] Pre-flight check: `HCLOUD_TOKEN` is set
- [ ] Script is ~50 lines; well-commented

### `infrastructure/provisioning/install-docker.sh`

- [ ] Bash script meant to run ON the freshly-created VPS (via SSH)
- [ ] Installs Docker + Compose plugin from official repo
- [ ] Creates `/opt/repeat` directory for the deployment
- [ ] Configures `ufw` firewall: allow 22, 80, 443; deny everything else
- [ ] Configures unattended-upgrades for security patches
- [ ] Optional: fail2ban on SSH
- [ ] Idempotent: re-running doesn't break anything

### `infrastructure/provisioning/README.md`

- [ ] Step-by-step from "zero" to "running":
  1. Install `hcloud` CLI locally
  2. Set `HCLOUD_TOKEN` and `HETZNER_SSH_KEY_NAME`
  3. Run `hetzner-setup.sh` → get IP
  4. Point DNS A-record `<subdomain>.<your-domain>` → IP
  5. SSH in, run `install-docker.sh`
  6. Copy `infrastructure/docker-compose.production.yml`, `caddy/Caddyfile`, `.env.production` to `/opt/repeat`
  7. Fill `.env.production` (see secrets/README.md)
  8. `cd /opt/repeat && docker compose pull && docker compose up -d`
  9. Run `scripts/db-migrate-prod.sh` once (initial schema)
  10. Verify: curl `https://<DOMAIN>/api/health` returns 200
- [ ] Common-troubleshooting section: cert issuance, port blocked, DB not reachable, n8n keeps restarting

### `infrastructure/.env.production.example`

- [ ] Template with EVERY env var the stack needs, with comments explaining each. NO real values — placeholders only.
- [ ] Grouped by service:
  - **App**: `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `DATABASE_URL`, `REDIS_URL`, `NEXT_PUBLIC_APP_URL`
  - **AWS Bedrock**: `AWS_REGION` (default `eu-central-1`), `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `BEDROCK_MODEL_SONNET`, `BEDROCK_MODEL_HAIKU`
  - **Google OAuth**: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URI`
  - **Postmark**: `POSTMARK_API_TOKEN`, `POSTMARK_FROM_EMAIL`
  - **n8n**: `N8N_HOST` (internal hostname `n8n`), `N8N_PORT=5678`, `N8N_PROTOCOL=http`, `N8N_ENCRYPTION_KEY` (32-char), `N8N_API_KEY`, `WEBHOOK_URL=https://<DOMAIN>/api/n8n/webhook`
  - **Postgres**: `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB_APP`, `POSTGRES_DB_N8N`
  - **Caddy**: `DOMAIN`, `ACME_EMAIL`
- [ ] Each var has a one-line `# COMMENT` explaining what it is + how to get the value
- [ ] Example values are clearly placeholder (`xxxx-replace-me`)

### `infrastructure/secrets/README.md`

- [ ] Explains the PoC secrets strategy: plaintext in `.env.production` on the VPS, NOT in the git repo, NOT in environment of host machine
- [ ] Lists each secret + where to get it (Hetzner Cloud Console, Google Cloud Console, AWS IAM, Postmark dashboard)
- [ ] Backup recipe: copy `.env.production` to a password manager (1Password, Bitwarden) after every change
- [ ] Rotation recipe: how to rotate each secret without downtime
- [ ] Notes the post-PoC plan: move to a secrets manager (Doppler, AWS Secrets Manager, Hetzner offerings) before commercial launch

### `scripts/db-migrate-prod.sh`

- [ ] Bash script that runs on the VPS (or via SSH)
- [ ] Executes `pnpm db:migrate` inside the `web` container OR runs Drizzle migrate via a separate one-shot container — pick the simpler one and explain why
- [ ] Idempotent: re-runs do nothing if migrations are up to date
- [ ] Refuses to run if `DATABASE_URL` isn't set
- [ ] Logs all SQL applied at info level

### `scripts/deploy.sh`

- [ ] Bash script that, given an SSH host and an image tag:
  1. Builds the web Docker image locally OR pulls from registry (pick one; document)
  2. Pushes to the VPS (via `docker save | ssh ... docker load` for PoC simplicity — registry-less)
  3. Updates `.env.production`'s `WEB_IMAGE_TAG` to the new tag
  4. Runs `docker compose up -d web` on the VPS to rolling-restart only the web service
- [ ] Caddy reload (config change) is a separate manual step — document

### `.github/workflows/deploy.yml` (optional but recommended)

- [ ] Manual trigger (workflow_dispatch) — not automatic on push for PoC safety
- [ ] Inputs: target host, branch
- [ ] Steps: checkout → build image → SSH-deploy via `scripts/deploy.sh`
- [ ] Uses repository secrets: `DEPLOY_SSH_KEY`, `DEPLOY_HOST`
- [ ] No deployment to "production" environment without an environment-protection rule (manual approval)

### Misc: health endpoint

- [ ] If `apps/web/app/api/health/route.ts` doesn't exist, add it as part of this task. Returns `{ ok: true, version: process.env.APP_VERSION ?? "dev", commit: process.env.APP_COMMIT ?? "unknown" }` with HTTP 200. No auth, no DB roundtrip — just a liveness probe.

### Documentation updates

- [ ] `docs/02-architecture.md` — add `## PoC architecture (until self-host launches)` section that shows the single-VPS diagram + decision log entry referencing TASK-003.
- [ ] `docs/03-tech-stack.md` — confirm Hetzner CX32, Caddy 2.x, n8n version pin. Add any missing.

### General

- [ ] No deployment is RUN as part of this task. Only artifacts produced.
- [ ] No actual secrets in the repo. `.env.production.example` placeholders only.
- [ ] All scripts have `set -euo pipefail` for safety
- [ ] All scripts are tested via `bash -n` (syntax check) at minimum
- [ ] Branch + commits referencing `[TASK-028]`
- [ ] Task file frontmatter `status: review` from inside worktree

## Security checklist

- [ ] `.env.production.example` is the only `.env*` file committed
- [ ] `.gitignore` excludes `.env.production`, `*.local`, `secrets/*.local`
- [ ] Docker Compose: no `privileged: true`, no `--cap-add` unless documented
- [ ] All passwords/keys in `.env.production.example` are obvious placeholders (`xxxx-replace-me`, never `password123`)
- [ ] SSH keys for deploy are documented as "use a deploy-specific key, not the founder's personal SSH key"
- [ ] HSTS header set in Caddy
- [ ] No CORS allow-all anywhere

## Out of scope

- Actual deployment (TASK-029)
- Multi-tenant n8n (post-PoC; this is single shared n8n)
- HA / failover (post-PoC)
- Backups (TASK after PoC demo — at minimum a daily Postgres dump cron)
- Monitoring stack (Uptime Kuma + Grafana — post-PoC, separate task)
- CI test container (we test on developer machines + GitHub runners, not on the VPS)
- Docker registry setup (use `docker save`/`load` for PoC simplicity; registry post-PoC)
- Per-environment configs (`staging` vs `production`) — PoC has one env: prod
- TLS cert renewal monitoring (Caddy handles, but no alerting yet)

## Definition of done

- [ ] All AC met
- [ ] `bash -n` passes for every shell script
- [ ] `docker compose -f infrastructure/docker-compose.production.yml config` parses without errors
- [ ] `docker build -f apps/web/Dockerfile apps/web/` succeeds locally (no actual deploy — just build verification)
- [ ] `pnpm typecheck && pnpm lint && pnpm test && pnpm build` still clean (we may have added `/api/health`)
- [ ] Branch + commits referencing TASK-028
- [ ] Task file frontmatter `status: review`
- [ ] Founder can read `infrastructure/provisioning/README.md` and understand the deploy steps without asking questions

## Completion notes — 2026-05-18

Merged direct (no review-agent — founder direction: ship after own eyeball). 9 logical commits in worktree, 14 new files + 4 modified. 391 tests still pass / 21 skipped (eval).

### What landed
- `apps/web/Dockerfile` (multi-stage, node:20-alpine, non-root user) + `.dockerignore`
- `infrastructure/docker-compose.production.yml` (caddy + web + postgres + redis + n8n; named volumes; healthchecks; restart policies; pinned versions)
- `infrastructure/caddy/Caddyfile` (env-var domain, HSTS, JSON access logs)
- `infrastructure/postgres-init.sh` (idempotent n8n DB creation in shared Postgres)
- `infrastructure/.env.production.example` (all vars, placeholders only) + `secrets/README.md` (PoC strategy + rotation recipes)
- `infrastructure/provisioning/hetzner-setup.sh` + `install-docker.sh` + `README.md` (zero-to-running runbook)
- `scripts/deploy.sh` + `scripts/db-migrate-prod.sh`
- `.github/workflows/deploy.yml` (manual-trigger only for PoC safety)
- `apps/web/app/api/health/route.ts` (liveness probe)
- `apps/web/next.config.ts`: `output: "standalone"` + `outputFileTracingRoot`
- `docs/02-architecture.md` PoC architecture section + `docs/03-tech-stack.md` version pins

### Worker judgment calls (7 — all sensible)
1. **Image transport `docker save | ssh load`** — per spec, registry-less PoC. GHCR migration path documented.
2. **Caddy `{$DOMAIN}` env-var** — per spec.
3. **`postgres:16.6-alpine`** — ~80 MB vs ~230 MB Debian; pure-JS pg driver in Drizzle so no libpq compat issue.
4. **`n8n 1.79.3`** — kept consistent with existing `infrastructure/docker/docker-compose.yml`.
5. **Dockerfile build context = monorepo root** — `next.config.ts` references `../../templates/` outside `apps/web/`. Build command is `docker build -f apps/web/Dockerfile .` from monorepo root.
6. **`outputFileTracingRoot`** added alongside `output: "standalone"` — silences multi-lockfile warning, ensures correct cross-package dependency bundling.
7. **Migration via `docker exec`** in web container — no extra one-shot image, fewer moving parts.

### Verification gaps (TASK-029 will catch)
- **Docker build NOT executed** in agent env (no daemon). Dockerfile syntax valid via lint; first real build is TASK-029 step 5.
- **`docker compose up -d` NOT executed**. First run is TASK-029 step 6.
- **Caddy cert issuance NOT tested**. Let's Encrypt staging recommended for first deploy iteration to avoid rate-limiting.
- **n8n + Postgres connection NOT verified**. Could surface a subtle issue with the shared Postgres or postgres-init.sh's idempotency.

### Worktree isolation HELD (3rd in a row post-TASK-027)
- `git rev-parse --show-toplevel` checked at start
- Main HEAD unchanged during agent's session
- No leak files in main checkout
- TASK-027 hardening + per-task explicit pwd/rev-parse prompt = working pattern

### Unblocks
- **TASK-029** ready to start as soon as founder pre-flight checklist is green
- Phase-1 demo path: code → deployable → live (TASK-029) → demo

### Wall-clock
- Worker: ~10 min for 14 new files, 9 commits
- Team-lead merge + closure: ~3 min
- Total: ~13 min vs 8h estimate
