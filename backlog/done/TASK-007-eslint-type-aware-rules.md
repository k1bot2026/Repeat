---
id: TASK-007
title: Enable type-aware ESLint rules
tier: 1
agent: app-engineer
status: done
estimated_hours: 0.5
actual_hours: 0.04
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-005]
files:
  - apps/web/eslint.config.mjs
  - apps/web/next.config.ts  # spec-drift: agent fixed pre-existing async-without-await
roadmap_week: 2
---

# Task: Enable type-aware ESLint rules

## Goal

Turn on `@typescript-eslint` type-aware rules so async code is checked for floating promises, misused promises, etc. Required before async-heavy code (TASK-013, TASK-014) lands.

## Acceptance criteria

- [x] `projectService: true` in `parserOptions` (faster than `project: true` for `@typescript-eslint` v8+)
- [x] All 4 rules at error level: `no-floating-promises`, `no-misused-promises`, `await-thenable`, `require-await`
- [x] `pnpm lint` exits 0 on current code
- [x] Cold lint timing: **1.4s** (well under 30s threshold)
- [x] Violation test confirmed: both `no-floating-promises` AND `require-await` flagged the test case; independently re-verified by review-agent.

## Completion notes — 2026-05-17

- Merged via merge commit `99aab50` (`--no-ff`, 3-way).
- Review verdict: **REQUEST CHANGES** — **OVERRIDDEN** by team-lead with documented justification. Review-agent flagged a perceived "TASK-006 spec regression" (status: review → ready) based on `git diff main..HEAD`. Analysis: the worktree's base was `93e9c7d`, before main moved to `535774b` (which set TASK-006 status: review). The branch never touched TASK-006 spec; the two-dot diff misrepresented this as a regression. Verified with `git merge --no-commit --no-ff` preview: TASK-006 spec retained `status: review` on main, confirming no actual regression. Merge finalized after preview verification.
- Substance of actual config work assessed as approve-worthy by review-agent: rules active, violation test passed independently, `next.config.ts` fix is semantically equivalent.
- Spec drift accepted: scaffold's `next.config.ts` had `async headers()` with no `await` — triggered the new `require-await` rule. Agent removed `async` and wrapped return in `Promise.resolve()`. Next.js's headers config accepts a sync function returning Promise. `pnpm build` confirmed acceptance. Drift now documented in `.claude/agents/team-lead.md` so future config-only tasks know NOT to silently fix existing violations introduced by new rules — instead report them and let the founder decide.
- Wall-clock: ~2.5 min agent + ~2 min review.
