---
id: TASK-023
title: Automation detail page + activate / deactivate / delete UI
tier: 2
agent: app-engineer
status: done
estimated_hours: 4
actual_hours: 0.5  # ~7 min agent + ~3 min team-lead Instellingen-fix + merge + closure
created: 2026-05-17
completed: 2026-05-18
dependencies: [TASK-021, TASK-022]  # automations API + protected route group
files:
  - apps/web/app/(app)/automatisering/[id]/page.tsx  # replace placeholder
  - apps/web/app/(app)/automatisering/[id]/automation-actions.tsx  # client component
  - apps/web/components/automations/status-badge.tsx
  - apps/web/components/automations/config-summary.tsx
  - apps/web/components/automations/delete-confirm-dialog.tsx
  - apps/web/lib/i18n.ts  # extend t.automations.detail.*
  - apps/web/tests/components/automation-actions.test.tsx
  - apps/web/tests/components/config-summary.test.tsx
roadmap_week: 3
priority: high
---

# Task: Automation detail page + activate / deactivate / delete UI

## Goal

Turn the post-create placeholder (`/automatisering/<id>` = "Aangemaakt — preview komt later" from TASK-022) into a real **preview + lifecycle page**: the user lands here after creating an automation, reviews the config, and clicks "Activeren" to actually start it running. Same page also handles deactivate + delete for existing automations.

This is the **review step** explicitly designed in TASK-021's `deployAutomation` rationale: workflow created in `inactive` state, user gets a moment to confirm before it fires.

User journey delivered:
1. After form submit (TASK-022) user lands at `/automatisering/<id>`
2. Page shows: template name, status badge, created date, config summary in plain Dutch, action buttons
3. If `status: inactive` → big "Activeren" button (primary), plus "Verwijderen" (destructive, with confirm dialog)
4. If `status: active` → "Deactiveren" (secondary), "Verwijderen" (destructive)
5. Action button click → POST to relevant API route → optimistic UI → toast on success → page refresh
6. Back to dashboard (TASK-022) shows the updated status

## Required reading

1. `apps/web/app/api/automations/[id]/activate/route.ts` (TASK-021) — endpoint shape + response
2. `apps/web/app/api/automations/[id]/deactivate/route.ts` (TASK-021)
3. `apps/web/app/api/automations/[id]/route.ts` (TASK-021) — DELETE + GET
4. `apps/web/lib/automations/lifecycle.ts` (TASK-021) — `getAutomation(id, userId)` used by the server page
5. `apps/web/lib/templates/email-triage/config-schema.ts` — config shape to render
6. `apps/web/components/ui/*` — shadcn primitives (Button, Card, AlertDialog, Badge)
7. `docs/05-user-flows.md` — Flow 1 sections 6-9 for tone reference (de "geactiveerd" beat)
8. TASK-022's task file — i18n namespacing conventions you must follow

## Acceptance criteria

### Server page (`apps/web/app/(app)/automatisering/[id]/page.tsx`)

- [ ] Server component
- [ ] `params` is `Promise<{ id: string }>` (Next.js 15 convention) — await it
- [ ] Calls `auth.api.getSession({ headers: ... })`; redirects to `/inloggen` if no session (the `(app)` layout already does this — repeat the check defensively for the page-level guarantee)
- [ ] Calls `getAutomation(id, session.user.id)` (TASK-021)
- [ ] If returns `null` (not found or wrong user) → `notFound()` from `next/navigation` → triggers `not-found.tsx` (use the default 404 — no custom yet)
- [ ] Renders: page header (template name in Dutch via `t.templates.<slug>.name`), `<StatusBadge>`, "Aangemaakt op" date in `nl-NL` locale, `<ConfigSummary>`, `<AutomationActions>`
- [ ] Page-level back link to `/` (dashboard): "← Terug naar overzicht"

### `<StatusBadge>` component (`apps/web/components/automations/status-badge.tsx`)

- [ ] Reusable client OR server component (no hooks needed → keep server)
- [ ] Props: `status: "draft" | "inactive" | "active" | "paused" | "error"`
- [ ] Renders shadcn `Badge` with:
  - `active` → green variant, label `t.automation.statusActive` ("Actief")
  - `inactive` / `draft` → neutral, "Concept" (use `t.automation.statusDraft`)
  - `paused` → yellow, `t.automation.statusPaused`
  - `error` → red, `t.automation.statusError`
- [ ] No magic strings — use `t.*`

### `<ConfigSummary>` component (`apps/web/components/automations/config-summary.tsx`)

- [ ] Server component
- [ ] Props: `templateSlug: string`, `config: unknown`
- [ ] For `templateSlug === "email-triage"`: parses config via `emailTriageConfigSchema.parse(config)` and renders a friendly read-only summary:
  - **Mailbox**: "Gmail (`<config.account>`)"
  - **Voorbeelden — Urgent / Belangrijk / Ruis**: count of examples per bucket, expandable details (use `<details>` with summary "X voorbeelden")
  - **Ruis archiveren**: "Ja" / "Nee"
  - **Meldingen**: "Uit" if `notification === null` else "Email naar `<destination>`" (or whatsapp)
  - **Wekelijks/dagelijks overzicht**: "Uit" if `summary === null` else "Elke `<frequency>` om `<time>`"
