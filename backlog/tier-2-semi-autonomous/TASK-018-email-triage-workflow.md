---
id: TASK-018
title: Email-triage n8n workflow JSON template + generator
tier: 2
agent: automation-engineer
status: review
estimated_hours: 3
created: 2026-05-17
dependencies: [TASK-015, TASK-017]
files:
  - templates/email-triage/template.json
  - templates/email-triage/generate.ts
  - apps/web/lib/templates/registry.ts  # update: add email-triage entry
  - apps/web/tests/templates/email-triage.test.ts
roadmap_week: 3
priority: high
---

# Task: Email-triage n8n workflow JSON + generator

## Goal

Produce a working n8n workflow JSON for email-triage, plus a `generate(config) => N8nWorkflow` function that fills placeholders with user config. End state: TASK-015's runner can create an active n8n workflow for any user's email-triage config.

## Required reading

1. `templates/email-triage/config-schema.ts` (from TASK-017 — the input type)
2. `apps/web/lib/templates/types.ts` (from TASK-015 — `TemplateDefinition` shape)
3. n8n REST API docs at https://docs.n8n.io/api/api-reference/ (workflow schema)
4. n8n built-in nodes for Gmail / Microsoft Outlook (trigger + actions) — check https://docs.n8n.io/integrations/

## Acceptance criteria

- [ ] `templates/email-triage/template.json` — n8n workflow JSON exported from a working n8n instance after manual prototyping. Includes:
  - Gmail OR Outlook trigger node (new email) — picked at generate-time based on config
  - HTTP Request node calling our app's `POST /api/ai/classify-email` endpoint (TASK-019) — passes subject/from/body/few-shot examples
  - Label-application node (Gmail labels or Outlook categories) — different label per classification result
  - Conditional archive node (only added if `config.archive_noise === true`)
  - Conditional notification branch (only added if `config.notification.enabled`)
  - Conditional cron + summary node (only added if `config.summary.enabled`)
- [ ] Placeholders use `{{PLACEHOLDER}}` syntax for fields the generator fills: `{{ACCOUNT_IDENTIFIER}}`, `{{INTERNAL_API_TOKEN}}`, `{{LABEL_URGENT_ID}}`, etc.
- [ ] `templates/email-triage/generate.ts` exports `generateEmailTriageWorkflow(config: EmailTriageConfig): N8nWorkflow`:
  - Loads `template.json` (via import, NOT runtime read — bundle it)
  - Replaces `{{PLACEHOLDER}}` tokens based on config
  - Conditionally includes nodes/branches based on `config.notification`, `config.summary`, `config.archive_noise`
  - Returns a JSON object passing the `N8nWorkflow` Zod validation from TASK-015
- [ ] `apps/web/lib/templates/registry.ts` registers the email-triage `TemplateDefinition` (id `"email-triage"`, configSchema from TASK-017, generateWorkflow from this task)
- [ ] Unit tests in `apps/web/tests/templates/email-triage.test.ts`:
  - Happy path: full config (notification + summary + archive enabled) → workflow includes all branches
  - Minimal config: no notification, no summary, no archive → workflow includes only trigger + classify + label-apply
  - Zod validation rejection on bad config (negative case via the runner)
- [ ] All CI checks pass

## Implementation notes

- To design `template.json`: spin up n8n locally (Docker compose has it ready, or use the n8n cloud free trial). Build the workflow visually, then export as JSON. Strip account-specific IDs and replace with `{{PLACEHOLDER}}`.
- Classification approach (chosen): HTTP node calls `/api/ai/classify-email` (TASK-019). Alternative (n8n Code node calling Bedrock directly) is rejected — keeps AI logic in our app, not n8n.
- Generator MUST be pure: input config in, JSON out. No DB, no fetch, no side effects. Test it accordingly.
- Don't add n8n-level error handling branches; we handle errors at the app layer.

## Out of scope

- AI classification prompt itself (TASK-019)
- Running the generated workflow end-to-end against a real n8n (integration test happens week 4, separate task)
- UI: how the user picks labels / configures the summary (separate task)

## Definition of done

- [ ] All AC met
- [ ] Branch + commits referencing TASK-018
- [ ] Task file frontmatter `status: review`
