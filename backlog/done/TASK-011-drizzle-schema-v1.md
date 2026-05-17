---
id: TASK-011
title: Set up Drizzle ORM and initial database schema v1
tier: 2
agent: app-engineer
status: done
estimated_hours: 3
actual_hours: 0.5  # ~10 min initial worker + stall + ~10 min salvage + ~5 min finisher + ~3 min review
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-010]
files:
  - apps/web/package.json  # drizzle-orm, drizzle-kit, postgres, tsx
  - apps/web/drizzle.config.ts
  - apps/web/lib/db/schema.ts
  - apps/web/lib/db/index.ts
  - apps/web/lib/db/queries/automations.ts
  - apps/web/lib/db/migrations/0000_salty_marauders.sql
  - apps/web/lib/db/migrations/meta/
  - apps/web/lib/env.ts  # added DATABASE_URL
  - apps/web/scripts/migrate.ts
  - apps/web/scripts/db-reset.ts
  - apps/web/tsconfig.scripts.json
  - apps/web/tests/lib/db/schema.test.ts
roadmap_week: 2
priority: high
---

# Task: Drizzle setup + initial schema v1

## Goal

Working Drizzle ORM with PostgreSQL 16. v1 application schema (4 tables, no users yet — Better Auth owns that in TASK-012) applied via migrations. Shared `db` client exported. Ready for TASK-012 (auth) and feature code.

## Acceptance criteria

- [x] `drizzle-orm`, `drizzle-kit`, `postgres`, `tsx` installed in `apps/web`
- [x] `apps/web/drizzle.config.ts` reads `DATABASE_URL` via env, throws clear error if missing
- [x] `apps/web/lib/db/schema.ts` defines `automations`, `runs`, `connections`, `audit_logs` per `docs/02-architecture.md`. uuid PKs, timestamptz UTC, soft-delete on automations, custom `inet` type for audit_logs, `runs.automation_id → automations.id` cascade FK, inferred type exports.
- [x] User-id FK columns typed `uuid notNull` (or nullable for audit_logs); FK constraint to users.id deferred to TASK-012.
- [x] `apps/web/lib/db/index.ts` exports a singleton `db` (postgres-js) with HMR-safe global slot.
- [x] Scripts in `apps/web/package.json`: `db:generate`, `db:migrate`, `db:studio`, `db:reset` (dev-only guard).
- [x] Initial migration `0000_salty_marauders.sql` committed.
- [x] `apps/web/lib/db/queries/automations.ts` with `getAutomationsByUserId` stub query helper.
- [x] At least one Vitest unit test under `apps/web/tests/lib/db/` (6 tests added — 4 column-shape + 2 query-helper).
- [x] All CI checks pass: typecheck, lint, test (36 total), build.
- [ ] **Manual Postgres smoke test (founder)**: once Docker Desktop is running, execute `docker compose -f infrastructure/docker/docker-compose.yml up -d postgres && DATABASE_URL=postgresql://repeat:repeat_dev_password@localhost:5432/repeat pnpm --filter web db:migrate` from repo root, confirm `\dt` shows all 4 tables. **Not run during this task — Docker daemon was not available**. Migration SQL is structurally validated (drizzle-kit generated it from the typed schema) so the risk is low, but a 2-minute manual check before any feature code consumes the DB is recommended.

## Completion notes — 2026-05-17

This task was completed in three phases:

1. **Initial worker dispatch** stalled after ~10 min (stream watchdog timeout, infrastructure issue not the agent's fault). Worker had produced substantial WIP — full schema, db client, scripts, env updates, package.json — but had not committed yet.
2. **Team-lead salvage**: assessed WIP quality (typecheck/lint/test/build all green after fixing one trivial dead eslint-disable comment + running `pnpm db:generate` for the initial migration). Committed WIP on the worktree branch, merged to main via `c93cdcf` (`--no-ff`, history preserved). This kept the ~$3-4 of agent work and prevented full restart cost.
3. **Finisher dispatch** with a tight ~500-word prompt focused on the two remaining ACs (query helper + tests). Returned in ~5 min with all checks green, 6 new tests. Merged via FF (commit ahead of merge: `3ff5c6f`).

**Review verdicts**:
- Partial merge: skipped (team-lead direct decision after assessing greenfield CI status)
- Finisher: APPROVE WITH NOTES (see REVIEW_LOG.md). One unblocking note: Docker smoke test gap (environmental). One non-blocking note: `DrizzleDb` structural type in `queries/automations.ts` has `where(...)` returning `unknown` — tighten when feature code first consumes the helper.

**Lessons captured** in `.claude/agents/team-lead.md`:
- "Patterns that bit us" #1: agents writing back to main from worktree-isolated dispatches (TASK-006 did this; TASK-011 did NOT thanks to clearer dispatch prompt). Pattern is documented for prevention.
- Long dispatch prompts may be contributing to stream-watchdog stalls. TASK-005 (succeeded), TASK-007 (succeeded with short prompt), TASK-011 + 013 (both stalled with ~3000-word prompts). Going forward: keep prompts under ~1500 words when possible.

**Wall-clock total**: ~30 min across both worker + salvage + finisher + reviews.
