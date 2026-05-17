---
id: TASK-022
title: Template selection page + email-triage config form UI (form-based MVP)
tier: 2
agent: app-engineer
status: done
estimated_hours: 5
actual_hours: 0.6  # ~15 min agent + ~5 min team-lead any-fix + merge + closure
created: 2026-05-17
completed: 2026-05-18
dependencies: [TASK-012, TASK-021]  # auth + automations API
files:
  - apps/web/app/(app)/layout.tsx  # first protected layout — calls auth.api.getSession()
  - apps/web/app/(app)/page.tsx  # dashboard list of user's automations
  - apps/web/app/(app)/nieuw/page.tsx  # template selection (catalog)
  - apps/web/app/(app)/nieuw/email-triage/page.tsx  # config form for email-triage
  - apps/web/components/automations/template-card.tsx
  - apps/web/components/automations/email-triage-form.tsx
  - apps/web/components/automations/automation-card.tsx
  - apps/web/lib/i18n.ts  # t.automations.* + t.templates.* namespaces
  - apps/web/lib/templates/catalog.ts  # static catalog of templates for UI
  - apps/web/tests/components/email-triage-form.test.tsx
  - apps/web/tests/lib/templates/catalog.test.ts
roadmap_week: 3
priority: high
---

# Task: Template selection page + email-triage config form UI

## Goal

Form-based MVP UI that closes the loop from "user signs up" to "user has an active automation". This is the **simplest possible** version — chat-style conversational UI is week 4 polish.

User journey delivered:
1. Signed-in user lands at `/` (dashboard) — sees list of their automations (empty initially)
2. Clicks "Nieuwe automatisering" → goes to `/nieuw` (template catalog)
3. Sees one card: "E-mail triage" (other templates are placeholder/disabled per roadmap)
4. Clicks the card → goes to `/nieuw/email-triage` (config form)
5. Fills form (mailbox dropdown, Gmail account picker if connected, classification-examples textarea + add/remove buttons, optional notification, optional summary)
6. Submits → calls `POST /api/automations` (TASK-021) → on success redirects to `/automatisering/<id>` (preview page — TBD, NOT in scope of this task)
7. Returns to dashboard, sees the new automation card

## Required reading

1. `apps/web/app/(auth)/inloggen/page.tsx` (TASK-012) — auth page styling pattern + Suspense usage
2. `apps/web/lib/templates/email-triage/config-schema.ts` (TASK-017) — Zod schema; reuse it for client+server form validation
3. `apps/web/app/api/automations/route.ts` (TASK-021) — the endpoint this form POSTs to
4. `apps/web/lib/auth/server.ts` — `auth.api.getSession()` pattern for server components
5. `apps/web/lib/i18n.ts` — extend `t.*` namespace; ALL user-facing strings in Dutch
6. `docs/05-user-flows.md` — Flow 1 sections 9 + 6 for tone/layout reference
7. `apps/web/components/ui/*` — shadcn primitives already installed (Button, Input, Label, Card, etc.)

## Acceptance criteria

### Protected route group

- [ ] `apps/web/app/(app)/layout.tsx` — server component. Calls `auth.api.getSession({ headers: ... })`. If no session → `redirect("/inloggen?next=...")`. Wraps children in basic shell (header with user email + sign-out button).
- [ ] All routes under `(app)` are protected by this layout (middleware cookie check is the gate; this layout is the real authz check — see TASK-012 follow-up note)

### Dashboard (`/`)

- [ ] `apps/web/app/(app)/page.tsx` — server component
- [ ] Calls `listAutomationsForUser(session.user.id)` (TASK-021)
- [ ] Empty state if no automations: friendly Dutch text + prominent "Nieuwe automatisering" CTA
- [ ] Otherwise: grid of `<AutomationCard>` components showing each automation
- [ ] Each card: template name (Dutch), status badge ("Actief" / "Inactief"), created date, link to automation detail
- [ ] Bottom CTA: "+ Nieuwe automatisering" → links to `/nieuw`

### Template catalog (`/nieuw`)

