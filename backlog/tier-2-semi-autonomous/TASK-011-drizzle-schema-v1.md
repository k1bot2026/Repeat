---
id: TASK-011
title: Set up Drizzle ORM and initial database schema v1
tier: 2
agent: app-engineer
status: in-progress
estimated_hours: 3
created: 2026-05-17
dependencies: [TASK-010]
files:
  - apps/web/package.json  # add drizzle-orm, drizzle-kit, postgres
  - apps/web/drizzle.config.ts
  - apps/web/lib/db/schema.ts
  - apps/web/lib/db/index.ts
  - apps/web/lib/db/migrations/  # generated
  - apps/web/lib/db/queries/  # empty folder for future query helpers
roadmap_week: 2
priority: high
---

# Task: Drizzle setup + initial schema v1

## Goal

Working Drizzle ORM setup with PostgreSQL 16. The v1 application schema (excluding auth tables) is applied via migrations, and a shared `db` client is exported. Ready for Better Auth to slot in (TASK-012) and feature code to build on top.

## Acceptance criteria

- [ ] `drizzle-orm`, `drizzle-kit`, `postgres` installed in `apps/web` (latest stable)
- [ ] `apps/web/drizzle.config.ts` configured: schema path `lib/db/schema.ts`, out `lib/db/migrations/`, reads `DATABASE_URL` via the `env` module from TASK-010
- [ ] `apps/web/lib/db/schema.ts` defines the v1 tables per `docs/02-architecture.md` "Data model" section:
  - `automations` (id uuid PK, user_id uuid, name text, template_id text, config jsonb, n8n_workflow_id text nullable, status text, last_run_at timestamptz nullable, next_run_at timestamptz nullable, created_at, updated_at, deleted_at nullable)
  - `runs` (id uuid PK, automation_id uuid FK, n8n_execution_id text nullable, status text, started_at timestamptz, finished_at timestamptz nullable, duration_ms integer nullable, error_message text nullable, error_details jsonb nullable, items_processed integer nullable, created_at)
  - `connections` (id uuid PK, user_id uuid, provider text, account_identifier text nullable, n8n_credential_id text nullable, status text, created_at, updated_at)
  - `audit_logs` (id uuid PK, user_id uuid nullable, action text, resource_type text nullable, resource_id text nullable, metadata jsonb nullable, ip_address inet nullable, user_agent text nullable, created_at)
  - **NOT users** — that's Better Auth's table, comes in TASK-012
- [ ] All ids are uuid, all timestamps are `timestamptz` stored in UTC
- [ ] Drizzle relations defined: `runs.automation_id → automations.id` with `onDelete: 'cascade'`. The user_id columns on `automations`, `connections`, `audit_logs` are typed `uuid notNull` (matching the UUID v4 PK type that TASK-012 will configure Better Auth to use); the actual FK constraint to `users.id` is added in TASK-012's follow-up migration, NOT here.
- [ ] `apps/web/lib/db/index.ts` exports a singleton `db` client (postgres-js driver)
- [ ] Scripts in `apps/web/package.json`:
  - `db:generate` → `drizzle-kit generate`
  - `db:migrate` → custom migrate script using `drizzle-orm/postgres-js/migrator`
  - `db:studio` → `drizzle-kit studio`
  - `db:reset` → dev-only: truncate + re-run migrations (must `throw` if `NODE_ENV !== 'development'`)
- [ ] Initial migration generated and committed to `apps/web/lib/db/migrations/`
- [ ] Postgres service in `infrastructure/docker/docker-compose.yml` starts cleanly with `docker compose up -d postgres`, migration applies via `pnpm --filter web db:migrate`
- [ ] `pnpm typecheck`, `pnpm lint`, `pnpm build` all clean
- [ ] At least one unit test exercising a query helper (e.g., `getAutomationsByUserId` stub returning `[]`)

## Implementation notes

- Use `drizzle-orm/postgres-js` driver (with the `postgres` library), NOT `node-postgres` — simpler, faster, better for serverless
- Don't enable `pgcrypto` in migrations; generate IDs in app code via `crypto.randomUUID()` (v4 is fine for PoC)
- One `schema.ts` file is OK for PoC; split per-table later if it grows past ~300 lines
- Create `lib/db/queries/` folder but leave empty — future query helpers go here, not in schema.ts
- For the FK to Better Auth's users table: define columns as `uuid` with `notNull` but NO `.references()` yet — TASK-012 will add the constraint via a follow-up migration once Better Auth's schema is in place
- Migration scripts must be idempotent (Drizzle handles this) — running twice should be a no-op

## Out of scope

- Better Auth tables (TASK-012)
- pgvector extension (post-PoC)
- Read replicas, connection pooling tuning (post-PoC)
- Seed data (separate task when needed for demos)
- Soft-delete query helpers (separate task when first needed)

## Definition of done

- [ ] All AC met
- [ ] Manual smoke test: `docker compose up -d postgres && pnpm --filter web db:migrate` → exits 0, tables exist (check via `psql` or `db:studio`)
- [ ] No `any` in schema or db code
- [ ] Branch + commits referencing TASK-011
- [ ] Task file frontmatter `status: review`
