---
id: TASK-007
title: Enable type-aware ESLint rules
tier: 1
agent: app-engineer
status: in-progress
estimated_hours: 0.5
created: 2026-05-17
dependencies: [TASK-005]
files:
  - apps/web/eslint.config.mjs
roadmap_week: 2
---

# Task: Enable type-aware ESLint rules

## Goal

Turn on `@typescript-eslint` type-aware rules in `apps/web/eslint.config.mjs` so async code is checked for floating promises, misused promises, etc. TASK-005 review flagged these as off; they're needed before async-heavy code (TASK-013 n8n client, TASK-014 Gmail OAuth) lands.

## Acceptance criteria

- [ ] `parserOptions` in `apps/web/eslint.config.mjs` enables type-aware parsing. Use `projectService: true` if `@typescript-eslint` v8+ is installed (faster); otherwise `project: true` with `tsconfigRootDir: import.meta.dirname`.
- [ ] Rules added at error level:
  - `@typescript-eslint/no-floating-promises`
  - `@typescript-eslint/no-misused-promises`
  - `@typescript-eslint/await-thenable`
  - `@typescript-eslint/require-await`
- [ ] `pnpm lint` still exits 0 on current code (TASK-010 + TASK-005 baseline)
- [ ] `pnpm lint` cold-run timed; if > 30s on this machine, note in final report but do NOT disable rules
- [ ] **Violation test** (do it, paste output in final report): temporarily add this to `apps/web/lib/utils.ts`:
  ```ts
  async function _floatingTest() { fetch("http://example.com"); }
  ```
  Run `pnpm lint`, confirm it fails with `@typescript-eslint/no-floating-promises`. Revert. Do NOT commit the violation.

## Why this is Tier 1

- Single config file edit + verification
- Verifiable via lint exit code + explicit violation test
- No design decisions
- Reviewer can re-run the same violation test

## Implementation notes

- `@typescript-eslint` v8+ supports `projectService: true` which is meaningfully faster than `project: true`. Check installed version from `apps/web/package.json` and pick the faster option that's available.
- Parser auto-discovers `apps/web/tsconfig.json`. If you hit "couldn't find tsconfig" errors, set `tsconfigRootDir: import.meta.dirname` in the parser options.
- If lint slows past 30s, document with timing in the final report but do NOT disable rules — the founder decides whether to live with it or revisit.
- Do NOT modify any source files; this task only touches `apps/web/eslint.config.mjs` (and possibly the version of `@typescript-eslint/parser` in package.json if it needs a bump — note that if so).

## Out of scope

- Hardening rules in `packages/*` (TASK-005's packages/ lint coverage follow-up — separate when packages/ has code)
- Auto-fix CLI scripts (`lint:fix`) — separate, not needed for PoC
- ESLint config sharing between apps (post-PoC, when we have multiple apps)

## Definition of done

- [ ] All AC met, including the violation test
- [ ] Branch + commits referencing TASK-007
- [ ] Task file frontmatter `status: review`