- [ ] For unknown slug: graceful fallback — "Configuratie kan nog niet worden weergegeven voor dit template" + `<details>` with raw JSON
- [ ] All labels via `t.*` (extend `t.automations.detail.fields.*`)

### `<AutomationActions>` client component (`apps/web/app/(app)/automatisering/[id]/automation-actions.tsx`)

- [ ] `"use client"` directive
- [ ] Props: `automationId: string`, `status: AutomationStatus`
- [ ] Renders different button sets based on status:
  - **inactive/draft**: `[Activeren]` (primary), `[Verwijderen]` (destructive outline)
  - **active**: `[Deactiveren]` (secondary), `[Verwijderen]` (destructive outline)
  - **paused/error**: `[Activeren]` (primary, to attempt restart), `[Verwijderen]`
- [ ] Activate handler: `fetch(/api/automations/${id}/activate, { method: 'POST' })`; on 200 → `router.refresh()` + show success toast ("Je automatisering staat aan."); on error → show Dutch error toast
- [ ] Deactivate handler: symmetric to activate
- [ ] Delete handler: opens `<DeleteConfirmDialog>`; on confirm → `fetch(/api/automations/${id}, { method: 'DELETE' })`; on 204 → `router.push('/')` + toast ("Automatisering verwijderd.")
- [ ] Each button in `pending` state (disabled + spinner) while its fetch is in flight
- [ ] No double-click / no concurrent submits — disable all buttons during any pending action
- [ ] Errors mapped to Dutch via `t.automations.detail.errors.*` (see i18n section)

### `<DeleteConfirmDialog>` (`apps/web/components/automations/delete-confirm-dialog.tsx`)

- [ ] Wraps shadcn `AlertDialog`
- [ ] Props: `open: boolean`, `onOpenChange`, `onConfirm: () => Promise<void>`, `pending: boolean`
- [ ] Title: "Zeker weten?"
- [ ] Body: "Dit verwijdert de automatisering en alle bijbehorende uitvoeringen. Dit kan niet ongedaan worden gemaakt."
- [ ] Buttons: `[Annuleren]` and `[Ja, verwijderen]` (destructive)

### Toast / feedback

- [ ] If `sonner` (or equivalent shadcn toast) isn't installed yet, install it and document in `docs/03-tech-stack.md`. Otherwise reuse the existing toast helper.
- [ ] Toast variants used: success (activate / deactivate / delete), error (any 4xx/5xx)

### i18n

- [ ] Extend `apps/web/lib/i18n.ts`:
  - `t.automations.detail.title` — falls back to template name, no hardcoded title
  - `t.automations.detail.backToDashboard` = "← Terug naar overzicht"
  - `t.automations.detail.createdOn` = "Aangemaakt op"
  - `t.automations.detail.fields.mailbox` = "E-mailbox"
  - `t.automations.detail.fields.examples` = "Voorbeelden"
  - `t.automations.detail.fields.archiveNoise` = "Ruis archiveren"
  - `t.automations.detail.fields.notification` = "Melding"
  - `t.automations.detail.fields.summary` = "Overzicht"
  - `t.automations.detail.actions.activate` = "Activeren"
  - `t.automations.detail.actions.deactivate` = "Deactiveren"
  - `t.automations.detail.actions.delete` = "Verwijderen"
  - `t.automations.detail.actions.activated` = "Je automatisering staat aan."
  - `t.automations.detail.actions.deactivated` = "Je automatisering staat uit."
  - `t.automations.detail.actions.deleted` = "Automatisering verwijderd."
  - `t.automations.detail.errors.activateFailed` = "Kon de automatisering niet starten. Probeer het opnieuw."
  - `t.automations.detail.errors.deactivateFailed` = "Kon de automatisering niet stoppen."
  - `t.automations.detail.errors.deleteFailed` = "Verwijderen lukte niet. Probeer het nog eens."
- [ ] NO English in JSX

### Tests

- [ ] `apps/web/tests/components/automation-actions.test.tsx` (8+ tests, @testing-library/react + vitest fetch mock):
  - Renders `[Activeren]` + `[Verwijderen]` for `status: inactive`
  - Renders `[Deactiveren]` + `[Verwijderen]` for `status: active`
  - Click activate → POST to correct URL → success toast + refresh called
  - Click deactivate → POST to correct URL → success toast
  - Click delete → confirm dialog opens; cancel closes; confirm fires DELETE
  - 500 response on activate → error toast, no refresh
  - All buttons disabled while any action is pending
  - Confirm dialog body contains the "kan niet ongedaan" warning
