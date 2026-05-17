---
id: TASK-021
title: Workflow deploy orchestrator + automation lifecycle (create/activate)
tier: 2
agent: app-engineer
status: done
estimated_hours: 4
actual_hours: 0.8  # ~8 min agent + ~15 min team-lead salvage (pre-existing-break fixes) + closure
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-013, TASK-015, TASK-018, TASK-020]  # n8n client, runner, email-triage generator, injection layer
files:
  - apps/web/lib/automations/deploy.ts
  - apps/web/lib/automations/lifecycle.ts
  - apps/web/lib/db/queries/automations.ts  # extended
  - apps/web/app/api/automations/route.ts  # POST + GET (list)
  - apps/web/app/api/automations/[id]/route.ts  # GET + DELETE
  - apps/web/app/api/automations/[id]/activate/route.ts
  - apps/web/app/api/automations/[id]/deactivate/route.ts
  - apps/web/tests/lib/automations/deploy.test.ts
  - apps/web/tests/api/automations/automations.test.ts  # agent put under api/automations/ subdir
roadmap_week: 3
priority: high
---

# Task: Deploy orchestrator + automation lifecycle

## Goal

Stitch the parts built so far into a **single deploy pipeline** that a Server Action / API route can call:

```typescript
// Conceptual pipeline:
const config = userConfigFromForm;                          // validated EmailTriageConfig
const workflow = generateEmailTriageWorkflow(config);       // TASK-018
const ready = await injectCredentialsAndLabels(workflow, ctx); // TASK-020
const { id: n8nId } = await n8nClient.createWorkflow(ready);   // TASK-013
const automation = await insertAutomationRow({ userId, templateSlug, configJson, n8nWorkflowId: n8nId });
return automation;
```

Plus a separate **activate** step (so the user has a moment to review the config before turning the workflow on in n8n) and a **delete** path.

## Required reading

1. `apps/web/lib/templates/runner.ts` (TASK-015) — `runTemplate(slug, config)` already validates config + dispatches to the right generator. Use this; don't re-do the dispatch.
2. `apps/web/lib/templates/credential-injection.ts` (TASK-020) — `injectCredentialsAndLabels(workflow, ctx)`
3. `apps/web/lib/n8n/client.ts` (TASK-013) — `createWorkflow`, `activateWorkflow`, `deactivateWorkflow`, `deleteWorkflow`
4. `apps/web/lib/db/schema.ts` (TASK-011) — `automations` table shape; this task only adds **helpers** to `apps/web/lib/db/queries/automations.ts`, no schema changes
5. `.claude/agents/app-engineer.md` — API route conventions, Zod validation, error format `{ error: { code, message, details? } }`
6. `apps/web/lib/auth/server.ts` — `auth.api.getSession()` pattern for server-side auth on protected routes

## Acceptance criteria

### `apps/web/lib/automations/deploy.ts`

- [ ] Exports `deployAutomation(input): Promise<Automation>` with input shape:
  ```typescript
  {
    userId: string;
    templateSlug: "email-triage" | ...; // typed via union of registered slugs
    config: unknown; // pre-validation; deploy will validate via runner
  }
  ```
- [ ] Implementation steps (in this exact order):
  1. Call `runTemplate(templateSlug, config)` (TASK-015) → returns validated config + generated `N8nWorkflow`
  2. Call `injectCredentialsAndLabels(workflow, { userId, mailbox: validatedConfig.mailbox })` (TASK-020)
  3. POST to n8n via `n8nClient.createWorkflow(ready)` → returns `{ id: n8nWorkflowId }`
  4. Insert `automations` row with `{ userId, templateSlug, configJson: validatedConfig, n8nWorkflowId, status: "inactive" }`
  5. Return the new row
- [ ] **Failure rollback**: if step 4 fails after step 3 succeeded, attempt `n8nClient.deleteWorkflow(n8nWorkflowId)` to avoid orphans. Log the rollback attempt. If rollback also fails, log loudly (orphan-workflow telemetry) but still throw the original DB error.
- [ ] Errors bubble up using existing classes: `TemplateError`, `MissingConnectionError`, `UnresolvedPlaceholderError`, `N8nError` (from TASK-013). No new error classes here — just propagate.

### `apps/web/lib/automations/lifecycle.ts`

- [ ] `activateAutomation(automationId, userId): Promise<Automation>`:
  1. Load automation row; verify `automation.userId === userId` (authz)
  2. Call `n8nClient.activateWorkflow(automation.n8nWorkflowId)`
  3. Update `automations.status = "active"`
  4. Return updated row
