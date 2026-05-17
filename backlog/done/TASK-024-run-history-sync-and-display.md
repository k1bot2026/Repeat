---
id: TASK-024
title: Run history — sync n8n executions to DB + display on detail page
tier: 2
agent: app-engineer
status: done
estimated_hours: 5
actual_hours: 0.3  # ~8 min agent + ~3 min team-lead merge + closure (no fix needed — APPROVE clean)
created: 2026-05-17
completed: 2026-05-18
dependencies: [TASK-013, TASK-021, TASK-023]  # n8n client (executions API) + automations API + detail page
files:
  - apps/web/lib/automations/runs-sync.ts  # the sync function
  - apps/web/lib/db/queries/runs.ts  # DB helpers for runs table
  - apps/web/app/api/automations/[id]/runs/route.ts  # GET — list runs (triggers sync)
  - apps/web/app/(app)/automatisering/[id]/page.tsx  # extend to include <RunList>
  - apps/web/components/automations/run-list.tsx
  - apps/web/components/automations/run-row.tsx
  - apps/web/components/automations/run-status-icon.tsx
  - apps/web/lib/i18n.ts  # extend t.runs.*
  - apps/web/tests/lib/automations/runs-sync.test.ts
  - apps/web/tests/api/automations/runs.test.ts
  - apps/web/tests/components/run-list.test.tsx
roadmap_week: 3
priority: high
---

# Task: Run history sync + display

## Goal

Make execution history visible to the user. After an automation has run a few times, the detail page (TASK-023) shows a list: "Laatste 10 keer", with status (geslaagd / mislukt / bezig), wall-clock time, and items processed.

**The "did it actually work?" demo moment.** Without this, the founder demos creating an automation but can never show it actually executed.

## Approach choice — on-demand sync (PoC), background sync (post-PoC)

We deliberately pick the simplest viable mechanism for the PoC: **on-demand sync** when the user loads the detail page (or polls it open).

- Page loads → server fetches recent executions from n8n via `listExecutions({ workflowId })` → upserts into our `runs` table → query `runs` for that automation → render list
- A "Ververs" button on the run list does the same sync explicitly
- No webhooks, no cron-poller, no background worker. Fully synchronous on request.

**Why not webhooks?** n8n's execution webhook setup is per-workflow and adds dispatch + auth complexity. Adds 1-2 days of work for a demo loop we can deliver in hours.

**Why not a background poller?** Cron + BullMQ already in the stack but introducing a runs-poller is a moving part — better to defer until we know the read pattern.

**Drawback we accept**: detail page is slightly slower on first load (extra n8n round-trip). Stale data between page loads — but the "Ververs" button covers that. Demo-acceptable.

## Required reading

1. `apps/web/lib/n8n/client.ts` (TASK-013) — `listExecutions(input)` + `Execution` type
2. `apps/web/lib/n8n/types.ts` — `Execution`, `ExecutionList`, `ListExecutionsInput` shapes
3. `apps/web/lib/db/schema.ts` — `runs` table (lines ~150-185); columns + status enum already in place
4. TASK-023's spec — the page you're extending
5. `apps/web/lib/automations/deploy.ts` (TASK-021) — `Automation` type
6. `apps/web/lib/logger.ts` — pino logger conventions

## Acceptance criteria

### `apps/web/lib/db/queries/runs.ts` — DB helpers

- [ ] `upsertRunFromExecution(input): Promise<Run>` — insert OR update by `(automationId, n8nExecutionId)`:
  ```typescript
  {
    automationId: string;
    n8nExecutionId: string;
    status: "running" | "success" | "failed" | "cancelled";
    startedAt: Date;
    finishedAt: Date | null;
    durationMs: number | null;
    errorMessage: string | null;
    errorDetails: unknown | null;
    itemsProcessed: number | null;
  }
  ```
  - Use Drizzle `.onConflictDoUpdate()` on a `(automation_id, n8n_execution_id)` unique pair. If this constraint doesn't exist, ADD IT as a Drizzle migration in this task (it's load-bearing).
