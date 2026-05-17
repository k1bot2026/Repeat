---
argument-hint: [template-name]
description: Scaffold a new workflow template (one of the 5 pilot templates)
allowed-tools: Read, Write, Edit, Bash, Glob
---

# New Workflow Template

Scaffold structure for a new template: **$ARGUMENTS**

## Steps

### 1. Validate template name

Valid pilot template names:
- `email-triage`
- `docs-to-spreadsheet`
- `weekly-summary`
- `customer-faq`
- `meeting-prep`

If $ARGUMENTS is not one of these, ask if this is a post-PoC template (and verify with `product-architect`).

### 2. Invoke automation-engineer

Hand off to `automation-engineer`. Give context: template name + relevant section of `docs/04-template-specs.md`.

### 3. Create directory structure

```bash
mkdir -p templates/$ARGUMENTS
```

Create these files in `templates/$ARGUMENTS/`:

- `README.md` — overview, when to use, dependencies
- `template.json` — placeholder for n8n workflow JSON (skeleton)
- `config-schema.ts` — Zod schema for user config
- `conversation.md` — the dialogue for configuration
- `credentials.md` — which OAuth providers needed
- `error-mappings.md` — n8n errors → Dutch messages
- `test-cases.md` — edge cases and test scenarios
- `prompts/` — prompts used in this template

### 4. Populate from template spec

Read `docs/04-template-specs.md` section for this template. Pre-fill:
- README.md from the spec
- config-schema.ts skeleton with documented fields
- conversation.md with the dialogue flow

### 5. Create backlog tasks

Create Tier 2 tasks in `backlog/tier-2-semi-autonomous/` for:
- Build the n8n workflow JSON
- Implement the config schema fully
- Write the AI prompts
- Add error mappings
- Add tests

Each as a separate task with clear acceptance criteria.

### 6. Report

```markdown
**Template scaffolded**: $ARGUMENTS

**Location**: `templates/$ARGUMENTS/`

**Backlog tasks created**:
- [TASK-XXX] Build n8n workflow JSON
- [TASK-XXX] Implement config schema
- [TASK-XXX] Write AI prompts
- [TASK-XXX] Add error mappings
- [TASK-XXX] Add tests + edge cases

**Estimated effort**: ~20-30 hours total for full implementation

**Next steps**:
- automation-engineer can begin the first task immediately
- Specs in `docs/04-template-specs.md` for reference
```
