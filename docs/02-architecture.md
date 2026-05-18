# Technical Architecture

> The technical blueprint. How Repeat's pieces fit together.

## High-level architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                          USER BROWSER                             │
│  (Hans, op zijn laptop in Sittard, gebruikt repeat.app)          │
└────────────────────────────┬─────────────────────────────────────┘
                             │ HTTPS
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│              REPEAT WEB APP (Next.js 15, App Router)              │
│                                                                    │
│  ┌────────────────┐  ┌────────────────┐  ┌──────────────────┐   │
│  │  Marketing     │  │  Authenticated  │  │   API Routes      │   │
│  │  pages         │  │  app (RSC)      │  │  (handlers)       │   │
│  └────────────────┘  └────────────────┘  └──────────────────┘   │
│                                                                    │
│  ┌──────────────────────────────────────────────────────────┐    │
│  │            Server-side libs (apps/web/lib/)               │    │
│  │  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────┐  ┌──────────┐  │    │
│  │  │ Auth │  │ DB   │  │ n8n  │  │ AI   │  │ Email/SMS│  │    │
│  │  │ (BA) │  │ (DZ) │  │ (API)│  │ (SDK)│  │ (PM)     │  │    │
│  │  └──────┘  └──────┘  └──────┘  └──────┘  └──────────┘  │    │
│  └──────────────────────────────────────────────────────────┘    │
└──────┬───────────────┬──────────────────┬───────────────┬────────┘
       │               │                  │               │
       │ Pool          │ REST API         │ HTTPS         │ HTTPS
       │ (asyncpg)     │ (internal net)   │               │
       ▼               ▼                  ▼               ▼
┌──────────────┐  ┌─────────────┐  ┌──────────────┐  ┌─────────┐
│ PostgreSQL   │  │ n8n         │  │ Amazon       │  │ Postmark│
│ (16, shared) │  │ (self-host) │  │ Bedrock      │  │ (email) │
│              │  │             │  │ (Frankfurt)  │  │         │
│ - users      │  │ - workflows │  │              │  │         │
│ - automations│  │ - executions│  │ - Claude 4.5 │  │         │
│ - runs       │  │ - creds     │  │ - Haiku 4.5  │  │         │
│ - sessions   │  │             │  │              │  │         │
└──────────────┘  └─────┬───────┘  └──────────────┘  └─────────┘
                        │
                        │ Workflow executions call out to:
                        ▼
            ┌──────────────────────────────┐
            │  External APIs (per user)    │
            │  - Gmail (OAuth)             │
            │  - Outlook (OAuth)           │
            │  - Google Sheets (OAuth)     │
            │  - Slack, etc.               │
            └──────────────────────────────┘
```

Everything in the dotted box runs on a single Hetzner VPS (CX32, Falkenstein DE) for PoC.

## Key architectural decisions

### Decision 1: n8n as workflow engine (vs. building our own)

**Choice**: Use n8n self-hosted.

**Why**:
- 400+ pre-built integrations (Gmail, Outlook, Slack, Drive, etc.)
- Mature execution engine with retry logic, error handling
- Active development, EU-friendly licensing for self-host
- Saves 6–12 months of building our own engine

**Implications**:
- Our app talks to n8n via REST API
- We never expose n8n's UI to users
- We manage credentials in our DB, inject into n8n at runtime
- We translate n8n errors to user-friendly Dutch
- Need to track n8n version, pin and upgrade deliberately

**Licensing & hosting model**: Long-term hosting model is **customer-self-hosted n8n** (decided 2026-05-17), placing our use unambiguously under n8n's Sustainable Use License — we ship a tool that talks to n8n, we don't resell n8n hosting. Architectural implication: n8n endpoint URL + API key must be **configurable per tenant** from day one, not a single global instance. The PoC may still run a shared/demo n8n for friendly demos; that decision lives in TASK-003. See `backlog/done/TASK-001-verify-n8n-license.md` for the full reasoning and `backlog/tier-3-synchronous/TASK-003-reconcile-hosting-model.md` for open ICP/demo-strategy questions.

### Decision 2: Templates over freeform workflow building

**Choice**: AI matches user intent to pre-built templates. Users configure via conversation, not flowchart.

**Why**:
- Reliability beats magic for PoC
- Non-technical users get overwhelmed by blank canvas
- Easier to ensure quality on 5 templates than infinite combinations
- Cost-effective LLM usage

**Implications**:
- We build a template library, not a workflow editor
- Adding capabilities = adding templates
- AI's job is intent → template matching, not workflow generation

**Future**: Post-PoC, we may add freeform workflow creation for advanced users. Not now.

### Decision 3: Single VPS for PoC (vs. Kubernetes / multi-region)

**Choice**: One Hetzner VPS with Docker Compose.

**Why**:
- Massive cost savings (€13/mo vs €100s)
- Simpler operations (Docker Compose vs k8s)
- Sufficient for 0–50 active users
- Easy to migrate up later if needed

**Implications**:
- Single point of failure (acceptable for PoC)
- Vertical scaling (bigger VPS) before horizontal
- Backups + monitoring are critical
- We use logical multi-tenancy (tenant_id columns), not physical isolation

**Migration path**: When we hit ~100 active tenants, split: dedicated DB host, separate n8n instances per cluster, consider managed services.

### Decision 4: PostgreSQL shared between app and n8n

**Choice**: One Postgres instance, two databases (or two schemas) — `repeat_app` and `repeat_n8n`.

**Why**:
- Simpler ops for PoC
- Easier backups (one Postgres dump)
- Less infrastructure to maintain

**Future**: Separate Postgres instances per tier (free / paid) when scale demands.

### Decision 5: Better Auth over Clerk / Auth0

**Choice**: Better Auth, self-hosted.

**Why**:
- Open source, no vendor lock-in
- TypeScript-first
- OAuth providers built-in (Google, Microsoft, etc.)
- Sessions in our own Postgres
- Free

**Trade-off**: More config work upfront vs Clerk's quick setup. Worth it.

### Decision 6: Server Components-first

**Choice**: Next.js App Router with React Server Components as default.

**Why**:
- Less client-side JS = faster for non-technical users on average hardware
- Direct DB access from server components = simpler than client+API
- Better SEO for marketing pages
- Server Actions for mutations = no manual API routes needed

**Trade-off**: Steeper learning curve for devs (and agents). We accept that.

## Data model (initial)

Core tables in `apps/web/lib/db/schema.ts`:

```typescript
// users (managed by Better Auth + extended)
{
  id: uuid PRIMARY KEY,
  email: text UNIQUE NOT NULL,
  name: text,
  created_at: timestamp DEFAULT now(),
  updated_at: timestamp DEFAULT now(),
  // ... auth fields managed by Better Auth
}

