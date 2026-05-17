---
id: TASK-006
title: Set up structured logging with Pino
tier: 1
agent: app-engineer
status: review
estimated_hours: 1
created: 2026-05-17
dependencies: [TASK-010]
files:
  - apps/web/package.json  # add pino, pino-pretty
  - apps/web/lib/logger.ts
  - apps/web/tests/lib/logger.test.ts  # convention: tests mirror source under apps/web/tests/
roadmap_week: 2
---

# Task: Pino structured logger

## Goal

Single shared structured logger module. All future code uses `import { logger } from '@/lib/logger'`. Replaces ad-hoc `console.log` everywhere.

## Acceptance criteria

- [ ] `pino` + `pino-pretty` (dev only) installed in `apps/web`
- [ ] `apps/web/lib/logger.ts` exports a configured `logger` instance
- [ ] Log level from `LOG_LEVEL` env var (already in `.env.example`), default `info`
- [ ] Pretty-print transport active when `NODE_ENV !== 'production'`; JSON output in production
- [ ] Helper `logger.safe(obj)` returns a copy of `obj` with these keys redacted to `[REDACTED]` (case-insensitive match on key names): `password`, `token`, `apiKey`, `api_key`, `secret`, `authorization`, `cookie`, `accessToken`, `refreshToken`, `clientSecret`
- [ ] Redaction is recursive (handles nested objects)
- [ ] Unit tests (Vitest):
  - `safe()` strips listed keys at top level
  - `safe()` strips listed keys nested inside arrays + objects
  - `safe()` leaves unrelated keys intact
  - `safe()` handles `null`, `undefined`, primitives gracefully
- [ ] `grep -rn 'console\.log' apps/web/` returns 0 results in committed code (replace any from TASK-010 scaffold if present)
- [ ] All CI checks pass

## Why this is Tier 1

- Pure mechanical work, no design decisions required
- Verifiable: `pnpm test` green for new tests, grep for `console.log` returns 0 lines
- Output is small (~50 lines + tests)
- Failure is obvious (test red, grep nonzero, lint warning about console.log)

## Implementation notes

- Pino's `redact` option exists but is path-based and clunky — implement `safe()` manually as a small recursive function for clarity. Use `pino`'s built-in `redact` for the underlying logger's automatic stripping of common headers (`req.headers.authorization`, `req.headers.cookie`).
- Do not add a custom transport, log destination, or async writer — pino defaults are fine for PoC
- Edge runtime caveat: pino works in Node runtime; if any route handler runs on edge runtime, use `console` there OR exclude edge runtimes from this scaffold (the scaffold from TASK-010 doesn't use edge — confirm)
- Add an ESLint rule disallowing `console.log` (warning level for now) — but DON'T add this if it conflicts with TASK-005's ESLint setup; in that case leave a TODO referencing TASK-005

## Out of scope

- Centralized log aggregation (Loki, etc. — post-PoC)
- Request-id correlation (separate task, week 7 monitoring work)
- Sentry integration (post-PoC)

## Definition of done

- [ ] All AC met
- [ ] Branch + commits referencing TASK-006
- [ ] Task file frontmatter `status: review`
