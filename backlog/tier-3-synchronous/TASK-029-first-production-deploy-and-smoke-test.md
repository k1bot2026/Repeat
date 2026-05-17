---
id: TASK-029
title: First production deploy + end-to-end smoke test
tier: 3
agent: founder
status: blocked
estimated_hours: 4
created: 2026-05-18
dependencies: [TASK-026, TASK-028]  # TASK-026 eval pass-rate; TASK-028 deploy artifacts
files: []  # synchronous work — no source code, just operations
roadmap_week: 4
priority: high
---

# Task: First production deploy + end-to-end smoke test

## Goal

Take Repeat from "code on main + deployment artifacts in repo" → "live URL with a real Gmail account creating a real automation that classifies real emails via real Bedrock".

**This is the moment everything becomes real.** No mocks, no stubs. Production credentials, production services, production OAuth callbacks.

## Pre-flight checklist (founder, before starting)

All of these need to be in hand BEFORE touching the VPS:

### Accounts to have

- [ ] **Hetzner Cloud account** with billing set up
  - Generate API token (Console → Security → API Tokens → "repeat-deploy" with read+write)
  - Save token to password manager
- [ ] **Domain account** with DNS access
  - Confirmed: subdomain we'll point at the VPS (e.g. `repeat.<your-domain>.tld`)
- [ ] **Google Cloud Console** project for OAuth
  - Create OAuth 2.0 Client ID (web application)
  - Authorized redirect URI: `https://<subdomain>/api/oauth/gmail/callback`
  - Save client ID + secret to password manager
  - OAuth consent screen: brand name "Repeat", support email, scope `gmail.readonly` + `gmail.modify` + `gmail.labels`
  - For PoC: stay in "Testing" mode with founder + friendlies on the test users list (avoids full verification)
- [ ] **AWS account** with Bedrock access in `eu-central-1` (Frankfurt)
  - IAM user "repeat-prod" with policy: `bedrock:InvokeModel`, `bedrock:InvokeModelWithResponseStream` on Sonnet 4.5 + Haiku 4.5 model IDs
  - Generate access key + secret
  - Bedrock console → request access to Anthropic Sonnet + Haiku models (may take 24h approval)
  - Save creds to password manager
