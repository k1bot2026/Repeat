# Template: docs-to-spreadsheet

**Status**: To be built — see roadmap
**Owner agent**: automation-engineer
**Spec**: See `docs/04-template-specs.md`

## See full spec

`docs/04-template-specs.md` for what this template does, how it's configured, and edge cases.

## Files to create

- `template.json` — n8n workflow with `{{placeholders}}`
- `config-schema.ts` — Zod schema for user config
- `conversation.md` — dialogue for setting it up
- `credentials.md` — OAuth providers needed
- `error-mappings.md` — n8n errors → Dutch
- `test-cases.md` — edge cases
- `prompts/` — AI prompts specific to this template

## Build order

1. Manually validate workflow in n8n UI
2. Export + parameterize
3. Implement schema + conversation
4. Test end-to-end via the app
