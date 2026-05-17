---
task: TASK-026
blocker: eval-credentials
created: 2026-05-18
severity: low
---

# Blocker: Cannot run AI evals — Bedrock credentials not available in agent environment

## What is blocked

The gated eval test at `apps/web/tests/ai/intent-parser.eval.test.ts` calls the real Bedrock endpoint
(Claude Sonnet 4.5, eu-central-1) against 21 eval cases from `prompts/intent-parsing.eval.md`.

This test requires environment variables:
- `AWS_ACCESS_KEY_ID`
- `AWS_SECRET_ACCESS_KEY`
- `AWS_REGION`
- `BEDROCK_MODEL_SONNET`
- `RUN_AI_EVALS=true` (to un-gate the test)

These are not available in the automation-engineer agent's execution environment.

## How to unblock

Run manually from a developer machine with Bedrock access:

```bash
cd /Volumes/ProjectData/repeat/.claude/worktrees/task-026-intent

# Set credentials (or use .env.local)
export AWS_REGION=eu-central-1
export AWS_ACCESS_KEY_ID=<key>
export AWS_SECRET_ACCESS_KEY=<secret>
export BEDROCK_MODEL_SONNET=anthropic.claude-sonnet-4-5-20251022-v1:0
export RUN_AI_EVALS=true

pnpm --filter web exec vitest run tests/ai/intent-parser.eval.test.ts
```

Expected output: 21 eval cases, target ≥ 17/21 (≥ 80%).

## Impact

All other CI checks pass (typecheck, lint, 290 unit/component/integration tests, build).
The TASK-026 implementation is complete; only the eval pass-rate confirmation is pending.

## Next step

Founder or devops-engineer runs the eval. If pass rate is < 80%, adjust `prompts/intent-parsing.md`
and re-run. The main knobs to tune:
1. Add more positive examples per template
2. Lower the "prefer null over wrong match" threshold
3. Add explicit disambiguation between weekly-summary and email-triage (both use email)

Paste the result in `backlog/done/TASK-026.md` under `## Eval results`.
