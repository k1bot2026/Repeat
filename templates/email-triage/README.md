# Template: Email-triage

**Status**: To be built — week 3-4
**Owner agent**: automation-engineer
**Spec**: See `docs/04-template-specs.md` § Template 1

## What it does

Watches inbox. AI classifies each new email (urgent / important / routine / noise). Applies labels and optionally archives noise. Optionally sends summary of urgent items.

## Files to create

- `template.json` — n8n workflow with `{{placeholders}}`
- `config-schema.ts` — Zod schema for user config
- `conversation.md` — dialogue for setting it up
- `credentials.md` — Gmail or Outlook OAuth needed
- `error-mappings.md` — n8n errors → Dutch
- `test-cases.md` — edge cases (out-of-office, forwards, etc.)
- `prompts/classify-email.md` — AI prompt for classification

## Build order

1. Manually create workflow in n8n UI — get it working with hardcoded values
2. Export workflow JSON, parameterize with `{{placeholders}}`
3. Write `config-schema.ts` matching the placeholders
4. Write `conversation.md` for the configuration dialogue
5. Write `error-mappings.md` for the top-10 errors
6. Test end-to-end via the app (not n8n UI)
7. Write `test-cases.md` from observed edge cases

## See full spec

`docs/04-template-specs.md` → "Template 1: Email-triage"
