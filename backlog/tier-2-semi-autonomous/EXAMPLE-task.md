---
id: EXAMPLE-T2
title: Implement signup page with email + Google OAuth
tier: 2
agent: app-engineer
status: example  # not 'ready' — this is an example
estimated_hours: 4
created: 2026-05-17
dependencies: [EXAMPLE-AUTH-CONFIG]  # depends on Better Auth being configured
files:
  - apps/web/app/(auth)/signup/page.tsx
  - apps/web/app/(auth)/signup/SignupForm.tsx
  - apps/web/app/api/auth/callback/google/route.ts
  - apps/web/lib/i18n.ts  # add auth strings
roadmap_week: 1
---

# Task: Signup page with email + Google OAuth

> ⚠️ EXAMPLE TASK — do not pick up. This shows the format for Tier 2 tasks.

## Goal

Users can sign up with either email + password or Google account. Form validates inputs, creates account, redirects to onboarding.

## Why this is Tier 2

- Clear spec exists (`docs/05-user-flows.md` section "Signup")
- Multiple components to build with some judgment in styling/structure
- Better Auth handles the heavy lifting but config needs care
- Reviewable in 15 min by following AC

## Acceptance criteria

- [ ] Route `/signup` renders the SignupForm
- [ ] Form has fields: email, password, confirm password
- [ ] Form validates client-side with Zod + react-hook-form
- [ ] Email format validated; password min 8 chars
- [ ] "Sign in with Google" button works end-to-end (OAuth flow)
- [ ] Successful signup → redirect to `/automatiseringen/nieuw` (onboarding)
- [ ] Existing email → friendly error "Dit e-mailadres is al in gebruik. Inloggen?"
- [ ] All Dutch strings via `lib/i18n.ts`
- [ ] Server-side error handling (DB errors, OAuth failures)
- [ ] Mobile-responsive
- [ ] No console errors
- [ ] Lighthouse accessibility ≥ 90

## Implementation notes

- Use Better Auth's email + password + Google providers
- See `docs/03-tech-stack.md` for auth library docs
- Design reference: `docs/05-user-flows.md` step 2
- i18n strings under `auth.signup.*`
- Form component: client component (interactive)
- Page wrapper: server component
- Error toasts via existing Toast component (or shadcn/ui)

## Test scenarios

To verify (manual + automated):
1. Sign up with new email + password → success → redirect to onboarding
2. Sign up with existing email → friendly error shown
3. Sign up with invalid email → validation error inline
4. Sign up with weak password → validation error inline
5. Click Google → OAuth flow → return → account created
6. Cancel Google OAuth → return to signup page (no error)

## Out of scope

- Login page (separate task)
- Password reset (separate task)
- Microsoft OAuth (week 2 task)
- Multi-tenant (future)
- Email verification (post-PoC)

## Definition of done

- [ ] All AC met
- [ ] Tests added (form validation + happy path)
- [ ] Manual test of all 6 scenarios
- [ ] Branch `feat/EXAMPLE-T2-signup`
- [ ] PR opened
- [ ] Review-agent approval
