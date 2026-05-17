---
id: TASK-015
title: Template runner abstraction
tier: 2
agent: automation-engineer
status: review
estimated_hours: 3
created: 2026-05-17
dependencies: [TASK-011, TASK-013]
files:
  - apps/web/lib/templates/types.ts
  - apps/web/lib/templates/registry.ts
  - apps/web/lib/templates/runner.ts
  - apps/web/tests/lib/templates/runner.test.ts
roadmap_week: 3
priority: high
---

# Task: Template runner abstraction

## Goal

Shared abstraction that takes a `(template, user-config)` pair and: validates config against the template's Zod schema, generates the n8n workflow JSON, creates the workflow in n8n via the REST client (TASK-013), persists the `automations` row (TASK-011), and returns activation status. All 5 PoC templates plug into this — they only need to provide their config schema and a `generateWorkflow(config) => n8nWorkflow` function.

## Acceptance criteria

- [ ] `apps/web/lib/templates/types.ts` defines:
  - `TemplateDefinition<TConfig>` with `id: string, name: string, configSchema: z.ZodType<TConfig>, generateWorkflow: (config: TConfig) => N8nWorkflow`
  - `N8nWorkflow` minimal Zod schema: `z.object({ name: z.string(), nodes: z.array(z.unknown()), connections: z.unknown() })`
- [ ] `apps/web/lib/templates/registry.ts` exports `templates: Record<string, TemplateDefinition<unknown>>` — initially empty; TASK-018 will register email-triage.
- [ ] `apps/web/lib/templates/runner.ts` exports `createAutomation` taking `{ userId, templateId, config, n8nBaseUrl, n8nApiKey, name }` and returning `Promise<{ automationId, n8nWorkflowId, status }>`.
- [ ] `createAutomation` steps, in order:
  1. Look up template in registry (throws `TemplateNotFoundError` if missing)
  2. Parse `config` with `template.configSchema` (Zod throws on invalid)
  3. `template.generateWorkflow(parsedConfig)` → `N8nWorkflow`
  4. POST to n8n via `createN8nClient({ baseUrl, apiKey }).createWorkflow(...)`
  5. Activate via `client.activateWorkflow(workflowId)`
  6. Insert `automations` row with `{ user_id, name, template_id, config: <stringified>, n8n_workflow_id, status: "active" }`
  7. Return result
- [ ] **Rollback**: if step 5 or 6 fails AFTER step 4 succeeded, best-effort `client.deleteWorkflow(workflowId)`. Re-throw original error.
- [ ] Typed errors: `TemplateNotFoundError`, `TemplateConfigInvalidError` (wraps Zod issue) — both in `apps/web/lib/templates/errors.ts`
- [ ] Unit tests with mocked n8n client + mocked db:
  - Happy path: template registered, config valid → row inserted, workflow active
  - Config Zod rejection: throws `TemplateConfigInvalidError` before n8n call
  - n8n activate fails after create: delete-workflow rollback called, original error re-thrown
  - Template not in registry: throws `TemplateNotFoundError`
- [ ] All CI checks pass (lint, typecheck, test, build) — type-aware lint must catch any unhandled promise

## Implementation notes

- This is the central abstraction. Template-specific logic lives in each template's `generateWorkflow`, NOT here.
- Use typed `N8nError` subclasses from TASK-013 when re-throwing.
- For PoC: rollback is "delete workflow on error after create succeeded". Not perfectly transactional but acceptable; document it.
- Log every step at info level: `template_id`, `user_id` (which is non-PII), step name, success/failure. Use `logger` (TASK-006). Never log full config (may contain user data).

## Out of scope

- Per-tenant n8n endpoint resolution (TASK-016 — separate, not yet specced). For now caller passes `n8nBaseUrl + n8nApiKey` explicitly.
- Updating an existing automation (separate task — week 4+)
- Deactivate/pause from the runner (caller uses n8n client directly for now)

## Definition of done

- [ ] All AC met
- [ ] Branch + commits referencing TASK-015
- [ ] Task file frontmatter `status: review`