- [ ] `deactivateAutomation(automationId, userId): Promise<Automation>` — symmetric
- [ ] `deleteAutomation(automationId, userId): Promise<void>`:
  1. Load + authz check
  2. Call `n8nClient.deleteWorkflow(...)` (idempotent — 404 from n8n = treat as "already gone, continue")
  3. Delete row from `automations`
- [ ] `getAutomation(automationId, userId): Promise<Automation | null>` — authz-gated read
- [ ] `listAutomationsForUser(userId): Promise<Automation[]>` — ordered by `created_at DESC`

### `apps/web/lib/db/queries/automations.ts` (extend, do not rewrite)

- [ ] `insertAutomation(row): Promise<Automation>` — returns the inserted row (Drizzle `.returning()`)
- [ ] `updateAutomationStatus(id, status): Promise<Automation>`
- [ ] `deleteAutomationById(id): Promise<void>`
- [ ] `getAutomationById(id): Promise<Automation | undefined>`
- [ ] `listAutomationsByUser(userId): Promise<Automation[]>` — `ORDER BY created_at DESC`

### API routes

- [ ] `POST /api/automations` — create automation
  - Server-side auth via `auth.api.getSession()` (401 if no session)
  - Zod-validate body: `{ templateSlug, config: unknown }`
  - Call `deployAutomation({ userId: session.user.id, templateSlug, config })`
  - Return `201 { automation }`
  - 400 on validation/template error; 404 on missing connection; 500 on n8n/DB error (with proper code)
- [ ] `POST /api/automations/[id]/activate`
  - Auth-gated
  - Call `activateAutomation(id, userId)`
  - Return `200 { automation }`
- [ ] `POST /api/automations/[id]/deactivate` — symmetric
- [ ] `DELETE /api/automations/[id]`
  - Auth-gated
  - Call `deleteAutomation(id, userId)`
  - Return `204` (no body)
- [ ] `GET /api/automations` — `listAutomationsForUser(userId)` → `200 { automations: [...] }`
- [ ] `GET /api/automations/[id]` — `getAutomation(id, userId)` → `200 { automation }` or `404`

### Tests

- [ ] `apps/web/tests/lib/automations/deploy.test.ts` (8+ tests):
  - Happy path (mocked runner, injection, n8n, DB) → returns automation row with `status: inactive`
  - Template error → throws, no n8n call made
  - Missing connection → throws `MissingConnectionError`, no n8n call made
  - Unresolved placeholder → throws, no n8n call made
  - n8n createWorkflow fails → throws, no DB insert
  - DB insert fails AFTER n8n succeeded → throws DB error, n8nClient.deleteWorkflow called for rollback
  - DB insert fails AND rollback fails → throws original DB error, rollback failure logged
- [ ] `apps/web/tests/api/automations.test.ts` (10+ tests covering all 6 routes — happy + auth + 404 + validation paths)

### General

- [ ] All CI checks pass: typecheck, lint (type-aware), test, build
- [ ] Logger: log `{ userId, templateSlug, n8nWorkflowId, durationMs }` at info on success. Log `{ userId, templateSlug, stage, error.code }` at warn on failure. Never log raw config (may contain user data).
- [ ] No new npm dependencies

## Implementation notes

- **Why a separate activate step?** The user fills the config form, hits "Aanmaken" → workflow is built and uploaded to n8n in `inactive` state. They land on a review/preview screen and click "Activeren" to actually start it running. This separates "the system understood your config" from "and is now actively watching your inbox" — gives a moment to catch config mistakes before the workflow fires. Defensive UX choice — discussed in `docs/05-user-flows.md`.
- **n8n status mirror**: `automations.status` is OUR truth, mirrored from n8n at activate/deactivate time. We don't poll n8n; we trust our DB. This is fine because we control the writes. If a workflow gets deactivated directly in n8n (out-of-band), our status will be stale — that's a known limitation; sync is a post-PoC concern.
- **Rollback in deploy**: rollback is best-effort. The orphan-workflow scenario (n8n has a workflow we don't track in DB) is rare and recoverable manually via n8n UI. Log + alert beats trying complex transactions across two systems.
- **Authz pattern**: every lifecycle function takes `userId` and checks `automation.userId === userId`. Don't move this to middleware — keep authorization next to the data access for clarity.
- **No UI in this task**: API routes only. UI form for creating an automation comes in TASK-022 (not yet specced).

## Out of scope

- UI form for template selection / config (TASK-022, to be specced)
- Run history / executions table (week 7)
- Pause/resume UI (week 7 — backend exists here)
- Edit-existing-automation flow (post-PoC)
- Multi-template-per-automation orchestration (not in roadmap)

## Definition of done

- [ ] All AC met
- [ ] All 6 API routes have integration-style tests with mocked DB + n8n client
- [ ] Deploy pipeline survives a `MissingConnectionError` cleanly (no n8n calls, no DB writes)
- [ ] Rollback fires on DB-after-n8n failure (verified by test)
- [ ] Branch + commits referencing TASK-021
- [ ] Task file frontmatter `status: review`
- [ ] Manual founder smoke test deferred until UI lands (TASK-022) — for now, `curl` POST against `/api/automations` with a valid session cookie + config produces a row + n8n workflow ID

## Completion notes — 2026-05-17

- **Isolation check WORKED in commit form**: worker committed to `worktree-agent-a44327fd3197b5a3b` HEAD `95d724a`. HOWEVER there was a **partial working-tree leak** on main during the agent's session — same files appeared as untracked/modified in main's working tree. Likely caused by Bash persistent-cd combined with absolute paths during ops like `pnpm install`. Cleaned up by stashing main's working tree before merge (no work lost — same content lived in the worktree's commits). **No mitigation added yet**; observed once; if it recurs, the team-lead.md guidance needs updating to include "check `git status` on main after any subagent dispatch — leaked files mean a tool ran outside isolation".
- Merged as **non-FF** (`1390e5f`). Auto-merge resolved cleanly.
- **NO review-agent dispatched**: salvage flow handled directly because the worker's "pre-existing failures" claim turned out to be ACCURATE — both build break (Next.js 15 route export check on TASK-014's `signState`) and the schema.test.ts env-import issue were real, pre-existing, and unrelated to TASK-021's code. See follow-up commit `e514ea7` for the fixes.
- Review verdict: **POST-HOC APPROVE** (team-lead manual review). All AC fulfilled. Code structure clean. Tests substantial (35 new — 10 deploy unit + 25 API integration).

