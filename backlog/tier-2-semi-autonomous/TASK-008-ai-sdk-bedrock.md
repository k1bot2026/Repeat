---
id: TASK-008
title: Set up Vercel AI SDK with Bedrock (Claude Sonnet 4.5 + Haiku 4.5)
tier: 2
agent: app-engineer
status: review
estimated_hours: 2
created: 2026-05-17
dependencies: [TASK-010]
files:
  - apps/web/package.json  # ai, @ai-sdk/amazon-bedrock
  - apps/web/lib/ai/client.ts
  - apps/web/lib/ai/models.ts
  - apps/web/lib/ai/errors.ts
  - apps/web/lib/env.ts  # AWS_REGION, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY, BEDROCK_MODEL_*
  - apps/web/tests/lib/ai/client.test.ts
roadmap_week: 2
priority: high
---

# Task: Vercel AI SDK + Bedrock setup

## Goal

Working AI client wrapping Claude Sonnet 4.5 (reasoning) and Haiku 4.5 (classification / fast) via Amazon Bedrock in Frankfurt (`eu-central-1`) for EU data residency. All future AI calls go through `apps/web/lib/ai/client.ts`. Foundation for the intent parser (TASK-019), the email-triage classifier, and all subsequent template-AI work.

## Acceptance criteria

- [ ] `ai` (latest) + `@ai-sdk/amazon-bedrock` installed in `apps/web`
- [ ] `apps/web/lib/env.ts` validates `AWS_REGION`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `BEDROCK_MODEL_SONNET`, `BEDROCK_MODEL_HAIKU` (defaults per `.env.example`). Build-phase bypass consistent with existing server vars.
- [ ] `apps/web/lib/ai/models.ts` exports `sonnetModel` and `haikuModel` factories built from `@ai-sdk/amazon-bedrock` using the env-configured model IDs.
- [ ] `apps/web/lib/ai/client.ts` exports two helpers:
  - `generateStructured<T>(schema: ZodSchema<T>, prompt: string, options?: { model?: "sonnet" | "haiku"; temperature?: number; maxTokens?: number }): Promise<T>` — wraps AI SDK `generateObject`
  - `classify(input: string, categories: readonly string[], options?: { model?: "sonnet" | "haiku"; instructions?: string }): Promise<string>` — Haiku default, returns one of the categories (Zod-validated)
- [ ] `apps/web/lib/ai/errors.ts` exports typed `AiError` subclasses: `AiRateLimitError`, `AiTimeoutError`, `AiInvalidResponseError`, `AiNetworkError`. Map AI SDK / Bedrock errors to these on every call.
- [ ] Unit tests with mocked AI provider: happy path for `generateStructured` + `classify`; one test per error class; Zod validation rejection on bad model output.
- [ ] Every AI call logs `{ model, latencyMs, tokenUsage }` at debug level via `logger`. NEVER log the prompt or output content.
- [ ] All CI checks pass (typecheck, lint with type-aware rules — every async call awaited, test, build).

## Implementation notes

- Bedrock model IDs (from `.env.example`):
  - Sonnet: `anthropic.claude-sonnet-4-5-20251022-v1:0`
  - Haiku: `anthropic.claude-haiku-4-5-20251001-v1:0`
- Region: `eu-central-1` (Frankfurt) — required for EU residency.
- Default temperature: `0.2` (deterministic for classification / extraction tasks; templates can override).
- Default `maxTokens`: `1024`.
- Do NOT add streaming in this task — that's a separate task once we build conversational config UI.
- Use `generateObject` from AI SDK for `generateStructured` (it auto-validates against the Zod schema and retries on parse failure once).

## Out of scope

- Streaming responses (separate task)
- Prompt template loading from `prompts/` directory (separate task — for now templates carry their own prompt files)
- Cost tracking / token budgets (post-PoC)
- Direct Anthropic API fallback (env vars present but not wired in PoC)

## Definition of done

- [ ] All AC met
- [ ] Manual founder smoke test before merge: `classify("Spoedopdracht: defecte machine, productie stilgevallen", ["urgent","important","routine","noise","spam"])` returns `"urgent"` with real AWS creds.
- [ ] Branch + commits referencing TASK-008
- [ ] Task file frontmatter `status: review`
