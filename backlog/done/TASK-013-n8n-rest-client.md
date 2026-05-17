---
id: TASK-013
title: Build n8n REST API client with tenant-configurable endpoint
tier: 2
agent: automation-engineer
status: done
estimated_hours: 4
actual_hours: 0.25  # ~12 min agent (after first stall + restart) + ~2 min review
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-010, TASK-007]
files:
  - apps/web/lib/n8n/client.ts
  - apps/web/lib/n8n/types.ts
  - apps/web/lib/n8n/errors.ts
  - apps/web/tests/lib/n8n/client.test.ts
roadmap_week: 2
priority: high
---

# Task: n8n REST API client

## Goal

Typed, Zod-validated REST client wrapper around n8n's API. **Per-tenant configurable** from day one — every call passes `{ baseUrl, apiKey }` explicitly, no global singleton. Foundation for TASK-015 (template runner) and all template-execution work.

## Acceptance criteria

- [x] `createN8nClient({ baseUrl, apiKey, fetch?, timeoutMs?, retries? })` factory pattern, no global singleton
- [x] 9 methods: createWorkflow, activateWorkflow, deactivateWorkflow, deleteWorkflow, getWorkflow, getExecution, listExecutions, createCredential, deleteCredential
- [x] Inputs + outputs Zod-validated via `types.ts`
- [x] `X-N8N-API-KEY` header for auth
- [x] 5 typed error classes in `errors.ts`: `N8nAuthError` (401/403), `N8nNotFoundError` (404), `N8nValidationError` (400), `N8nServerError` (5xx), `N8nNetworkError` (network/timeout)
- [x] Retries: default 2, exponential backoff 200ms/600ms, only on 5xx + network errors (NOT on 4xx)
- [x] Timeout: default 30s via AbortController
- [x] 41 tests across `apps/web/tests/lib/n8n/client.test.ts`: all 9 methods + each error class + retry behavior (succeeds on 2nd attempt, exhausts retries, no retry on 4xx) + timeout error mapping + Zod rejection
- [x] No `any`, no `@ts-ignore`, no `console.log` in n8n module
- [x] Native fetch only, no new package.json deps
- [x] All CI checks pass (typecheck, lint with type-aware rules, test, build)

## Completion notes — 2026-05-17

- Merged via FF after fresh restart. First worker dispatched in parallel with TASK-011 stalled at ~10 min (stream watchdog timeout — infrastructure, not agent). After TASK-013 worktree cleanup + fresh dispatch with a tighter ~600-word prompt (vs original ~3000 words), the restart succeeded in ~6 min. The TASK-007 dep was added to the spec earlier this session so type-aware async lint would catch any unhandled promises in the fetch / retry code.
- Review verdict: **APPROVE**. All 12 AC items met, 3 judgment calls (n8n API v1's `{ data: [...] }` wrapper for paginated executions, `override readonly cause` for `N8nNetworkError` under `noImplicitOverride`, AbortError-based timeout testing without fake timers) all assessed SOUND.
- Test quality: review-agent independently spot-checked retry/timeout/4xx-no-retry tests — assertion-rich (call counts, error-class identity, message content), not trivially passing.
- **Non-blocking suggestion** (review-agent): `executeRequest` + `executeVoidRequest` share ~120 lines of retry/timeout logic. Future refactor could unify. Acceptable for PoC; capture as a `simplify` candidate when next refactor pass happens.

**Lesson reinforced** (captured in `.claude/agents/team-lead.md` Patterns):

Short dispatch prompts (~600 words) significantly reduce stream-watchdog stall risk compared to long prompts (~3000+ words). Both TASK-011 + TASK-013 stalled with long prompts in parallel; TASK-007 (short prompt) + TASK-005 (medium) succeeded; TASK-011 finisher (short) + TASK-013 restart (short) both succeeded. Standard for autopilot dispatches going forward: spec lives in the task file, dispatch prompt is a tight summary + hard constraints + final-report format.

Wall-clock total: ~12 min agent (across stall + restart) + ~2 min review.
