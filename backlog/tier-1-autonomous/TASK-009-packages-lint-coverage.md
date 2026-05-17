---
id: TASK-009
title: Add packages/ lint coverage to root pnpm lint
tier: 1
agent: app-engineer
status: blocked
estimated_hours: 0.5
created: 2026-05-17
dependencies: [TASK-005]
blocked_reason: "packages/shared has no TypeScript code yet — unblock when first .ts file lands there"
files:
  - apps/web/eslint.config.mjs  # or new root eslint.config.mjs
  - package.json  # update root lint + format scripts
roadmap_week: 2
priority: medium
---

# Task: packages/ lint coverage

## Context

TASK-005 review noted: current `pnpm lint` routes via `pnpm --filter web lint`, covering `apps/web` only. Code placed in `packages/shared/` (currently a README-only placeholder) is NOT linted. Harmless today; would silently miss issues once package code exists.

Status `blocked` until any TypeScript file lands in `packages/`. At that point the next agent picking up this task should unblock it.

## Goal

`pnpm lint` from repo root covers `apps/web` AND `packages/*`, with the same rule-set (no `any`, no `@ts-ignore`, type-aware rules).

## Acceptance criteria

- [ ] `pnpm lint` from repo root lints all `.ts` and `.tsx` files under `apps/*` and `packages/*`
- [ ] Same rule-set applied (no exceptions weakening rules for packages)
- [ ] Existing behaviour on `apps/web` unchanged
- [ ] Violation test: introduce `var x = 1;` into a `packages/shared/src/*.ts` file, run `pnpm lint`, confirm it fails with `no-var`. Revert.
- [ ] `pnpm format:check` covers `packages/*` too

## Why this is Tier 1

- Pure config work
- Verifiable via violation test
- No new features

## Implementation notes

Two acceptable approaches — pick one based on what's cleaner once `packages/` has structure:

1. Move flat config to repo root `eslint.config.mjs` with `files` globs `apps/web/**` and `packages/*/**`, scoping plugins per glob if needed.
2. Add `pnpm --filter "@repeat/shared" lint` to root scripts and ensure each package has its own `eslint.config.mjs` extending shared rules.

If `projectService: true` from TASK-007 is in effect, ensure each package has its own `tsconfig.json` so type-aware rules can resolve types.

## Definition of done

- [ ] AC met
- [ ] Violation test passes
- [ ] Branch + commits referencing TASK-009
- [ ] Task file frontmatter `status: review`