// automations — the user-facing "automatiseringen"
{
  id: uuid PRIMARY KEY,
  user_id: uuid REFERENCES users(id) ON DELETE CASCADE,
  name: text NOT NULL,                    // user-given name
  template_id: text NOT NULL,             // e.g. 'email-triage'
  config: jsonb NOT NULL,                 // user config (validated against template schema)
  n8n_workflow_id: text,                  // FK to n8n
  status: text NOT NULL,                  // 'draft' | 'active' | 'paused' | 'error'
  last_run_at: timestamp,
  next_run_at: timestamp,
  created_at: timestamp DEFAULT now(),
  updated_at: timestamp DEFAULT now(),
  deleted_at: timestamp                   // soft delete
}

// runs — execution log per automation
{
  id: uuid PRIMARY KEY,
  automation_id: uuid REFERENCES automations(id) ON DELETE CASCADE,
  n8n_execution_id: text,
  status: text NOT NULL,                  // 'running' | 'success' | 'failed' | 'cancelled'
  started_at: timestamp NOT NULL,
  finished_at: timestamp,
  duration_ms: integer,
  error_message: text,                    // user-friendly Dutch
  error_details: jsonb,                   // raw n8n error for debugging
  items_processed: integer,               // for user-facing "did X things"
  created_at: timestamp DEFAULT now()
}

// connections — OAuth connections to external services
{
  id: uuid PRIMARY KEY,
  user_id: uuid REFERENCES users(id) ON DELETE CASCADE,
  provider: text NOT NULL,                // 'gmail' | 'outlook' | 'google-sheets' | ...
  account_identifier: text,               // e.g. user@example.com — for display
  n8n_credential_id: text,                // FK to n8n credentials
  status: text NOT NULL,                  // 'active' | 'expired' | 'revoked'
  created_at: timestamp DEFAULT now(),
  updated_at: timestamp DEFAULT now()
}

// audit_logs — internal, for debugging and (later) compliance
{
  id: uuid PRIMARY KEY,
  user_id: uuid REFERENCES users(id),
  action: text NOT NULL,
  resource_type: text,
  resource_id: text,
  metadata: jsonb,
  ip_address: inet,
  user_agent: text,
  created_at: timestamp DEFAULT now()
}
```

All tables have `tenant_id` from day 1 (= `user_id` for now, becomes company-level when teams added).

## Request flows

### Flow 1: User creates an automation

```
1. User on /automatiseringen/nieuw types intent
2. Client → POST /api/intents/parse
3. Server: Claude Sonnet 4.5 parses intent (intent-parsing prompt)
4. Server: validates output with Zod, picks template
5. Server: returns template-id + initial config
6. Client: shows "We denken dat dit past: X. Klopt?"
7. User confirms → conversational config begins
8. For each missing config field:
   a. Client → POST /api/automations/configure with current state
   b. Server: AI generates next question
   c. Client: shows question, user answers
