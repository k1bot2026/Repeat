---
id: TASK-005
title: Set up ESLint 9 flat config + Prettier for the monorepo
tier: 1
agent: app-engineer
status: done
estimated_hours: 1
actual_hours: 0.07
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-010]
files:
  # NOTE: spec said eslint.config.js at root; agent placed at apps/web/eslint.config.mjs
  # (app-local for single-app monorepo). Accepted at review; revisit when packages/ has code.
  - apps/web/eslint.config.mjs
  - .prettierrc
  - .prettierignore
roadmap_week: 1
---

# Task: ESLint 9 flat config + Prettier

## Goal

Standard linting and formatting set up so all subsequent code follows consistent style.

## Acceptance criteria

- [x] ESLint 9 flat config at `apps/web/eslint.config.mjs` (app-local — see completion notes)
- [x] ESLint 9 with `@typescript-eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `@next/eslint-plugin-next`
- [x] Rules: no `any`, no `@ts-ignore`, no unused vars (with `_` prefix exception)
- [x] `.prettierrc` with: semi, double quotes, trailing comma, 100 char width, 2-space tab
- [x] `.prettierignore` excludes node_modules, .next, build outputs, lock files, pnpm-lock.yaml
- [x] `pnpm lint` runs ESLint (covers apps/web; packages/ left to a follow-up — see notes)
- [x] `pnpm format` runs Prettier
- [x] `pnpm format:check` for CI
- [x] Scripts added to root `package.json`
- [x] `pnpm lint` passes on the scaffolded code

## Completion notes — 2026-05-17

- Merged to main via merge commit `f4f0c1a` (worktree had local test-state from review-agent verification that prevented a clean rebase; non-FF merge used instead).
- Review verdict: **APPROVE WITH NOTES** (see `backlog/done/REVIEW_LOG.md`).
- Review independently verified lint has teeth: `any` flagged, `@ts-ignore` flagged, single-quoted strings flagged by Prettier check. All three tests `EXIT:1`.
- Bonus added by agent (kept): `@typescript-eslint/consistent-type-imports` rule — pure quality improvement.
- Type-aware rules (`project: true`) deliberately OFF for performance. **Follow-up TASK-007** queued: enable before TASK-013 (n8n client) or TASK-014 (Gmail OAuth) merge, since both involve async code where `no-floating-promises` matters most.
- Spec drift accepted: config at `apps/web/eslint.config.mjs` not root. Fine for single-app monorepo. Revisit when `packages/shared/` gets first code.
- Cosmetic: `pnpm build` prints "Next.js plugin not detected in your ESLint configuration." This is a Next.js auto-detection quirk — flat config uses `@next/eslint-plugin-next` rules directly. Rules are active; warning is misleading. Not blocking.
- Wall-clock: ~4 min agent execution + ~3 min review.
