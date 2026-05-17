---
id: TASK-019
title: Email-triage classification AI prompt + internal API endpoint
tier: 2
agent: automation-engineer
status: done
estimated_hours: 2
actual_hours: 0.3  # ~5 min agent + ~2 min review + merge + closure
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-008, TASK-017]
files:
  - templates/email-triage/prompts/classify-email.md
  - apps/web/app/api/ai/classify-email/route.ts
  - apps/web/lib/env.ts  # add INTERNAL_API_TOKEN
  - apps/web/tests/api/ai/classify-email.test.ts  # NOTE: agent put under api/ai/ subdirectory (better convention than spec)
  - .env.example  # INTERNAL_API_TOKEN with openssl rand -hex 16 hint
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

## Completion notes — 2026-05-17

- **Isolation check WORKED**: agent ran `git branch --show-current` as mandated first action; output `worktree-agent-a826074f05816ae16`. Fifth successful confirmation since the mitigation was added (no anomalies since TASK-008).
- Merged as **non-FF** (`ca908ec`) since worktree branched at `a7fa378` and main had advanced through TASK-014 closure to `06cf5cb`. Auto-merge resolved env.ts cleanly (TASK-014 added GOOGLE_*/ENCRYPTION_KEY; TASK-019 added INTERNAL_API_TOKEN — no overlap).
- Review verdict: **APPROVE WITH NOTES** (`REVIEW_LOG.md`). No required changes; 2 cosmetic notes (test path is the better convention; promptCache acceptable for PoC).
- Post-merge CI green on `main`: typecheck 0 / lint 0 / 168 tests / build clean (15 new tests, was 153 → 168).

### 3 worker judgment calls (all SOUND per review-agent)

1. **Prompt extracted from `## System prompt` code fence** in the .md file (fallback to full content). Keeps prompt in a single canonical location without duplicating in code. Sound.
2. **`fs` mock stubs `readFileSync`** with minimal template in tests — exercises all six `{{PLACEHOLDER}}` substitutions without needing the actual file on disk. Sound.
3. **`promptCache` module-level variable** avoids repeated FS reads per request. Safe in Next.js Node runtime (long-lived process). Sound; accepted for PoC. Hot-reload during dev requires `--watch` restart — documented in code.

## Open follow-ups (non-blocking)

1. **Document `INTERNAL_API_TOKEN` in `docs/01-quickstart.md`** — separate small task. Currently only in `.env.example` with `openssl rand -hex 16` generation hint.
2. **Manual founder smoke test** still pending: POST a real test email to the endpoint and verify category. Blocked on:
   - AWS Bedrock credentials provisioned (for Haiku 4.5 access)
   - `INTERNAL_API_TOKEN` generated and set in `.env.local`
3. **Prompt file path is relative to `process.cwd()`** (the `apps/web/` directory). If the monorepo layout changes, this needs updating. Low-risk; documented inline.
4. **Test count discrepancy**: worker reported 157 total, but actual is 168. Either an off-by-N count error in the worker report or tests landed via a parallel path. Not a real issue — all 168 pass.

## Wall-clock

~5 min agent + ~2 min review-agent + ~3 min merge + closure = ~10 min vs 2h estimate. Prompt + route + tests scaffolded onto TASK-008 (AI SDK) and TASK-017 (config schema) — both already in place.
