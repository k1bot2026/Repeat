---
id: TASK-005
title: Set up ESLint 9 flat config + Prettier for the monorepo
tier: 1
agent: app-engineer
status: review
estimated_hours: 1
created: 2026-05-17
dependencies: [TASK-010]
files:
  - eslint.config.js
  - .prettierrc
  - .prettierignore
roadmap_week: 1
---

# Task: ESLint 9 flat config + Prettier

## Goal

Standard linting and formatting set up so all subsequent code follows consistent style.

## Acceptance criteria

- [ ] `eslint.config.js` (flat config, not `.eslintrc.*`) in repo root
- [ ] ESLint 9 with `@typescript-eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-next`
- [ ] Rules: no `any`, no `@ts-ignore`, no unused vars (with `_` prefix exception)
- [ ] `.prettierrc` with: semi, double quotes, trailing comma, 100 char width, 2-space tab
  (changed from "single quotes" 2026-05-17 to match TASK-010 scaffold output and avoid a churn-only reformat)
- [ ] `.prettierignore` excludes node_modules, .next, build outputs, lock files
- [ ] `pnpm lint` runs ESLint across `apps/` and `packages/`
- [ ] `pnpm format` runs Prettier
- [ ] `pnpm format:check` for CI
- [ ] Add scripts to root `package.json`
- [ ] `pnpm lint` passes on the scaffolded code

## Why this is Tier 1

- Pure config work, no design decisions
- Verifiable: `pnpm lint` returns 0
- No new features added
- Failure is obvious (lint errors)

## Definition of done

- [ ] All config files created
- [ ] `pnpm lint` clean
- [ ] `pnpm format:check` clean
- [ ] Branch + PR
