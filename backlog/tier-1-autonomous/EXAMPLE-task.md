---
id: EXAMPLE-T1
title: Add JSDoc comments to all public functions in apps/web/lib/utils.ts
tier: 1
agent: app-engineer
status: example  # not 'ready' — this is an example
estimated_hours: 1
created: 2026-05-17
dependencies: []
files:
  - apps/web/lib/utils.ts
roadmap_week: n/a
---

# Task: Add JSDoc to utility functions

> ⚠️ EXAMPLE TASK — do not pick up. This shows the format for Tier 1 tasks.

## Goal

Every exported function in `apps/web/lib/utils.ts` should have a JSDoc comment with description, parameters, and return value.

## Why this is Tier 1

- **Objective success criteria**: each exported function has a JSDoc block
- **Automated verification**: a custom ESLint rule (or manual review) can verify
- **No design decisions**: just document what's there, don't change behavior
- **Reversible**: if comments are bad, easy to fix

## Acceptance criteria

- [ ] Every `export function` in `apps/web/lib/utils.ts` has a JSDoc block
- [ ] Every `export const` that's a function has a JSDoc block
- [ ] JSDoc includes: description (1-2 sentences), @param for each parameter, @returns for return value
- [ ] Examples added for non-trivial functions
- [ ] No behavior changes (function bodies untouched)
- [ ] TypeScript still compiles (`npm run typecheck`)
- [ ] Lint passes (`npm run lint`)

## Out of scope

- Don't refactor functions
- Don't add new functions
- Don't change types
- Don't add to other files

## Definition of done

- [ ] All exports documented
- [ ] TypeScript + lint pass
- [ ] Committed on branch `docs/jsdoc-utils`
- [ ] PR opened
