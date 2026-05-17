---
id: TASK-019
title: Email-triage classification AI prompt + internal API endpoint
tier: 2
agent: automation-engineer
status: review
estimated_hours: 2
created: 2026-05-17
dependencies: [TASK-008, TASK-017]
files:
  - templates/email-triage/prompts/classify-email.md
  - apps/web/app/api/ai/classify-email/route.ts
  - apps/web/lib/env.ts  # add INTERNAL_API_TOKEN
  - apps/web/tests/api/classify-email.test.ts
roadmap_week: 3
priority: high
---

# Task: Email-triage classification AI prompt + API endpoint

## Goal

The AI prompt that classifies a single email as `urgent | important | routine | noise | spam`, given the user's few-shot examples from their config. Plus an internal-only API endpoint that the n8n workflow (TASK-018) calls during execution.

## Required reading

1. `templates/email-triage/config-schema.ts` (TASK-017 — `classification_examples` shape)
2. `apps/web/lib/ai/client.ts` (TASK-008 — `generateStructured` helper)
3. `prompts/intent-parsing/parse-user-request.md` (frontmatter + test-cases style example to follow)
4. `.claude/agents/app-engineer.md` (API route conventions, Zod validation, error format)

## Acceptance criteria

- [ ] `templates/email-triage/prompts/classify-email.md` — prompt file:
  - Frontmatter: `name, version, target_model (haiku), fallback_model (sonnet), language (mixed-nl-en), output_format (json)`
  - Dutch system prompt explaining the 5 categories: urgent (vraagt directe actie binnen 4 uur), important (belangrijk maar kan wachten), routine (normale werkmail), noise (newsletter, CC zonder actie), spam (ongewenst, verdacht)
  - Few-shot slots in the prompt: `{{USER_EXAMPLES_URGENT}}`, `{{USER_EXAMPLES_IMPORTANT}}`, `{{USER_EXAMPLES_NOISE}}` — filled from `config.classification_examples`
  - Email input slots: `{{EMAIL_SUBJECT}}`, `{{EMAIL_FROM}}`, `{{EMAIL_BODY_SNIPPET}}` (first 500 chars only)
  - Output strictly JSON: `{ "category": "urgent" | "important" | "routine" | "noise" | "spam", "confidence": number 0-1, "reasoning": "1 zin in Nederlands" }`
- [ ] At least 5 test cases at the bottom of the prompt file (follow the `prompts/intent-parsing/parse-user-request.md` test-case format): urgent customer query, marketing newsletter, internal CC, support FAQ-style question, suspicious phishing
- [ ] `apps/web/app/api/ai/classify-email/route.ts` — `POST` handler:
  - Auth: requires `X-Internal-Token` header matching env `INTERNAL_API_TOKEN`; returns 401 otherwise (no Better Auth session — this endpoint is called by n8n, not browsers)
  - Body validated with Zod: `{ userId: string (uuid), emailSubject, emailFrom, emailBodyText, userExamples: { urgent: string[], important: string[], noise: string[] } }`
  - Loads prompt, fills placeholders, calls TASK-008's `generateStructured` with Haiku
  - Returns `{ category, confidence, reasoning }` (Zod-validated output)
  - Error format: `{ error: { code, message, details? } }` per `app-engineer.md`
- [ ] `apps/web/lib/env.ts` adds `INTERNAL_API_TOKEN` to the server-side Zod schema (`.env.example` also gets it — add a line `INTERNAL_API_TOKEN=generate-a-32-char-random-string`)
- [ ] Unit tests in `apps/web/tests/api/classify-email.test.ts`:
  - Happy path with mocked AI → returns category + confidence + reasoning
  - Missing/wrong `X-Internal-Token` → 401
  - Zod input rejection → 400 with structured error
  - AI error → 502 with proper error class
- [ ] All CI checks pass; type-aware lint catches any unhandled promise
- [ ] Logger: log on every call `{ userId, model, latencyMs, resultCategory, resultConfidence }` at info level. NEVER log email content.

## Implementation notes

- Default model: Haiku 4.5 (cheap, fast — email classification is high-volume)
- Temperature: 0.2 (deterministic)
- Max tokens: 256 (output is small JSON)
- The prompt MUST instruct the model to output JSON ONLY — no markdown fences, no prose. Use AI SDK `generateObject` which enforces this via the Zod schema.
- `INTERNAL_API_TOKEN`: shared secret stored in env. Documented in `docs/01-quickstart.md` (separate task can add this). n8n's HTTP node carries the token as a header.

## Out of scope

- Multi-language classification beyond Dutch + English (explicitly limit in prompt)
- Classifier metrics dashboard (post-PoC)
- Active learning / user feedback loop (post-PoC)
- Per-user fine-tuning (post-PoC)

## Definition of done

- [ ] All AC met
- [ ] Manual founder smoke test before merge: POST a real test email to the endpoint, get back a sensible category (e.g., a customer complaint → "urgent" or "important")
- [ ] Branch + commits referencing TASK-019
- [ ] Task file frontmatter `status: review`