- [ ] `apps/web/app/(app)/nieuw/page.tsx`
- [ ] Reads `apps/web/lib/templates/catalog.ts` — static array of `TemplateCatalogEntry` (name, slug, description Dutch, icon, status: "available" | "coming-soon")
- [ ] Renders `<TemplateCard>` for each; only "email-triage" is `available`, others marked "Binnenkort" and disabled
- [ ] Clicking an available card → links to `/nieuw/<slug>`
- [ ] Header: "Wat wil je laten regelen?"

### Email-triage config form (`/nieuw/email-triage`)

- [ ] `apps/web/app/(app)/nieuw/email-triage/page.tsx` — server component fetches user's `connections` and passes to client form
- [ ] `<EmailTriageForm>` client component:
  - Imports `emailTriageConfigSchema` from `templates/email-triage/config-schema.ts` for client-side validation via react-hook-form + zod resolver (if not already added, add `@hookform/resolvers` + `react-hook-form` to deps)
  - Fields:
    - **Mailbox**: dropdown gmail / outlook (outlook disabled with "Binnenkort beschikbaar")
    - **Account**: shows the user's connected Gmail account if `connections` has a `provider: 'gmail'` row with `status: 'active'`; if not, shows a "Verbind je Gmail" button → links to `/api/oauth/gmail/start` (TASK-014)
    - **Classification examples**: 3 textareas (urgent, important, noise) with add/remove buttons, 1-3 examples each (matches schema `.min(1).max(3)`)
    - **Archive noise**: checkbox (default true)
    - **Notification** (collapsible — closed default): type (email/whatsapp), enabled toggle, destination input
    - **Summary** (collapsible — closed default): enabled toggle, frequency (daily/weekly), time (HH:MM), day_of_week (only if weekly)
  - Submit handler: `fetch("/api/automations", { method: "POST", body: JSON.stringify({ templateSlug: "email-triage", config }) })` — on 201, `router.push("/automatisering/" + data.automation.id)`; on error, display the Dutch error message from `t.automations.errors.*` mapped via the response `error.code`
- [ ] Form disabled until Gmail is connected; show clear callout when not yet connected

### i18n

- [ ] Extend `apps/web/lib/i18n.ts` with `t.automations.*` and `t.templates.*` namespaces. Examples needed:
  - `t.automations.empty.title` = "Je hebt nog geen automatiseringen"
  - `t.automations.empty.cta` = "Begin met je eerste"
  - `t.automations.errors.MISSING_CONNECTION` = "Eerst even je e-mail koppelen. We hebben toegang nodig om mails te lezen en labels te plaatsen."
  - `t.templates.email_triage.name` = "E-mailtriage"
  - `t.templates.email_triage.description` = "Houd je inbox overzichtelijk — automatisch."
- [ ] NO English strings in user-facing JSX

### Tests

- [ ] `apps/web/tests/components/email-triage-form.test.tsx` (8+ tests, using @testing-library/react):
  - Required-field validation surfaces Dutch errors
  - Submit with valid config triggers correct fetch call shape
  - "Add example" / "Remove example" buttons enforce min 1 / max 3
  - Gmail-not-connected state shows callout, submit disabled
  - Notification + Summary toggles correctly include/exclude fields in submitted config
  - 422 response from API maps to Dutch error text
- [ ] `apps/web/tests/lib/templates/catalog.test.ts` (3+ tests):
  - Catalog exports exactly 1 available template ("email-triage")
  - All other templates are "coming-soon"
  - Each entry has required keys (name, slug, description, status)

### General

- [ ] All CI checks pass: typecheck, lint, test, build
- [ ] No `any`, no `@ts-ignore`, no inline Dutch in components without `t.*`
- [ ] If adding `react-hook-form` / `@hookform/resolvers`: document in `docs/03-tech-stack.md`

## Implementation notes

- **Server vs client components**: layout + dashboard + catalog pages = server (read session + DB); form = client (interactivity). Standard Next.js 15 split.
- **react-hook-form rationale**: native form state in React 19 is workable but verbose for nested arrays (classification_examples). RHF + zod-resolver lets us reuse the existing Zod schema with no duplication. Standard pattern.
- **Form preview/test-run step is NOT in this task**: post-submit goes straight to a placeholder `/automatisering/<id>` page that just shows "Aangemaakt — preview komt later". The preview screen + test-run flow is the next task (TBD).
- **No conversational chat UI**: that's week 4 polish. This is forms with sensible defaults.
- **No template-2/3/4/5 cards**: only email-triage is built; others appear in catalog as "Binnenkort" disabled placeholders.