- [ ] `listRunsByAutomation(automationId, limit = 20): Promise<Run[]>` — ordered `started_at DESC`
- [ ] `getMostRecentRun(automationId): Promise<Run | undefined>` — for sidebar "last run" display

### `apps/web/lib/automations/runs-sync.ts` — sync function

- [ ] Exports `syncRunsForAutomation(automation: Automation): Promise<{ synced: number }>`
- [ ] Skips work if `automation.n8nWorkflowId` is null (draft state) — returns `{ synced: 0 }`
- [ ] Calls `n8nClient.listExecutions({ workflowId: automation.n8nWorkflowId, limit: 20 })`
- [ ] Maps each `Execution` → `runs` row via a pure `mapExecutionToRun(execution, automationId)` helper (export it for testing)
  - n8n's execution status mapping:
    - `finished === true && stoppedAt && data.resultData.error` → `failed`
    - `finished === true && stoppedAt` → `success`
    - `finished === false` → `running`
    - `mode === "manual"` + cancelled → `cancelled`
  - `itemsProcessed`: extracted from `data.resultData.runData` first-node output length when available; null otherwise (this is heuristic; document the limitation in a comment)
  - `errorMessage`: leave as `null` for now — translation lands in TASK-025; raw error in `errorDetails`
  - `errorDetails`: the raw error object from n8n if present, else null
- [ ] Calls `upsertRunFromExecution` for each mapped row
- [ ] Also updates `automations.last_run_at` to the most recent `startedAt` when ≥1 row synced
- [ ] Returns count
- [ ] All errors caught and logged (`logger.warn({ automationId, error })`) — sync MUST NOT throw to the API route; if n8n is down, the page just shows stale data

### `apps/web/app/api/automations/[id]/runs/route.ts` — GET

- [ ] Server-side auth (`auth.api.getSession`); 401 if no session
- [ ] Verifies `automation.userId === session.user.id` (use `getAutomation` from TASK-021); 404 otherwise
- [ ] Calls `syncRunsForAutomation(automation)`
- [ ] Calls `listRunsByAutomation(automationId, 20)`
- [ ] Returns `200 { runs: [...], syncedAt: ISO-8601 }` — `syncedAt` is the server timestamp after sync ran (for "Bijgewerkt om HH:MM" display)
- [ ] No POST/PUT — read-only endpoint

### `apps/web/components/automations/run-status-icon.tsx`

- [ ] Server or client (no hooks) — props: `status: Run["status"]`, optional `className`
- [ ] Render an icon (lucide-react: `CheckCircle2` for success, `XCircle` for failed, `Loader2` spinning for running, `MinusCircle` for cancelled) with semantic colour classes
- [ ] Decorative (`aria-hidden`) — the row's text label is the screen-reader source

### `apps/web/components/automations/run-row.tsx`

- [ ] Server component, props: `run: Run`
- [ ] Layout: `<status-icon> <status-label>   started_at_relative · duration · items_processed_text`
- [ ] `status-label`: `t.runs.statusSuccess` etc.
- [ ] `started_at_relative`: use a tiny helper `formatRelativeDutch(date)` you write inline — produces "2 minuten geleden", "Gisteren om 14:30", "12 mei om 09:15" using `nl-NL` `Intl.RelativeTimeFormat` / `Intl.DateTimeFormat`. No new dep.
- [ ] `duration`: only if `durationMs != null` — "1.2 sec", "23 sec", "3 min 14 sec"
- [ ] `items_processed_text`: only if `itemsProcessed != null` — "12 e-mails verwerkt" (singular: "1 e-mail verwerkt")
- [ ] If `status === "failed"` and `errorMessage` is set, render a one-line muted text below

### `apps/web/components/automations/run-list.tsx`

- [ ] Client component (needs a "Ververs" button with pending state)
- [ ] Props: `automationId: string`, `initialRuns: Run[]`, `initialSyncedAt: string`
- [ ] Renders header "Geschiedenis" + "Bijgewerkt om HH:MM" + `[Ververs]` button
- [ ] Renders empty state if `runs.length === 0` and `automation.status === "active"`: "Deze automatisering heeft nog niet gedraaid. We laten het zien zodra dat gebeurt."
- [ ] Renders empty state if `automation.status === "inactive"`: "Activeer de automatisering om hem te laten draaien."
- [ ] Renders list of `<RunRow>` (limit 10 visible; if 11-20 returned, "Bekijk alle" link disabled — out of scope to build the all-runs page)
- [ ] "Ververs" handler: `fetch(/api/automations/${id}/runs)` → update local state with new `runs` + `syncedAt` → spinner during fetch → error toast on failure (`t.runs.refreshFailed`)