9. When config complete:
   a. Client → POST /api/automations
   b. Server: validates config against template schema
   c. Server: creates n8n credentials (if OAuth needed, redirect to OAuth)
   d. Server: generates n8n workflow JSON from template + config
   e. Server: POST /workflows to n8n API
   f. Server: activates workflow
   g. Server: stores automation row in our DB
10. Client: shows "Klaar!" with next-run info
```

### Flow 2: An automation runs (scheduled)

```
1. n8n cron triggers workflow at scheduled time
2. Workflow executes (potentially multiple steps with API calls)
3. n8n calls our webhook: POST /api/webhooks/n8n-run-completed
4. Server: validates webhook (HMAC), updates `runs` table
5. If failed: server translates error → user-friendly Dutch
6. If failed: send email to user via Postmark
7. UI dashboard auto-refreshes on next load (or websocket for real-time later)
```

### Flow 3: User pauses an automation

```
1. User clicks "Pauzeren" on dashboard
2. Client → POST /api/automations/:id/pause (Server Action)
3. Server: calls n8n DELETE /workflows/:id/active
4. Server: updates `automations.status = 'paused'`
5. UI optimistically updates
```

## Security architecture

### Authentication

- Better Auth handles sessions (in Postgres `sessions` table)
- Sessions: 30-day rolling, HttpOnly + Secure cookies
- CSRF: built-in via Server Actions
- OAuth callbacks: validated state parameter

### Authorization

- Every authenticated route checks `session.user.id`
- All queries scoped by `user_id` (multi-tenant isolation)
- Middleware in `apps/web/middleware.ts` enforces auth on `(app)` routes

### Credential security

- OAuth tokens encrypted at rest in our DB (AES-256-GCM)
- Tokens injected into n8n via API at workflow creation time
- n8n's credentials table is encrypted (n8n_ENCRYPTION_KEY env var)
- Encryption keys: stored in Hetzner Vault or env vars (NOT in git)
- Token refresh: handled by n8n internally, we just react to refresh failures

### Network security

- All traffic via HTTPS (Caddy auto-provisions Let's Encrypt)
- n8n NOT exposed publicly — only accessible from app via Docker network
- Postgres NOT exposed publicly — only accessible from Docker network
- Optional: Tailscale for admin access to n8n UI when needed

### Secrets management

- All secrets via env vars
- Validated at startup in `apps/web/lib/env.ts` (Zod)
- Never logged
- `.env.local` gitignored, `.env.example` committed

## Cost model (PoC)

| Item | Cost/mo | Notes |
|---|---|---|
| Hetzner CX32 VPS | €13 | Production |
| Hetzner CX22 VPS | €5 | Dev (optional) |
| Hetzner Storage Box | €4 | Backups |
| Domain | ~€1 | Annual / 12 |
| Postmark | €10 | Transactional email |
| Bedrock (LLM) | €20–€100 | Variable, depends on usage |
| Cloudflare DNS | €0 | Free tier |
| **Total** | **€53–€133** | Excluding dev tools |

Plus per-developer:
| Item | Cost/mo |
|---|---|
| Claude Code Max | €100–€200 |
| **Founder total** | **€153–€333** |

Well within €500/mo target during PoC.

## Scaling considerations (post-PoC)

When we hit these thresholds, take these actions:

| Threshold | Action |
|---|---|
| 10 active users | Add read replica for Postgres |
| 50 active users | Separate Postgres for n8n vs app |
| 100 active users | Migrate to managed Postgres (Hetzner DBaaS or similar) |
| 500 active users | Consider Kubernetes, horizontal scaling of n8n |
| 1000+ active users | Multi-region, CDN, considerations beyond this doc |

Don't pre-build for any of these.

## Observability

For PoC:
- **Uptime Kuma**: HTTP health checks every 60s
- **Docker JSON logs**: accessible via `docker compose logs`
- **Postgres slow query log**: enabled
- **n8n execution log**: in n8n DB, queryable

For later:
- Loki + Grafana for centralized logs
- Prometheus for metrics
- Sentry for error tracking
- PostHog or similar for product analytics (user behavior)

## Disaster recovery

Backups:
- Daily Postgres dump → Hetzner Storage Box (30-day retention)
- Daily n8n data volume snapshot → Storage Box
- Weekly full server snapshot via Hetzner (paid feature)

Recovery:
- RTO: 1 hour (rebuild from scratch + restore)
- RPO: 24 hours (last backup)

Test recovery quarterly.

## PoC architecture (single-VPS pattern, until self-host launches)

> Decision log: finalised in TASK-003 (2026-05-18). Artefacts produced in TASK-028.

### Single-VPS deployment diagram

```
┌─────────────────────────────────────────────────────────────────┐
│  Hetzner CX32 VPS — Falkenstein DE (fsn1)                       │
│  4 vCPU · 16 GB RAM · Ubuntu 24.04 LTS · ~€13/mo               │
│                                                                   │
│  UFW: 22/tcp (SSH) · 80/tcp (HTTP→HTTPS) · 443/tcp (HTTPS)      │
│                                                                   │
│  ┌─────────────────────────────────────────────────────────┐    │
│  │  Docker network: repeat-net (bridge, internal)          │    │
│  │                                                          │    │
│  │  ┌──────────────────────────────────────────────────┐  │    │
│  │  │ caddy:2.9.1-alpine  (ports 80, 443 → host)       │  │    │
│  │  │  {$DOMAIN} → reverse_proxy web:3000              │  │    │
│  │  │  Auto-HTTPS via Let's Encrypt                    │  │    │
│  │  └─────────────────────┬────────────────────────────┘  │    │
│  │                        │ internal HTTP                  │    │
│  │  ┌─────────────────────▼────────────────────────────┐  │    │
│  │  │ web (Next.js 15, standalone)                      │  │    │
│  │  │  PORT=3000  HEALTHCHECK /api/health               │  │    │
│  │  └───┬──────────────────┬──────────────────────┬────┘  │    │
│  │      │ postgres://       │ redis://              │      │    │
│  │      │                  │                       │      │    │
│  │  ┌───▼──────┐  ┌────────▼───┐  ┌──────────────▼──┐   │    │
│  │  │ postgres │  │   redis    │  │       n8n        │   │    │
│  │  │ :5432    │  │   :6379    │  │  :5678 (internal │   │    │
│  │  │ 16.6-alp │  │ 7.4.2-alp  │  │  only, no pub.) │   │    │
│  │  └──────────┘  └────────────┘  └─────────────────┘   │    │
│  │                                                          │    │
│  │  Named volumes: postgres-data · redis-data · n8n-data   │    │
│  │                 caddy-data · caddy-config                │    │
│  └─────────────────────────────────────────────────────────┘    │
└─────────────────────────────────────────────────────────────────┘
```

### Postgres database layout

One Postgres instance, two databases (see Decision 4):
- `repeat_app` — app data (users, automations, runs, connections, sessions)
- `repeat_n8n` — n8n's own data (workflows, credentials, executions)

Both databases use the same Postgres user (`repeat`). The secondary database is created automatically by `infrastructure/postgres-init.sh` on first start.

### n8n access

n8n's UI runs on port 5678 but is **never exposed publicly**. To access it for admin tasks:

```bash
# SSH tunnel (forwards VPS-internal n8n to your local port 5678)
ssh -N -L 5678:n8n:5678 root@<vps-ip>
# Then open: http://localhost:5678
```

### Key files

| File | Purpose |
|------|---------|
| `infrastructure/docker-compose.production.yml` | Full production stack definition |
| `infrastructure/caddy/Caddyfile` | Caddy routing config (env-var driven) |
| `infrastructure/.env.production.example` | Template for all required secrets |
| `infrastructure/provisioning/hetzner-setup.sh` | Provision VPS via hcloud CLI |
| `infrastructure/provisioning/install-docker.sh` | Configure Docker + security on VPS |
| `infrastructure/provisioning/README.md` | Step-by-step deploy runbook |
| `apps/web/Dockerfile` | Multi-stage Next.js standalone image |
| `scripts/deploy.sh` | Build + transfer + restart web service |
| `scripts/db-migrate-prod.sh` | Run Drizzle migrations on VPS |
| `.github/workflows/deploy.yml` | Manual deploy trigger via GitHub Actions |

### Migration path out of single-VPS

At ~100 active tenants:
1. Move Postgres to Hetzner Managed DB (no app code change, only DATABASE_URL)
2. Move n8n to its own VPS (no app code change, only N8N_API_URL)
3. Add a second VPS behind Hetzner Load Balancer for the web app
4. Consider Docker Swarm or k3s at ~500 users

## Open questions / decisions deferred

- [ ] **Reconcile self-host hosting model with target ICP** ("55-year-old bakery owner") — see TASK-003, target end of week 3
- [ ] Pricing model (post-PoC)
- [ ] Multi-region for EU compliance edge cases (post-PoC)
- [ ] White-label option for partners (post-PoC, if validated)
- [ ] Mobile app strategy (probably PWA, not native — but defer decision)

## See also

- `docs/03-tech-stack.md` — specific library/version choices
- `docs/05-user-flows.md` — UX flows that drive the API design
- `docs/08-compliance.md` — GDPR + AI Act details
- `.claude/agents/devops-engineer.md` — operational specifics
