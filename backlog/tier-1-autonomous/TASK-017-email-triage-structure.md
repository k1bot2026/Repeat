---
id: TASK-017
title: Email-triage template structure (config-schema, docs, edge cases)
tier: 1
agent: automation-engineer
status: review
estimated_hours: 1.5
created: 2026-05-17
dependencies: [TASK-015]
files:
  - templates/email-triage/README.md
  - templates/email-triage/config-schema.ts
  - templates/email-triage/conversation.md
  - templates/email-triage/credentials.md
  - templates/email-triage/error-mappings.md
  - templates/email-triage/test-cases.md
  - templates/email-triage/prompts/  # empty dir, TASK-019 fills
roadmap_week: 3
priority: high
---

# Task: Email-triage template structure

## Goal

Scaffold the static parts of the email-triage template: Zod config schema, README, conversation flow doc, credential requirements, error mappings, and test cases. The n8n JSON generator (TASK-018) and AI prompt (TASK-019) are separate tasks. This task transcribes the spec from `docs/04-template-specs.md` Template 1 into the template directory.

## Required reading

1. `docs/04-template-specs.md` — Template 1: Email-triage (lines 22–112)
2. `apps/web/lib/templates/types.ts` (from TASK-015 — imports the shared types)
3. `prompts/intent-parsing/parse-user-request.md` (frontmatter style example)

## Acceptance criteria

- [ ] `templates/email-triage/README.md` — overview (what it does, when to use, user benefit) + links to sibling files
- [ ] `templates/email-triage/config-schema.ts` — exports `emailTriageConfigSchema` (Zod) matching the `Configurable fields` block exactly. Strict (no unknown keys). Export `EmailTriageConfig = z.infer<typeof emailTriageConfigSchema>`.
- [ ] `templates/email-triage/conversation.md` — transcribe the conversational config flow verbatim (design doc, not code)
- [ ] `templates/email-triage/credentials.md` — Gmail OR Outlook OAuth, required scopes (`gmail.modify` for labels + archive; equivalent Outlook scopes), Twilio (optional, for WhatsApp summary)
- [ ] `templates/email-triage/error-mappings.md` — transcribe the error-mapping table; add 2–3 more obvious ones (auth revoked, mailbox quota, etc.)
- [ ] `templates/email-triage/test-cases.md` — transcribe the edge cases list; add 3–5 more (very long subject, mails with attachments, calendar replies, mails in non-Dutch language, system bounce-back messages)
- [ ] `templates/email-triage/prompts/` directory created (empty `.gitkeep` is fine); TASK-019 fills it
- [ ] Config schema typechecks against `TemplateDefinition<EmailTriageConfig>` from `apps/web/lib/templates/types.ts` (you'll register this template in TASK-018, not here)
- [ ] All CI checks pass

## Why this is Tier 1

- Pure transcription from existing spec — no design decisions
- Verifiable: typecheck + files exist
- No new code logic

## Implementation notes

- Use Zod `z.enum` for `'gmail' | 'outlook'` and similar union strings.
- Optional sections (notification, summary): `.nullable()`, not `.optional()` — the spec treats absence as explicit `null`.
- `classification_examples`: keep its shape exact (sub-objects with arrays of strings).
- Read the spec literally — don't paraphrase, transcribe.

## Out of scope

- n8n workflow JSON (TASK-018)
- AI classification prompt (TASK-019)
- UI components for the template (separate tasks, week 3-4)
- Registering the template in `apps/web/lib/templates/registry.ts` (TASK-018 does this once the generator exists)

## Definition of done

- [ ] All AC met
- [ ] Branch + commits referencing TASK-017
- [ ] Task file frontmatter `status: review`
