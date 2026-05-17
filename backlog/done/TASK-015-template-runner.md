---
id: TASK-015
title: Template runner abstraction
tier: 2
agent: automation-engineer
status: done
estimated_hours: 3
actual_hours: 0.25  # ~5 min agent + ~1.5 min review + ~2 min team-lead fix-and-merge
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-011, TASK-013]
files:
  - apps/web/lib/templates/types.ts
  - apps/web/lib/templates/errors.ts
  - apps/web/lib/templates/registry.ts
  - apps/web/lib/templates/runner.ts
  - apps/web/tests/lib/templates/runner.test.ts
roadmap_week: 3
priority: high
---

# Task: Template runner abstraction

## Goal

Shared abstraction that takes a `(template, user-config)` pair → validates config → generates n8n workflow JSON → creates+activates in n8n (TASK-013) → persists `automations` row (TASK-011) → returns activation result. All 5 PoC templates plug in by providing just `configSchema` + `generateWorkflow(config)`.

## Acceptance criteria

- [x] `apps/web/lib/templates/types.ts` defines `TemplateDefinition<TConfig>` + minimal `N8nWorkflowSchema`
- [x] `apps/web/lib/templates/registry.ts` exports `templates: Record<string, AnyTemplateDefinition>` (initially empty)
- [x] `apps/web/lib/templates/errors.ts` exports `TemplateNotFoundError` + `TemplateConfigInvalidError`, both with `Object.setPrototypeOf` for cross-module `instanceof`
- [x] `apps/web/lib/templates/runner.ts` exports `createAutomation` with the 7-step flow, including best-effort rollback (`deleteWorkflow`) when steps 5/6 fail after step 4 success
- [x] Unit tests in `apps/web/tests/lib/templates/runner.test.ts`: 9 tests (4 spec cases + 5 extras: rollback-also-fails, DB insert failure rollback, no rollback when create itself fails, `TemplateConfigInvalidError.zodError` exposure, `TemplateNotFoundError.templateId` exposure)
- [x] All CI checks pass (typecheck/lint/test/build) after team-lead's one-line fix

## Completion notes — 2026-05-17

- **Isolation check WORKED**: agent ran `git branch --show-current` as the spec-mandated first action; output was `worktree-agent-aeed6ea492e6ffbaf`. First app-engineer or automation-engineer dispatch since the TASK-006/TASK-008 isolation anomalies where the mitigation prompt actually got confirmed in the report. Pattern works.
- Initial review verdict: **REQUEST CHANGES** — TS2352/TS2493 on `runner.test.ts` line 173 (`mockValues.mock.calls[0]?.[0] as Record<string, unknown>` failed the overlap check because TS infers the hoisted `vi.fn()` mock-calls tuple as length-0). Team-lead applied the canonical fix (`as unknown as Record<...>`) and re-verified all CI exits 0. Revised verdict: **APPROVE**.
- 3 worker judgment calls all SOUND per review-agent:
  1. `TemplateDefinition<any>` at registry boundary — bounded to registry assignment; runner narrows back to `unknown` at consumption. One `eslint-disable-next-line` justified.
  2. `N8nWorkflowSchema.safeParse()` after `generateWorkflow` — defensive addition beyond spec, catches template implementation bugs before n8n call. Throws plain `Error` (correctly distinguished from `TemplateConfigInvalidError`).
  3. `vi.hoisted()` for db/n8n mocks — standard Vitest pattern, correctly applied.
- All 7 ACs met. No spec drift in worker output; team-lead's fix is mechanical and tracked in REVIEW_LOG.

## Open follow-ups (non-blocking, captured for next session)

- `registry.ts` comment block describes `<never>` semantics but the exported type is `<any>` — doc-only mismatch noted by review-agent. Trivial cleanup.
- No dedicated test for the step-3 N8nWorkflowSchema defensive parse path. Easy to add when first real template (TASK-018) tests it implicitly.