### Detail page extension

- [ ] `apps/web/app/(app)/automatisering/[id]/page.tsx` (extends TASK-023):
  - After loading automation, also call `syncRunsForAutomation(automation)` then `listRunsByAutomation(automation.id)` (use both — sync is fire-and-best-effort, list is the read)
  - Renders `<RunList>` below the config summary section
  - Initial `syncedAt` is `new Date().toISOString()` set at server render time

### i18n

- [ ] Extend `apps/web/lib/i18n.ts`:
  - `t.runs.title` = "Geschiedenis"
  - `t.runs.updatedAt` = "Bijgewerkt om" (followed by HH:MM)
  - `t.runs.refresh` = "Ververs"
  - `t.runs.refreshFailed` = "Kon de geschiedenis niet ophalen."
  - `t.runs.itemsProcessedSingular` = "%s e-mail verwerkt"
  - `t.runs.itemsProcessedPlural` = "%s e-mails verwerkt"
  - `t.runs.emptyActive` = "Deze automatisering heeft nog niet gedraaid. We laten het zien zodra dat gebeurt."
  - `t.runs.emptyInactive` = "Activeer de automatisering om hem te laten draaien."
- [ ] Reuse existing `t.runs.statusSuccess` / `statusFailed` / `statusRunning` / `statusCancelled` (already present per i18n.ts inspection)
- [ ] NO English in JSX

### Tests

- [ ] `apps/web/tests/lib/automations/runs-sync.test.ts` (10+ tests):
  - `syncRunsForAutomation` with `n8nWorkflowId === null` → returns `{ synced: 0 }`, no n8n call
  - Maps an `Execution` with `finished: true, stoppedAt: <date>` to `status: success`
  - Maps `finished: true, data.resultData.error` to `status: failed`
  - Maps `finished: false` to `status: running`
  - Computes `durationMs` from `startedAt` and `stoppedAt`
  - Extracts `itemsProcessed` heuristically when first node output is an array
  - `itemsProcessed` is null when shape doesn't match
  - n8n throws → returns `{ synced: 0 }`, logs warn, no throw
  - Calls `upsertRunFromExecution` once per execution
  - Updates `automations.last_run_at` when ≥1 row synced
- [ ] `apps/web/tests/api/automations/runs.test.ts` (6+ tests):
  - 401 when unauthenticated
  - 404 when automation belongs to another user
  - 200 with empty list when no runs
  - 200 with runs list when present
  - `syncedAt` is a valid ISO-8601 timestamp
  - n8n is down → still 200 with stale local data
- [ ] `apps/web/tests/components/run-list.test.tsx` (5+ tests):
  - Renders empty state for inactive + no runs
  - Renders runs list when provided
  - "Ververs" click → fetch called → state updates
  - "Ververs" failure → error toast, list unchanged
  - Verifies Dutch singular vs plural items-processed
- [ ] No `formatRelativeDutch` unit test required (covered indirectly by run-row tests if you want)

### General

- [ ] All CI checks pass: typecheck, lint (type-aware), test, build
- [ ] No `any` (use `Execution` from n8n types directly)
- [ ] No new npm dependencies (`lucide-react` already in deps via shadcn)
- [ ] Drizzle migration generated if the `(automation_id, n8n_execution_id)` unique constraint doesn't exist — run `pnpm db:generate` and commit the SQL

## Implementation notes

