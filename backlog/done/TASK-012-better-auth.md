---
id: TASK-012
title: Set up Better Auth with email/password + Google OAuth
tier: 2
agent: app-engineer
status: done
estimated_hours: 4
actual_hours: 0.5  # ~10 min agent + ~3 min review + ~2 min team-lead pre-merge fix + merge
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-010, TASK-011]
files:
  - apps/web/package.json  # better-auth
  - apps/web/lib/auth/server.ts
  - apps/web/lib/auth/client.ts
  - apps/web/middleware.ts
  - apps/web/app/(auth)/layout.tsx
  - apps/web/app/(auth)/inloggen/page.tsx
  - apps/web/app/(auth)/registreren/page.tsx
  - apps/web/app/api/auth/[...all]/route.ts
  - apps/web/components/forms/sign-in-form.tsx
  - apps/web/components/forms/sign-up-form.tsx
  - apps/web/components/ui/label.tsx
  - apps/web/lib/db/schema.ts  # auth tables added
  - apps/web/lib/db/migrations/0001_better_auth_tables.sql
  - apps/web/lib/db/migrations/0002_user_fk_constraints.sql
  - apps/web/lib/env.ts  # GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, BETTER_AUTH_SECRET
  - apps/web/lib/i18n.ts  # t.auth.* namespace
  - apps/web/tests/lib/auth/sign-up.test.ts
roadmap_week: 2
priority: high
---

# Task: Better Auth — email/password + Google OAuth

## Goal

Users can register and log in using email/password OR Google OAuth. Sessions stored in Postgres via Better Auth's Drizzle adapter. Protected routes under `app/(app)/*` redirect unauthenticated users to `/inloggen`.

## Acceptance criteria

- [x] Better Auth latest installed with Drizzle adapter (`@better-auth/drizzle-adapter`)
- [x] Better Auth configured to use UUID v4 for user IDs (`advanced.database.generateId: "uuid"`)
- [x] Auth tables (`users`, `sessions`, `accounts`, `verifications`) in `lib/db/schema.ts`, migration `0001_better_auth_tables.sql` committed
- [x] FKs from `automations.user_id`, `connections.user_id`, `audit_logs.user_id` to `users.id`: migration `0002_user_fk_constraints.sql` ALTERs columns from `uuid` → `text` (matching Better Auth's `text` PK type for UUID strings) + adds FK constraints
- [x] `lib/auth/server.ts` exports the `auth` instance
- [x] `lib/auth/client.ts` exports typed client helpers
- [x] Email/password registration + login flow works end-to-end
- [x] Google OAuth flow (env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), scopes `openid email profile` only
- [x] Session cookies: HttpOnly, SameSite=Lax, Secure in prod, 30-day rolling
- [x] `apps/web/middleware.ts` enforces auth on `app/(app)/*` — unauthenticated → `/inloggen?next=<path>`
- [x] Logged-in users hitting `/inloggen` or `/registreren` → `/`
- [x] All UI strings in Dutch via `t.auth.*`
- [x] Form validation client + server with Zod
- [x] Dutch error messages
- [x] 8 Vitest tests for sign-up Zod schema validation (111 total)
- [x] All CI checks pass

## Completion notes — 2026-05-17

- **Isolation check WORKED**: `git branch --show-current` → `worktree-agent-ab5e7527ce9fc59d1`. Third successful confirmation since the mitigation was added.
- Merged as **non-FF** (`a619746`) since the worktree branched before TASK-017 landed and main had moved.
- Review verdict: **APPROVE WITH NOTES** (`REVIEW_LOG.md`).
- **Pre-merge team-lead fix**: `apps/web/package-lock.json` (npm lockfile, 376KB) was committed by the worker — wrong tool in a pnpm monorepo. Removed and amended into the worker's commit before merge. `.gitignore` updated post-merge to prevent recurrence.

### 4 worker judgment calls (all SOUND per review-agent)

1. **Middleware = cookie presence only** (not DB session lookup). Reason: postgres-js is incompatible with Next.js Edge runtime; importing `lib/auth/server.ts` into middleware would break. The cookie check is a lightweight gate; real validity check moves to route handlers / Server Components via `auth.api.getSession()`. Documented inline in `middleware.ts`. **Important**: forged-but-non-empty cookie passes the middleware; downstream `getSession()` is the real authorization gate.
2. **`users.id` as `text` (UUID v4 string), not PG-native `uuid`**: Better Auth's default. Migration 0001 creates `users.id text PK`; migration 0002 ALTERs app tables' `user_id` from `uuid` → `text` (`ALTER COLUMN ... TYPE text USING "user_id"::text`) and adds FK constraints. Safe on empty DB.
3. **`BETTER_AUTH_SECRET` added** (falls back to `SESSION_SECRET` in `lib/auth/server.ts`). Server file reads `process.env` directly to avoid circular import with `lib/env.ts`; `lib/env.ts` validates `BETTER_AUTH_SECRET` independently at startup. Hardcoded dev fallback (`"development-fallback-secret-change-me"`) is OK because env.ts is the real production guard.
4. **Suspense wrapper internal to SignIn/SignUpForm**: `useSearchParams()` requires Suspense for Next.js static prerender. Wrapped internally so callers don't need to think about it. Build confirms `/inloggen` + `/registreren` as `○ (Static)`.

## Open follow-ups (non-blocking, captured for tracking)

- **First protected `app/(app)/*` page MUST call `auth.api.getSession()` server-side**. Middleware cookie check is intentionally lightweight; the real authorization gate is downstream. Document this in any new page task spec going forward.
- `apps/web/tests/lib/auth/sign-up.test.ts` duplicates the Zod schemas inline. Better: import from the form components to prevent drift. Trivial refactor; add to backlog when test patterns get a pass.
- Better Auth's docs note that some session-edge-cases (CSRF, refresh) have separate config options. Revisit at "auth hardening" pass post-PoC.
- `lib/auth/server.ts` reads `process.env` directly. Once a circular-import-safe pattern exists in `lib/env.ts`, route auth env access through the validated path.
