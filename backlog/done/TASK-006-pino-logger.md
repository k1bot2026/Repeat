---
id: TASK-006
title: Set up structured logging with Pino
tier: 1
agent: app-engineer
status: done
estimated_hours: 1
actual_hours: 0.17
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-010]
files:
  - apps/web/package.json  # added pino, pino-pretty
  - apps/web/lib/logger.ts
  - apps/web/lib/env.ts  # added LOG_LEVEL (in-scope per dispatch prompt)
  - apps/web/tests/lib/logger.test.ts
roadmap_week: 2
---

# Task: Pino structured logger

## Goal

Single shared structured logger. All future code uses `import { logger } from "@/lib/logger"` instead of `console.log`.

## Acceptance criteria

- [x] `pino` + `pino-pretty` (dev only) installed in `apps/web`
- [x] `apps/web/lib/logger.ts` exports a configured `logger` instance
- [x] Log level from `LOG_LEVEL` env var, default `info`
- [x] Pretty-print transport when `NODE_ENV !== "production"`, JSON in production
- [x] Helper `logger.safe(obj)` redacts the 10 sensitive keys case-insensitively
- [x] Redaction is recursive across objects and arrays
- [x] Unit tests (Vitest): 26 tests covering all required cases + cycle detection + sibling-reference false-positive
- [x] `grep -rn "console\.log" apps/web/` returns 0 results
- [x] All CI checks pass (typecheck, lint, test 30/30, build)

## Completion notes — 2026-05-17

- Merged via merge commit `d2dfc07` (`--no-ff`, 3-way clean, no conflicts).
- Review verdict: **APPROVE WITH NOTES** (see `REVIEW_LOG.md`). All 4 judgment calls assessed SOUND by review-agent.
- Spec drift accepted: agent added `LOG_LEVEL` to `lib/env.ts` Zod schema. In-scope per dispatch prompt (env.ts was listed as relevant reading).
- **Anomaly captured**: agent committed `535774b` directly to main with the spec status update, instead of on the worktree branch. Documented in `.claude/agents/team-lead.md` "Patterns that bit us" — future dispatches will instruct agents to keep all writes inside their worktree.
- Non-blocking note: spec mentioned adding a `no-console` ESLint rule; agent skipped it (deliberately, to avoid conflict with TASK-005's existing rule). Acceptable.
- Wall-clock: ~10 min agent + ~3 min review.