- **Idempotent sync**: `upsert` on `(automationId, n8nExecutionId)` is the load-bearing safety net. If the same execution gets synced twice (which it will, on every page load), no duplicate rows. Make sure the unique constraint exists.
- **`itemsProcessed` heuristic**: looking at the first-node output array length is a reasonable proxy for "how many things this run handled" — but it's wrong for templates where the first node is a trigger that emits one item. We accept this for email-triage (Gmail trigger fans out per email). Per-template extractor functions can land later if needed.
- **`errorMessage` left null in this task**: TASK-025 (error translation layer) is the right place to populate it. For now, raw error stays in `errorDetails` and the UI shows a fallback "Mislukt — bekijk de details" if errorMessage is null but status is failed.
- **Last-run badge on dashboard**: not in this task — dashboard cards stay minimal (status badge only). If founder asks during demo, point at this as a follow-up.
- **No pagination**: 20-row cap from n8n, 10 visible in UI, no "show all" page. Sufficient for PoC.

## Out of scope

- Webhook-driven push from n8n (post-PoC)
- Background poller via BullMQ (post-PoC — would be the second-step approach if on-demand feels too slow)
- "All runs" page with pagination
- Per-run detail page (the modal-with-stack-trace view) — debugging via n8n directly is fine for PoC
- Last-run badge on dashboard cards (TASK-022)
- Translating `errorMessage` to Dutch — that's TASK-025

## Definition of done

- [ ] All AC met
- [ ] Manual smoke test:
  1. Create + activate an automation (TASK-022 + TASK-023 flow)
  2. Wait for ≥1 execution in n8n (manual trigger via n8n UI, or wait for natural run)
  3. Reload detail page → run appears in history
  4. Click "Ververs" → spinner → list updates if new runs since
  5. With n8n stopped → detail page still loads, history shows last-known data
- [ ] Branch + commits referencing TASK-024
- [ ] Task file frontmatter `status: review`

## Completion notes — 2026-05-18

Merged as a non-FF merge commit on top of TASK-027. 8 logical commits, 41 new tests (24 sync + 8 API + 9 component), 13 files changed (10 new + 3 modified). Total suite: 347 pass / 21 skip / 0 fail.

### Review (`backlog/done/REVIEW_LOG.md`)
- **Verdict**: APPROVE WITH NOTES — **no required actions before merge**. First clean review with zero fix needed.
- **Recommendations (deferred)**:
  1. `_journal.json` gap for migrations 0003 + 0004 — pre-existing project debt, not introduced by TASK-024. File as tier-1 cleanup if it bites later.
  2. `RunList` props doc-nit (`automationStatus` not in spec's 3-prop list) — spec was incomplete; doc-only.

### Worker judgment calls (7 — all SOUND per reviewer)
1. Multi-column conflict target on `[runs.automationId, runs.n8nExecutionId]` matches index name in SQL.
2. `errorMessage: null` per spec (TASK-025 owns translation).
3. `itemsProcessed` deep-path access guarded + `try/catch`; returns null on shape mismatch.
4. `instanceof Date` guard in `formatRelativeDutch` defends against JSON-roundtrip ISO strings.
5. Hand-authored migration SQL (no DATABASE_URL in agent env) — structurally correct; index name matches schema annotation.
6. Test count overage (24/8/9 vs 10+/6+/5+) — extras useful for TASK-025 paths.
7. `t.runs.failedFallback = "Mislukt — bekijk de details"` verbatim per spec.

### Worktree isolation HELD
**First parallel dispatch after TASK-027 hardening landed.** Reviewer confirmed:
- Main HEAD unchanged during dispatch (`16155ac` throughout agent's session)
- Zero leak files in main
- All 8 commits cleanly on `worktree-agent-a282a6da8a8221977` only

TASK-027 prompt-level discipline is working. No follow-up `TASK-028-worktree-commit-guard` needed yet.

### Unblocks
- **TASK-025** (error translation) — ready to dispatch; can populate `runs.errorMessage` with Dutch text.
- **Demo loop now code-complete** in terms of UX: signup → /welkom → intent → form → submit → detail → activate → see runs.
- **Next big gap is NOT more code** — it's a production deployment + end-to-end smoke test with real Gmail + real n8n + real Bedrock.

### Wall-clock
- Worker: ~8 min for 41 tests + 13 files
- Team-lead merge + closure: ~3 min
- Total: ~11 min vs 5h estimate