- [ ] **Postmark account**
  - Create a Server (transactional)
  - Verify sender domain (or use Postmark's sandbox sender for PoC)
  - Save API token
- [ ] **SSH key** for VPS access
  - Generate a deploy-specific keypair (don't reuse personal): `ssh-keygen -t ed25519 -C "repeat-deploy" -f ~/.ssh/repeat_deploy_ed25519`
  - Upload public key to Hetzner Cloud Console → Security → SSH Keys

### Local tools

- [ ] `hcloud` CLI installed (`brew install hcloud` on macOS)
- [ ] `docker` + `docker compose` available locally (for image build)
- [ ] Access to `main` branch of `/Volumes/ProjectData/repeat`

### Bedrock eval (run BEFORE deploy)

- [ ] Run TASK-026's eval suite with your AWS creds locally, in `apps/web` directory of the TASK-026 worktree OR in a fresh checkout of main:
  ```bash
  export AWS_REGION=eu-central-1
  export AWS_ACCESS_KEY_ID=<repeat-prod access key>
  export AWS_SECRET_ACCESS_KEY=<repeat-prod secret>
  export BEDROCK_MODEL_SONNET=anthropic.claude-sonnet-4-5-20251022-v1:0
  export RUN_AI_EVALS=true
  pnpm vitest run tests/ai/intent-parser.eval.test.ts
  ```
- [ ] Target: ≥17/21 pass. Paste result into `backlog/done/TASK-026-ai-intent-parser-landing.md` under `## Eval results`
- [ ] If <80%: open the prompt at `prompts/intent-parsing.md` and tune. Re-run. Commit prompt change as a small follow-up.

## Deploy steps (in order)

This is a runbook, not autonomous work. Follow step-by-step.

### 1. Provision the VPS (~10 min)

```bash
export HCLOUD_TOKEN=<your token>
export HETZNER_SSH_KEY_NAME=<key name in Hetzner Console>
bash infrastructure/provisioning/hetzner-setup.sh
# → outputs the VPS IP, e.g. 49.13.x.x
```

Save the IP. SSH in once to accept the host key:
```bash
ssh -i ~/.ssh/repeat_deploy_ed25519 root@<IP>
exit
```

### 2. Point DNS (~10 min, propagation up to 1 hour)

In your DNS provider:
- A record: `repeat.<your-domain>` → `<IP>`
- TTL: 300 (low — easy to change later)
- Wait for propagation: `dig repeat.<your-domain> +short` returns the IP

### 3. Bootstrap the VPS (~15 min)

```bash
scp -i ~/.ssh/repeat_deploy_ed25519 infrastructure/provisioning/install-docker.sh root@<IP>:/tmp/
ssh -i ~/.ssh/repeat_deploy_ed25519 root@<IP> "bash /tmp/install-docker.sh"
```

Should end with Docker version output. Firewall configured for 22/80/443 only.

### 4. Ship configuration (~20 min)

Locally:
```bash
cp infrastructure/.env.production.example .env.production.deploy
# Fill in EVERY value from your password manager
# Triple-check DOMAIN, BETTER_AUTH_URL, NEXT_PUBLIC_APP_URL, GOOGLE_OAUTH_REDIRECT_URI — all must match the subdomain
```

Push to the VPS:
```bash
ssh -i ~/.ssh/repeat_deploy_ed25519 root@<IP> "mkdir -p /opt/repeat"
scp -i ~/.ssh/repeat_deploy_ed25519 \
  infrastructure/docker-compose.production.yml \
  .env.production.deploy \
  root@<IP>:/opt/repeat/
ssh -i ~/.ssh/repeat_deploy_ed25519 root@<IP> "mv /opt/repeat/.env.production.deploy /opt/repeat/.env.production && chmod 600 /opt/repeat/.env.production"
scp -i ~/.ssh/repeat_deploy_ed25519 -r infrastructure/caddy root@<IP>:/opt/repeat/
```

### 5. Build + push the web image (~15 min)

```bash
docker build -f apps/web/Dockerfile -t repeat-web:v0.1.0 apps/web/
docker save repeat-web:v0.1.0 | ssh -i ~/.ssh/repeat_deploy_ed25519 root@<IP> "docker load"
```

(Yes, `docker save | ssh load` is slow but registry-less and PoC-acceptable.)

Edit `.env.production` on the VPS to set `WEB_IMAGE_TAG=v0.1.0`.

### 6. Start the stack (~10 min)

```bash
ssh -i ~/.ssh/repeat_deploy_ed25519 root@<IP>
cd /opt/repeat
docker compose --env-file .env.production -f docker-compose.production.yml pull postgres redis n8n caddy
docker compose --env-file .env.production -f docker-compose.production.yml up -d
docker compose ps
# Expect: caddy, web, postgres, redis, n8n — all "running" or "healthy"
```

Wait 30 seconds for healthchecks. Then:
```bash
docker compose logs web --tail=50
docker compose logs caddy --tail=20  # certs being issued
```

### 7. First migration (~5 min)

From the VPS (still SSH'd in):
```bash
bash /opt/repeat/scripts/db-migrate-prod.sh
# Expect: all migrations from 0001 → latest applied
```

### 8. Verify (~10 min)

From your laptop:
```bash
curl -i https://repeat.<your-domain>/api/health
# Expect: HTTP/2 200, JSON body
```

In a browser:
- Visit `https://repeat.<your-domain>/` — should redirect to /inloggen
- Sign up with your real email + password OR via Google OAuth
- Land on /welkom

### 9. End-to-end smoke test (~30 min)

This is the real test. Five passes target:

**Pass 1: AI intent**
- On /welkom, type "ik wil belangrijke mails apart van de ruis"
- Submit
- Expect: ~3-5 sec, lands on /nieuw/email-triage with classification examples pre-filled

**Pass 2: Gmail OAuth**
- On the form, click "Verbind je Gmail"
- Real Google OAuth screen
- Approve the requested scopes
- Redirect back to /nieuw/email-triage with connection active

**Pass 3: Activate**
- Fill any remaining fields, submit
- Land on /automatisering/<id>
- Click "Activeren"
- Toast: "Je automatisering staat aan"

**Pass 4: Real email runs**
- From another account, send yourself 3 mails:
  - One urgent ("URGENT: server down")
  - One important ("contract review please")
  - One ruis ("newsletter unsubscribe")
- Wait for n8n trigger (1-5 min — Gmail polling interval)
- Check Gmail: labels should appear (`Repeat/urgent`, `Repeat/important`, `Repeat/ruis`)
- Refresh /automatisering/<id>
- Run history should show 1-3 entries with "X e-mails verwerkt"

**Pass 5: Errors**
- Revoke Gmail OAuth from your Google account (or wait for token to expire)
- Try to refresh runs
- Expect: Dutch error message via TASK-025 dictionary, "reconnect Gmail" action button

### 10. Five-pass goal

Per Phase-1 quality gate (`docs/06-12-week-roadmap.md`):
> "Demo works flawlessly 5 times in a row."

Repeat passes 1-4 five times. Note any issue. If any pass fails:
- Open a `backlog/blockers/TASK-029-<issue>.md` with what broke + screenshot
- Decide: fix-in-place (small) vs new task (large)

## Bugs you might encounter (preemptive list)

These come from "code never touched real services" gaps:

- **Gmail OAuth scopes wrong**: app requests scopes Google rejects in callback. Fix: tighten in `apps/web/lib/oauth/gmail.ts`.
- **n8n webhook URL mismatch**: n8n uses `WEBHOOK_URL` env to register callbacks; if mismatched with `DOMAIN`, callbacks fail. Verify both match in `.env.production`.
- **Bedrock model ID typo**: model ID format is brittle. Verify from AWS Console exact string for Sonnet/Haiku 4.5.
- **Postgres connection limits**: Better Auth + Drizzle + n8n all pool. CX32 may run out — bump `POSTGRES_MAX_CONNECTIONS` if needed.
- **Caddy cert issuance fails**: Let's Encrypt rate limits if you re-deploy multiple times in an hour. Use `acme_ca https://acme-staging-v02.api.letsencrypt.org/directory` in Caddyfile during testing.
- **n8n credential injection breaks**: TASK-020's `injectCredentialsAndLabels` was tested against mocked n8n; first real n8n call may surface API quirks. Use n8n's own UI (SSH tunnel: `ssh -L 5678:localhost:5678 ...`) to debug.

## Definition of done

- [ ] Pre-flight checklist all green
- [ ] Bedrock eval pass-rate ≥80% confirmed and pasted in TASK-026 closure notes
- [ ] VPS provisioned + DNS pointing at it + cert issued
- [ ] All 5 services healthy in `docker compose ps`
- [ ] Migrations applied (latest = 0004 at time of writing)
- [ ] Sign-up → /welkom → AI intent → form → activate → email-classified → run-visible-on-detail-page: completed end-to-end at least once, ideally five times
- [ ] Any bugs found are either fixed-and-redeployed or filed as blocker tasks with clear scope
- [ ] Onboarding-time clock (signup → first activated automation) recorded — target <15 min
- [ ] `backlog/done/TASK-029-...md` (when this moves) has a `## Results` section with: timings, screenshots links, any bugs deferred

## After completion

- [ ] Update `docs/06-12-week-roadmap.md` Phase-1 demo section to "✓ done"
- [ ] Consider: invite first friendly contact for a hands-on demo
- [ ] Plan TASK-030+ for any deferred bug-fixes from the smoke test