### 5 worker judgment calls (all SOUND)

1. **Direct registry call vs `runTemplate`**: `runner.ts` exports `createAutomation` (full 7-step pipeline including activate+DB), not a pure-generation `runTemplate`. Worker called the registry+injection directly to match the spec's "create inactive → activate later" intent. Sound — the spec's reading list was imprecise about `runTemplate`'s actual shape.
2. **Rollback error vs original error**: when DB-insert-after-n8n-create fails, worker re-throws the original DB error (not the rollback failure). Rollback failure logged at `logger.error` for orphan-workflow telemetry. Sound.
3. **`name` field added to deploy input**: the schema has a non-null `name` column; the spec's `DeployAutomationInput` typed shape didn't include it. Worker added it. Sound — required by schema.
4. **`getAutomationsByUserId` two-arg overload preserved** for the existing `schema.test.ts` test. Backward-compat retained alongside the new single-arg form. Sound.
5. **`AutomationNotFoundError` for both 404 and authz failure**: unified to avoid leaking existence of other users' automations. Sound — standard authz pattern.

## Post-merge fixes (commit `e514ea7`)

Two pre-existing breaks surfaced when TASK-021's `pnpm build` gate fired (build had been skipped in TASK-014/TASK-020 closure verification):

1. **`signState`/`verifySignedState`/`OAUTH_STATE_COOKIE` moved out of `app/api/oauth/gmail/start/route.ts`** to `apps/web/lib/oauth/state.ts`. Next.js 15 strictly type-checks `route.ts` exports against a fixed allowlist; helper exports failed it.
2. **`tests/lib/db/schema.test.ts` now mocks `@/lib/env` + `@/lib/db`** at hoist time. Previously, queries didn't transitively import `lib/db`; TASK-021's extension introduced a real `db` import that loads env validation. Added `vi.mock(...)` calls before imports.

**Lesson learned**: ALWAYS run `pnpm build` in post-merge verification, not just typecheck+lint+test. Adding to team-lead closure ritual.

## Open follow-ups (non-blocking)

1. **Manual founder smoke test**: `curl POST /api/automations` with a valid session cookie + email-triage config → expect 201 with `automation.id`. Blocked on:
   - Real Gmail connection in `connections` (TASK-014 founder smoke test)
   - n8n instance running
   - DB migrations applied locally (`pnpm db:migrate`)
2. **`updateAutomationStatus` bumps `updatedAt` manually**: if Drizzle gains auto-update triggers post-PoC, this should be removed. Documented in inline comment.
3. **No UI yet**: TASK-022 (form-based UI) is specced and ready to dispatch.
4. **API tests use mocked DB**: integration tests against a real Postgres are out of scope until QA-engineer's E2E pass post-PoC.

## Wall-clock

- Worker: ~8 min for 35 tests + 9 new files + 2 extended files
- Team-lead salvage: ~15 min (isolate leak triage + 2 pre-existing fixes + closure)
- Total: ~23 min vs 4h estimate

## Unblocks

- **TASK-022** (UI form) can now dispatch — `POST /api/automations` exists.