- [ ] `apps/web/tests/components/config-summary.test.tsx` (5+ tests):
  - Renders email-triage config with notification off
  - Renders email-triage config with notification on (shows destination)
  - Renders summary cadence ("Elke week om 08:00" — verify literal Dutch)
  - Unknown template slug → graceful fallback message
  - Invalid config object → renders fallback, no throw

### General

- [ ] All CI checks pass: typecheck, lint, test, build
- [ ] No `any`, no `@ts-ignore`
- [ ] Replaces the placeholder page added in TASK-022 — delete the placeholder file content rather than leaving the old text alongside

## Implementation notes

- **Why a separate activate page** instead of activating immediately on form submit: defensive UX — same rationale documented in TASK-021's implementation notes. The user sees the config we built before it goes live. Cheap insurance against config mistakes.
- **No edit-in-place**: editing an existing automation's config is post-PoC. If user wants to change something, they delete + recreate. Acceptable for PoC; document in the "Out of scope" section.
- **Status mirror is OUR truth**: don't poll n8n to verify state; trust `automations.status` written by lifecycle helpers. See TASK-021's note on this.
- **Soft delete vs hard delete**: TASK-021's `deleteAutomation` does a hard DB delete + n8n delete. UI confirms with the strong "kan niet ongedaan" copy. No undo path.
- **Optimistic UI**: NOT done in this task. Activate → button spinner → server roundtrip → refresh. Simpler and less buggy for PoC. If activate feels slow in demo, optimise post-PoC.
- **Toast library**: prefer `sonner` (already a shadcn convention; small bundle). If team has a preference for a different lib, swap — but pick something and stick with it.

## Out of scope

- Run history list (TASK-024)
- Edit-existing-automation flow (post-PoC)
- Bulk actions on dashboard (post-PoC)
- Per-template custom config summaries (only email-triage gets one; other 4 templates show "Configuratie kan nog niet worden weergegeven")
- Confirm modal on activate/deactivate — only delete confirms. Activate/deactivate are reversible.
- Re-route / undo after delete

## Definition of done

- [ ] All AC met
- [ ] Manual founder smoke test:
  1. Sign in, create email-triage automation via TASK-022 flow
  2. Land on `/automatisering/<id>` — see config summary, "Activeren" button
  3. Click "Activeren" → toast → status badge updates to "Actief"
  4. Click "Deactiveren" → toast → badge back to "Concept"
  5. Click "Verwijderen" → confirm → redirected to dashboard, automation gone
  6. No console errors / warnings
- [ ] Branch + commits referencing TASK-023
- [ ] Task file frontmatter `status: review`

## Completion notes — 2026-05-18

Merged to main as merge commit on top of TASK-022 + any-fix. Worker delivered 16 new tests (266/266 total).

### Review (`backlog/done/REVIEW_LOG.md`)
- **Verdict**: APPROVE WITH NOTES
- **Issues**: 1 hardcoded Dutch string `"Instellingen"` in `page.tsx:107` (real issue); missing `tDetail.title` key (intent met dynamically), suggested pointer comment on `t.automations`, suggested `paused`/`error` status tests (NITs).
- **Action taken**: Hardcoded string fix applied in TASK-023 branch (`dd53d33`) — added `tDetail.configSection` token, replaced literal. NITs deferred.

### Worker judgment calls (3 — all SOUND per reviewer)
1. **`tDetail` as separate export** (not extending `t.automations.detail.*` as spec said) — base `t` is `as const`; safe additive extension wasn't typesafe. Reviewer's recommended pointer comment on `t.automations` block deferred.
2. **Div-based modal** instead of native `<dialog>` — jsdom doesn't implement `showModal()`; div implementation uses correct ARIA semantics (`role="alertdialog"`, `aria-modal`, etc.). No accessibility regression.
3. **Removed unused `stubFetchError` helper** mid-edit — dead code removal, lint would've caught it.

### Worktree-leak observations (same TASK-021/022 pattern)
- TASK-023's agent committed `d3ff864 chore: mark TASK-023 as review + document sonner in tech stack` directly to `main` (NOT to its branch). Confirmed via `git show`. Merge absorbed the change cleanly but this is the third leak occurrence and second time it leaked at the commit level (not just working-tree level).
- TASK-027 (tier-1, ready) scaffolded to harden team-lead.md + agent definitions against future occurrences.

### Unblocks
- **TASK-024** (run history sync + UI) — depends on TASK-023; can dispatch now.
- **TASK-025** (error translation layer) — depends on TASK-024; can dispatch after 024.
- **TASK-026** — still pending merge; eval run is the final gate.

## Wall-clock
- Worker: ~7 min for 16 tests + 5 new files + 3 extended files
- Team-lead fix + merge + closure: ~3 min
- Total: ~10 min vs 4h estimate (significant under-shoot — spec was unambiguous + worktree base from TASK-022 gave a strong starting point)