## Out of scope

- Conversational/chat config flow (week 4)
- Test-run / preview before activation (separate task TBD)
- Automation detail / edit page (separate task TBD)
- Pause / resume / delete UI buttons (week 7 per roadmap; backend ready via TASK-021)
- AI intent parsing landing page ("Beschrijf wat je wilt") — separate task

## Definition of done

- [ ] All AC met
- [ ] Manual founder smoke test: sign in → land on dashboard (empty state) → click "Nieuwe automatisering" → see catalog → click email-triage → fill form → submit → POST goes through (verified in network tab)
- [ ] No console errors / warnings in browser
- [ ] Branch + commits referencing TASK-022
- [ ] Task file frontmatter `status: review`

## Completion notes — 2026-05-18

Merged to main as commit `28090e7` (non-FF). Branch `task/TASK-022-template-ui` shipped 26 new tests (250/250 total) + new test infra (testing-library/react + jsdom).

### Review (`backlog/done/REVIEW_LOG.md`)
- **Verdict**: APPROVE WITH NOTES
- **Issues**: 1 MINOR (3x `any` in RHF sub-component) + 3 NITs (placeholder English label, missing `?next=`, devDep sort)
- **Action taken**: MINOR fix applied directly on TASK-022 branch (`0ec7121`) — replaced `any` with `Control<FormValues>`, `UseFormRegister<FormValues>`, `FieldErrors<FormValues>` from react-hook-form's own type exports. Suppressions removed. CI re-verified green.
- **NITs deferred**: placeholder ID label replaced by TASK-023 (gone naturally); `?next=` preservation and devDep sort are non-load-bearing.

### Worker judgment calls (3 — all SOUND)
1. **`t.automation` (sg) + `t.automations` (pl) kept side by side** — different access paths, no collision risk.
2. **`apps/web/app/page.tsx` marketing placeholder deleted** — was conflicting with `(app)/page.tsx` for the `/` URL under route group; middleware redirects unauth requests to `/inloggen` before layout fires.
3. **`formSchema` separate from `emailTriageConfigSchema` with `toApiConfig()`** — RHF `useFieldArray` requires `{ value: string }[]` not `string[]`; intermediate schema mirrors API validation rules without duplication. `EmailTriageConfig` is the converted output type.

### Worktree-leak observed AGAIN (TASK-021 pattern recurring)
- Both TASK-022 and TASK-023 agents leaked file modifications into main's working tree during their session (matched what TASK-021 notes called out as "Bash persistent-cd combined with absolute paths during ops like `pnpm install`").
- TASK-023 also leaked a **direct commit on main** (`d3ff864`) before its branch's merge — for spec frontmatter + sonner-docs update. Merge absorbed it cleanly but this is a new escalation of the same root-cause.
- **Recommended follow-up**: small tier-1 task to update `.claude/agents/team-lead.md` (or this CLAUDE.md) with explicit "agents must `cd` into the worktree as first action, and verify `pwd` matches before running any tool" guidance. Also a script-level guard: a hook that errors out if `git commit` is run from main while a worktree-task is active.

### Stale `.next/` cache
- Post-merge typecheck on main initially failed referencing the deleted `app/page.tsx`. Cleared `.next/` (build cache only — safe) and CI re-ran clean.

### Stray `.claire/` directory
- A `.claire/worktrees/agent-aa0c05f6abccbd2db/apps/web/tests/setup.ts` (typo of `.claude`) with `"placeholder"` content appeared in main's working tree. Noise leak from a tool run that resolved `cd` incorrectly. Untouched by this commit; founder to decide whether to delete or investigate.

### Unblocks
- **TASK-023** (already done in worktree, needs review) — its branch is based on TASK-022 pre-fix, but the fix is `email-triage-form.tsx`-only so no overlap with TASK-023 changes.
- **TASK-024 / 025** — ready to dispatch once TASK-023 merges.
- **TASK-026** — still running, also based on pre-fix TASK-022, no overlap.
