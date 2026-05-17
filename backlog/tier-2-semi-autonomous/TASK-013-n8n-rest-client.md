---
id: TASK-013
title: Build n8n REST API client with tenant-configurable endpoint
tier: 2
agent: automation-engineer
status: review
estimated_hours: 4
created: 2026-05-17
dependencies: [TASK-010, TASK-007]  # TASK-007 enables type-aware lint (no-floating-promises) — important for this task's async code
files:
  - apps/web/package.json  # may add: nothing (uses native fetch + Zod from existing deps)
  - apps/web/lib/n8n/client.ts
  - apps/web/lib/n8n/types.ts
  - apps/web/lib/n8n/errors.ts
  - apps/web/tests/lib/n8n/client.test.ts  # convention: tests mirror source under apps/web/tests/
roadmap_week: 2
priority: high
---

# Task: n8n REST API client

## Goal

A typed, Zod-validated REST client wrapper around n8n's API. Designed for **per-tenant configurability** from day one (see hosting-model decision in `docs/02-architecture.md` Decision 1 — customers will eventually self-host their own n8n instance). All future workflow code goes through this client.

## Acceptance criteria

- [ ] `apps/web/lib/n8n/client.ts` exports a factory `createN8nClient({ baseUrl, apiKey, fetch?, timeoutMs?, retries? })` returning a typed client
- [ ] No global singleton — every call site passes explicit `baseUrl` + `apiKey`
- [ ] Client methods cover the n8n REST verbs we need for PoC:
  - `createWorkflow(workflow)` → POST `/workflows`
  - `activateWorkflow(id)` → POST `/workflows/:id/activate`
  - `deactivateWorkflow(id)` → POST `/workflows/:id/deactivate`
  - `deleteWorkflow(id)` → DELETE `/workflows/:id`
  - `getWorkflow(id)` → GET `/workflows/:id`
  - `getExecution(id)` → GET `/executions/:id`
  - `listExecutions({ workflowId, limit })` → GET `/executions`
  - `createCredential(credential)` → POST `/credentials`
  - `deleteCredential(id)` → DELETE `/credentials/:id`
- [ ] All inputs and outputs validated with Zod schemas in `types.ts`
- [ ] API key passed as `X-N8N-API-KEY` header
- [ ] Error mapping in `errors.ts`: HTTP errors → typed `N8nError` subclasses
  - `N8nAuthError` (401/403)
  - `N8nNotFoundError` (404)
  - `N8nValidationError` (400, validation failures from n8n)
  - `N8nServerError` (5xx)
  - `N8nNetworkError` (fetch failures, timeouts)
- [ ] Retries: default 2 with exponential backoff (200ms, 600ms) on 5xx and network errors; configurable per-client and per-call
- [ ] Timeout: default 30s, configurable
- [ ] Unit tests (Vitest) covering: happy path for each method, each error class, retry behavior, timeout, Zod validation rejection
- [ ] No `any` anywhere in the n8n module
- [ ] All CI checks pass

## Implementation notes

- Use native `fetch` (Node 20+). No `node-fetch`, `axios`, or `got`.
- Reference n8n REST API docs at https://docs.n8n.io/api/api-reference/ — assume API v1 (`/api/v1/...`); the `baseUrl` should NOT include `/api/v1` (let the client append it)
- Don't add Drizzle/DB code here — pure HTTP client. The `connections` table will store per-tenant `baseUrl` + `apiKey`; consuming that is TASK-014's job.
- For tests, use `vi.fn()` to mock `fetch`. Do NOT hit a real n8n instance.
- Logger usage: log errors with `safe()` from TASK-006's logger (if TASK-006 is merged by the time you start); else add a TODO comment
- Workflow JSON type can be `z.unknown()` or a permissive schema for now — template tasks (weeks 3-4) will tighten this per template

## Out of scope

- n8n credential management beyond the basic create/delete endpoints (e.g., updating, listing) — defer
- Workflow JSON generation (template-specific, in weeks 3-4)
- Webhook handling for n8n → us callbacks (separate task in week 3 when we wire up run callbacks)
- A "test connection" helper that pings n8n (nice-to-have, defer)

## Definition of done

- [ ] All AC met
- [ ] Test coverage of `lib/n8n/` > 80% statements
- [ ] No `any` anywhere in n8n module
- [ ] Branch + commits referencing TASK-013
- [ ] Task file frontmatter `status: review`
