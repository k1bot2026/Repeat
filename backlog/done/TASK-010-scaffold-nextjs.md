---
id: TASK-010
title: Scaffold Next.js 15 app with TypeScript, Tailwind, shadcn/ui
tier: 2
agent: app-engineer
status: done
estimated_hours: 4
actual_hours: 0.1
created: 2026-05-17
completed: 2026-05-17
dependencies: []
files:
  - package.json  # root, for pnpm workspace
  - pnpm-workspace.yaml
  - apps/web/package.json
  - apps/web/tsconfig.json
  - apps/web/next.config.ts
  # NOTE: no apps/web/tailwind.config.ts — Tailwind v4 uses CSS-based config
  # via @import "tailwindcss" + @theme block in apps/web/app/globals.css.
  - apps/web/app/globals.css  # contains the @theme block (Tailwind v4 config)
  - apps/web/app/layout.tsx
  - apps/web/app/page.tsx
  - apps/web/components/ui/  # shadcn primitives
  - apps/web/lib/utils.ts
  - apps/web/lib/i18n.ts
  - apps/web/lib/env.ts
roadmap_week: 1
---

## Completion notes — 2026-05-17

- Merged to `main` as fast-forward of branch `worktree-agent-ac5f1c610275c83da` (HEAD `627a4a8`).
- Review verdict: **APPROVE WITH NOTES** — see `backlog/done/REVIEW_LOG.md`.
- Follow-up applied before merge: `apps/web/lib/env.ts` had a `CI=true` validation bypass that review-agent flagged as too broad. Removed via commit `627a4a8` ("fix(web): remove CI=true env.ts validation bypass").
- Spec drift acknowledged: `tailwind.config.ts` was listed in `files:` but Tailwind v4 uses CSS-based config — `apps/web/app/globals.css` contains the `@theme` block. Files list above corrected accordingly.
- ESLint config is intentionally a no-op (TASK-005 will replace it). **TASK-005 must land before any feature branch opens** — otherwise lint catches nothing.
- Wall-clock duration was ~6.5 min (vs 4h estimate) because the agent worked at machine speed; estimate was budgeted at human-comparable pace.

# Task: Scaffold Next.js 15 app

## Goal

Create a working Next.js 15 (App Router) application with our standard tech stack ready to build features.

## Acceptance criteria

- [ ] `apps/web/package.json` with correct dependencies (Next 15, React 19, TypeScript 5.7+)
- [ ] `tsconfig.json` with strict mode + `noUncheckedIndexedAccess`
- [ ] `next.config.ts` with sensible defaults
- [ ] Tailwind CSS 4 configured
- [ ] shadcn/ui initialized, Button + Input components added
- [ ] `lib/utils.ts` with `cn()` helper
- [ ] `lib/i18n.ts` with Dutch UI strings structure (per `docs/03-tech-stack.md`)
- [ ] `lib/env.ts` with Zod validation of env vars (read `.env.example` for fields)
- [ ] Root layout in Dutch (`<html lang="nl">`)
- [ ] Placeholder homepage at `app/page.tsx` showing "Repeat" with tagline
- [ ] `npm run dev` works and shows page on localhost:3000
- [ ] `npm run typecheck`, `npm run lint`, `npm run build` all pass

## Implementation notes

- Use `pnpm` as package manager (workspaces ready for monorepo growth)
- **Initialize the pnpm monorepo at repo root**: create root `package.json` + `pnpm-workspace.yaml` pointing to `apps/*` and `packages/*`. The monorepo is not yet initialized — `apps/web/`, `apps/workers/`, `apps/n8n-config/` are empty placeholders today.
- Follow conventions in `.claude/agents/app-engineer.md`
- Inter font via `next/font/google`
- Initialize shadcn/ui with neutral base color (accent color decision is separate Tier 3 task)
- **n8n env vars in `lib/env.ts`**: include `N8N_API_URL` and `N8N_API_KEY` in the Zod schema (see `.env.example` for naming), but do NOT add any n8n client code in this task. Rationale: hosting model is moving toward customer-configurable n8n endpoints (see `docs/02-architecture.md` Decision 1) — for scaffold, env-level validation is enough.
- Match script names to what `.github/workflows/ci.yml` already invokes (read that file first to avoid CI mismatch)
- Do NOT add: auth (separate task), database (separate task), AI SDK (separate task) — keep this scaffold minimal

## Out of scope

- Authentication (TASK-011)
- Database setup (TASK-012)
- AI SDK setup (TASK-013)
- Real homepage content (TASK-020, after ux-designer copy)

## Definition of done

- [ ] All AC met
- [ ] Branch `feat/TASK-010-nextjs-scaffold`
- [ ] PR opened
- [ ] CI green
- [ ] review-agent approval
