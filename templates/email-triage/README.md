# Template: Email-triage

**Build week**: 3-4
**Tagline (UI)**: "Houd je inbox overzichtelijk — automatisch."
**Spec**: `docs/04-template-specs.md` § Template 1: Email-triage
**Status**: Scaffolded (TASK-017) — n8n JSON generator in TASK-018, AI prompt in TASK-019

## What it does

Watches an inbox. Classifies each new email by importance. Applies labels and optionally archives noise. Optionally sends a summary of urgent items.

Steps:

1. Trigger — new email in inbox (Gmail or Outlook, configurable)
2. AI classification — categorize as urgent / important / routine / noise / spam
3. Apply label/folder — based on classification
4. Optional action — archive noise and spam
5. Optional action — if urgent, send notification (email or WhatsApp via Twilio)
6. Daily/weekly summary (optional) — aggregate of urgent and important items

## User benefit

Hans receives 60 emails/day. Most are noise (newsletters, CC's, bounces). He wants to see only the important ones quickly, and not miss urgent matters.

## When to use this template

- User describes wanting their inbox sorted, filtered, or triaged
- User mentions not wanting to miss urgent emails
- User wants labels applied automatically
- User wants a daily or weekly digest of important mail
- Matched by intent: entity=emails, action=classify

## Files in this directory

| File | Purpose |
|---|---|
| `config-schema.ts` | Zod schema and inferred `EmailTriageConfig` type |
| `conversation.md` | Dialogue script for conversational setup (Dutch) |
| `credentials.md` | Required OAuth scopes for Gmail / Outlook, Twilio optional |
| `error-mappings.md` | n8n error codes mapped to Dutch user messages |
| `test-cases.md` | Edge cases for QA and prompt testing |
| `prompts/` | AI classification prompt (filled by TASK-019) |
| `template.json` | n8n workflow with `{{placeholders}}` (filled by TASK-018) |

## Build order

1. Manually create workflow in n8n UI — get it working with hardcoded values
2. Export workflow JSON, parameterize with `{{placeholders}}`
3. Register template in `apps/web/lib/templates/registry.ts` (TASK-018)
4. Test end-to-end via the app (not n8n UI)

## Out of scope for PoC

- Multi-inbox support (one mailbox per automatisering)
- Custom classification categories beyond urgent / important / routine / noise / spam
- WhatsApp delivery without Twilio account (graceful degradation to email)
