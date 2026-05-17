---
id: TASK-003
title: Reconcile self-host hosting model with ICP and PoC demo strategy
tier: 3
agent: founder
status: done
estimated_hours: 2
actual_hours: 0.1  # ~5 min decision
created: 2026-05-17
resolved: 2026-05-18
dependencies: []
files: []
roadmap_week: 3
priority: high
---

# Task: Reconcile hosting model with ICP

## Context

On 2026-05-17 we decided that the long-term hosting model is **customers self-host their own n8n instance** — Repeat is a tool that talks to n8n, not a hosted n8n SaaS. This cleanly resolves the n8n licensing question (TASK-001 cancelled), but creates a new tension that needs founder judgment.

## The tension

The current product docs assume **Repeat hosts n8n on Hetzner**:

- **Hans-test** (`docs/00-product-spec.md`): "55-year-old bakery owner in Sittard, no IT department" cannot reasonably install + maintain n8n on a VPS.
- **Onboarding promise**: "Target time signup → first activated automation: under 10 minutes" is incompatible with "customer hosts their own n8n."
- **Architecture diagram** (`docs/02-architecture.md`): single VPS, n8n + app + Postgres co-located.

Self-host as the long-term direction is sound, but the PoC needs a coherent story for both the friendly demos (5–10 contacts in month 3) and the post-PoC commercial pitch.

## Goal — decide and document

### 1. PoC demo strategy

For the month-3 friendly demos, pick one:

- **a) Shared demo n8n hosted by us** — friendlies try Repeat against our n8n. Simplest, fastest to demo. Less realistic (doesn't validate the self-host pitch).
- **b) Install n8n per friendly** — we help each friendly install n8n on their own VPS as part of demo setup. Realistic but slow; eats demo time.
- **c) Hybrid** — demo on shared n8n, then offer "graduate to your own n8n later" as part of the pitch.

### 2. Post-PoC ICP refinement

Self-host implies one of:

- **a) Stick with bakery owner** — ship an installer-wizard, or offer "we set it up for you" as a paid service tier.
- **b) Shift ICP up one notch** — "MKB with one tech-savvy person" (the printer with the handy nephew, the boekhouder with an IT-minded son-in-law). Less broad, but more honest about what self-host requires.
- **c) Tiered model** — Free/Starter on our shared n8n; Business tier brings their own.

### 3. PoC architecture impact (weeks 1–4)

What, if anything, needs to change in current week 1–4 work to keep options open? Minimum bar: n8n connection (URL + key) must be configurable per tenant from day one. That's already captured in TASK-010 implementation notes.

## Why this is Tier 3

Strategic decision touching ICP, pricing, deployment story, and roadmap. Affects what we build in templates, onboarding, and pitch deck. Cannot be delegated.

## Definition of done

- [ ] Demo strategy (1 above) decided and documented in `docs/06-12-week-roadmap.md` (week 11–12 demo prep section)
- [ ] ICP decision (2 above) reflected in `docs/00-product-spec.md` "Target user" section
- [ ] If ICP changes: review `docs/research/target-audience.md`
- [ ] If new tech work is implied (e.g., installer-wizard, hosted demo n8n): tasks added to backlog
- [ ] `docs/02-architecture.md` Decision 1 expanded with chosen direction
- [ ] `CLAUDE.md` "What is Repeat?" + product paragraph updated if ICP shifts

## Timing

By **end of week 3** at the latest. Earlier is better — if ICP shifts, that decision should inform template-spec work in week 5+ and pitch-deck work in week 11.

## Risk if not done

- Building UX optimized for one ICP, discovering at demo time it doesn't match — throwaway work.
- Demo day with friendlies who can't actually run the product because they have no n8n.
- Mixed messaging in landing page / pitch deck for weeks 11–12.

## Resolution — 2026-05-18

**Decision: option (c) Hybrid.**

PoC architecture: **single VPS hosting everything** — Next.js app + Postgres + Redis + n8n + Caddy. Friendlies in month-3 demo share this n8n instance. Document self-host as the post-PoC commercial pitch.

### What this means for PoC architecture
- 1 Hetzner CX32 (or larger if benchmarks demand it) running Docker Compose with all 5 services
- Caddy as reverse proxy: web (Next.js) on `/`, n8n locked down (no public n8n UI exposed to users — internal only)
- Single Postgres DB shared between app + Better Auth + n8n (separate databases inside the same instance)
- Single Redis shared between app jobs + n8n's own queue if it uses one
- Encryption keys, OAuth credentials, AWS keys all in `.env.production` on the VPS (no secret manager for PoC)

### What this means post-PoC
- Self-host installer: probably a `docker compose up` recipe + a one-time configuration script
- ICP refinement: deferred to post-PoC. PoC validates the hosted experience; commercial pitch can layer "or self-host" as a tier later.
- Docs update needed: `docs/02-architecture.md` should mark the single-VPS pattern as PoC architecture, with a roadmap note that self-host is the long-term direction.

### Unblocks
- TASK-028 (production deployment stack) can now be specced with concrete service list.
