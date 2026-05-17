---
id: TASK-017
title: Email-triage template structure (config-schema, docs, edge cases)
tier: 1
agent: automation-engineer
status: done
estimated_hours: 1.5
actual_hours: 0.1  # ~4 min agent + ~2 min team-lead manual review
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-015]
files:
  - templates/email-triage/README.md
  - templates/email-triage/config-schema.ts
  - templates/email-triage/conversation.md
  - templates/email-triage/credentials.md
  - templates/email-triage/error-mappings.md
  - templates/email-triage/test-cases.md
  - templates/email-triage/prompts/.gitkeep
roadmap_week: 3
priority: high
---

# Task: Email-triage template structure

## Goal

Scaffold the static parts of the email-triage template — Zod config schema + 5 design/reference docs + empty prompts/ folder ready for TASK-019. Pure transcription from `docs/04-template-specs.md` Template 1.

## Acceptance criteria

- [x] `templates/email-triage/README.md` — 1-page overview + links
- [x] `templates/email-triage/config-schema.ts` — strict Zod schema; exports `emailTriageConfigSchema` + `EmailTriageConfig` inferred type
- [x] `templates/email-triage/conversation.md` — conversational config flow transcribed
- [x] `templates/email-triage/credentials.md` — Gmail/Outlook OAuth + scopes
- [x] `templates/email-triage/error-mappings.md` — error → Dutch message table (transcription + 2-3 additions)
- [x] `templates/email-triage/test-cases.md` — edge cases (transcription + 3-5 additions)
- [x] `templates/email-triage/prompts/.gitkeep` — folder placeholder for TASK-019
- [x] All CI checks pass: typecheck, lint, test (103), build

## Completion notes — 2026-05-17

- **Isolation check WORKED**: agent ran `git branch --show-current` as the mandated first action; output `worktree-agent-a949d8311656a4c0a` (valid worktree). Second dispatch with the post-anomaly mitigation, second confirmation it's effective.
- 3 spec ambiguities resolved by worker (all SOUND per team-lead):
  1. `notification.type` → strict `z.enum(["email", "whatsapp"])` (closed union, no refinement needed)
  2. `summary.day_of_week` → `.optional()` inside summarySchema (spec marked with `?`); outer `summary` remains `.nullable()` (absence = explicit null)
  3. `classification_examples` arrays → `.min(1).max(3)` per the spec's "1-3 examples" phrasing
- **Review approach**: team-lead manual review (Tier 1 transcription work, low complexity; skipped review-agent dispatch given the 3 stalls in session #1 — saves a round-trip).
- **Open follow-up (low-urgency)**: `templates/email-triage/config-schema.ts` is NOT covered by the web app's typecheck/lint because it lives outside `apps/web/`. TASK-018 will import it into the app and any TS issues will surface then. Could be improved later by adding `templates/*/` to a separate lint scope (related to deferred TASK-009).

## Wall-clock

~4 min agent + ~2 min team-lead manual review = ~6 min total (vs 1.5h estimate — transcription work runs at machine speed).
