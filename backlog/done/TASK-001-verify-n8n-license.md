---
id: TASK-001
title: Verify n8n licensing for our embedded use
tier: 3
agent: founder
status: cancelled
estimated_hours: 2
created: 2026-05-17
completed: 2026-05-17
dependencies: []
files: []
roadmap_week: 1
priority: critical
---

# Task: Verify n8n licensing — CANCELLED 2026-05-17

## Outcome

**Cancelled — no email sent.** Resolved by an architectural decision instead.

## Decision

Long-term hosting model: **customers self-host their own n8n instance.** Repeat is a tool/control layer that talks to n8n; we do not resell n8n hosting.

Under this model, our use falls unambiguously inside the n8n Sustainable Use License:

- Each customer running their own n8n = "self-host for your own business" ✅ (the most clearly-permitted use case in the SUL).
- Repeat as a separate product that connects to n8n = "use n8n to build products" ✅.
- We do not white-label n8n, do not expose n8n's UI, do not sell n8n hosting.

The previous grey area was specifically about **multi-tenant SaaS where we host n8n for paying customers**. By moving that responsibility to the customer, the grey area disappears.

## Caveats and remaining work

This decision creates a new tension with the existing product spec — the "55-year-old bakery owner" ICP cannot reasonably self-host n8n. That tension is tracked in **TASK-003** (reconcile hosting model with ICP and PoC demo strategy), targeted for end of week 3.

If during PoC we run a **shared demo n8n** for friendly demos (under TASK-003 option (a) or (c)), that's at-cost and pre-revenue — n8n would have no commercial reason to push back, but we should still:
- Avoid white-labeling or rebranding n8n internally
- Avoid exposing n8n's UI to demo users
- Keep the shared demo n8n explicitly time-limited / opt-in for friendlies

If commercial intent later shifts back toward "Repeat hosts n8n at scale for paying customers," this task should be revived and the licensing email actually sent.

## What we did NOT do

- Did not email licensing@n8n.io
- Did not read the full SUL text or FAQ in depth
- Did not get written confirmation from n8n

## Trail

- Original draft email lives in `docs/research/n8n-licensing.md` (lines 97–128), retained for reference in case we revive this task
- Discussion captured in conversation 2026-05-17

## Updates to other docs (done)

- `CLAUDE.md` — n8n licensing removed from pre-launch items
- `docs/02-architecture.md` Decision 1 — replaced "Critical pre-launch check" with the hosting-model decision
- `docs/02-architecture.md` Open questions — replaced n8n licensing with reference to TASK-003
- `backlog/tier-2-semi-autonomous/TASK-010` — added implementation note that n8n connection must be tenant-configurable
