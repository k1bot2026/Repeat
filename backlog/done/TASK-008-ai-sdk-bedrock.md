---
id: TASK-008
title: Set up Vercel AI SDK with Bedrock (Claude Sonnet 4.5 + Haiku 4.5)
tier: 2
agent: app-engineer
status: done
estimated_hours: 2
actual_hours: 0.1  # ~6 min agent (committed to main directly — see anomaly notes)
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-010]
files:
  - apps/web/lib/ai/client.ts
  - apps/web/lib/ai/models.ts
  - apps/web/lib/ai/errors.ts
  - apps/web/tests/lib/ai/client.test.ts
  - apps/web/lib/env.ts  # added AWS_REGION, AWS_*, BEDROCK_MODEL_SONNET/HAIKU
  - apps/web/package.json  # added `ai`, `@ai-sdk/amazon-bedrock`
roadmap_week: 2
priority: high
---

# Task: Vercel AI SDK + Bedrock setup

## Goal

Working AI client wrapping Claude Sonnet 4.5 (reasoning) and Haiku 4.5 (classification / fast) via Amazon Bedrock in Frankfurt (`eu-central-1`) for EU data residency. All future AI calls go through `apps/web/lib/ai/client.ts`.

## Acceptance criteria

- [x] `ai` (v6) + `@ai-sdk/amazon-bedrock` installed in `apps/web`
- [x] `apps/web/lib/env.ts` validates AWS + Bedrock env vars (build-phase fallback consistent with existing)
- [x] `apps/web/lib/ai/models.ts` exports `sonnetModel` + `haikuModel` factories from env-configured model IDs
- [x] `apps/web/lib/ai/client.ts` exports `generateStructured` (wraps `generateObject`) and `classify` (Haiku default)
- [x] `apps/web/lib/ai/errors.ts` exports `AiRateLimitError`, `AiTimeoutError`, `AiInvalidResponseError`, `AiNetworkError` with `mapAiError(...)` helper
- [x] Unit tests in `apps/web/tests/lib/ai/client.test.ts` — 17 new (53 total): happy paths, error class per type, Zod rejection
- [x] Logger metadata-only on every call (model, latency, token usage — never prompt/response content)
- [x] All CI checks pass: typecheck, lint, test, build

## Completion notes — 2026-05-17

- **Isolation anomaly (second occurrence — flagged for prevention)**: the worker was dispatched with `isolation: worktree` but committed directly to `main` (commit `60cc3af`) instead of to its worktree branch (`worktree-agent-ab1526055ed792a72`, which never accumulated any commits). The harness auto-cleaned the empty worktree when the agent terminated. Same pattern as TASK-006 (which committed a stray status update to main); TASK-008 was worse — entire feature dropped on main without review. Mitigation queued: harden dispatch prompts to explicitly verify `git branch --show-current` before any commit, AND update `.claude/agents/team-lead.md` "Patterns that bit us" to call this out at the dispatch step.
- Work was reviewed **retrospectively** by review-agent against the diff `f35d64f..60cc3af`. Verdict captured in `REVIEW_LOG.md`.
- 3 judgment calls per the agent:
  1. `vi.mock("ai", async (importOriginal) => ...)` keeping real error classes for `instanceof` checks — sound approach
  2. `AiError.cause` with `override readonly` — same TS 5.7 / `noImplicitOverride` constraint as TASK-013
  3. **Spec drift accepted**: AI SDK v6 uses `maxOutputTokens` not `maxTokens`. Agent renamed accordingly. Original spec wording was loose; v6 API is authoritative.
- Wall-clock: ~6 min worker + retrospective review.

## Open follow-up

- Founder verifies the Bedrock smoke test before any production AI calls: with real `AWS_*` env vars in `.env.local`, run `classify("Spoedopdracht: defecte machine, productie stilgevallen", ["urgent","important","routine","noise","spam"])` from a quick `tsx`/`node` REPL, confirm returns `"urgent"`. ~5 min once Bedrock model access is granted.
