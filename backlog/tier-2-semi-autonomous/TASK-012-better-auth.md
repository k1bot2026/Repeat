---
id: TASK-012
title: Set up Better Auth with email/password + Google OAuth
tier: 2
agent: app-engineer
status: ready
estimated_hours: 4
created: 2026-05-17
dependencies: [TASK-010, TASK-011]
files:
  - apps/web/package.json  # add better-auth
  - apps/web/lib/auth/server.ts
  - apps/web/lib/auth/client.ts
  - apps/web/middleware.ts
  - apps/web/app/(auth)/inloggen/page.tsx
  - apps/web/app/(auth)/registreren/page.tsx
  - apps/web/app/api/auth/[...all]/route.ts
  - apps/web/lib/db/migrations/  # follow-up migration with auth tables
roadmap_week: 2
priority: high
---

# Task: Better Auth — email/password + Google OAuth

## Goal

Users can register and log in using email/password OR Google OAuth. Sessions stored in our Postgres via Better Auth's Drizzle adapter. Protected routes under `app/(app)/*` redirect unauthenticated users to `/inloggen`.

## Acceptance criteria

- [ ] Better Auth latest installed with the Drizzle adapter
- [ ] **Better Auth configured to use UUID v4 for user IDs** — matches the `uuid` type declared in TASK-011 for `automations.user_id`, `connections.user_id`, `audit_logs.user_id`. If Better Auth's default is non-UUID strings, override via its ID generator option.
- [ ] Better Auth's auth tables (`users`, `sessions`, `accounts`, `verifications`) added to our schema in `lib/db/schema.ts`, and a follow-up migration committed
- [ ] FKs from `automations.user_id`, `connections.user_id`, `audit_logs.user_id` updated to reference `users.id` (separate migration file)
- [ ] `apps/web/lib/auth/server.ts` exports the configured `auth` instance
- [ ] `apps/web/lib/auth/client.ts` exports the typed client helpers for React components
- [ ] Email/password registration + login flow works end-to-end
- [ ] Google OAuth registration + login flow works (env: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`)
- [ ] Session cookies: HttpOnly, SameSite=Lax, Secure (only in prod), 30-day rolling expiration
- [ ] `apps/web/middleware.ts` enforces auth on `app/(app)/*` — unauthenticated users redirected to `/inloggen?next=<path>`
- [ ] Logged-in users hitting `/inloggen` or `/registreren` are redirected to `/`
- [ ] All UI strings in Dutch via `lib/i18n.ts` (`t.auth.*`)
- [ ] Form validation client + server with Zod (per `app-engineer.md` conventions)
- [ ] Error states with clear Dutch messages: "Wachtwoord onjuist", "Dit e-mailadres is al in gebruik", "Inloggen via Google mislukt — probeer het opnieuw"
- [ ] At least one happy-path Vitest test for email+password sign-up (DB mocked or in-memory)
- [ ] All CI checks pass

## Implementation notes

- Better Auth's schema is autoritative for users/sessions/accounts — let it own those. Our `lib/db/schema.ts` should re-export those tables so Drizzle queries can reference them.
- Better Auth provides a Next.js route handler at `app/api/auth/[...all]/route.ts` — wire it up per their Next.js setup guide
- Google OAuth scopes for sign-in only: `openid email profile`. NOT Gmail scopes (those are TASK-014).
- Sign-up + sign-in forms via Server Actions, not API routes (per `app-engineer.md`)
- Form schemas in Zod, used both client-side (react-hook-form resolver) and server-side (re-parse on submit)
- Add `t.auth = { signIn, signUp, signOut, ... }` namespace in `lib/i18n.ts`
- Read `.claude/agents/app-engineer.md` for the i18n + forms patterns
- Document required Google Cloud Console setup (authorized redirect URI: `${NEXT_PUBLIC_APP_URL}/api/auth/callback/google`) in `docs/01-quickstart.md`

## Out of scope

- Microsoft/Outlook OAuth (later when we build Outlook-based templates)
- Password reset flow (separate task, post-PoC if not in demo path)
- Email verification flow (post-PoC, document as TODO)
- 2FA (post-PoC)
- Account deletion / GDPR data export (post-PoC compliance work)
- User profile/settings page (separate task)
- Custom session UI (use Better Auth's defaults for now)

## Definition of done

- [ ] All AC met
- [ ] Manual smoke test in dev: register via email, register via Google, log out, log in, hit protected route, hit `/inloggen` while logged in (should redirect)
- [ ] No `any`, no inline Dutch strings in JSX
- [ ] Branch + commits referencing TASK-012
- [ ] Task file frontmatter `status: review`
