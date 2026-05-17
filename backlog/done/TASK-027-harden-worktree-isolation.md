---
id: TASK-027
title: Harden worktree-isolation guidance — prevent main-tree leaks during agent dispatch
tier: 1
agent: claude
status: done
estimated_hours: 1
actual_hours: 0.1  # ~2 min agent + ~2 min team-lead merge/close
created: 2026-05-18
completed: 2026-05-18
dependencies: []
files:
  - .claude/agents/team-lead.md  # extend with leak-prevention guidance
  - .claude/agents/app-engineer.md  # extend with worktree-entry contract
  - .claude/agents/automation-engineer.md  # extend with worktree-entry contract
  - .claude/agents/review-agent.md  # already path-strict; verify no change needed
  - docs/07-working-with-agents.md  # codify the pattern in the work-model doc
priority: medium
roadmap_week: 4
---

# Task: Harden worktree-isolation guidance

## Goal

Stop the repeating worktree-leak failure mode: subagents dispatched into isolated worktrees are writing files (and sometimes committing) into the **main checkout** instead of their assigned worktree. This has now happened **three times in a row** (TASK-021, TASK-022, TASK-023) — each time requiring manual stash/cleanup before merge.

This task makes the leak preventable through clearer agent guidance + a check the orchestrator runs after every dispatch. It does NOT add a hook (that's a tier-2 follow-up if the guidance alone proves insufficient).

## Observed failure modes (do not fix any of these in code — they're the *reason* for this task)

1. **Working-tree leak** (TASK-021): agent's `pnpm install` modified `package.json` + `pnpm-lock.yaml` in main's checkout while supposedly working in its worktree. Cause hypothesis: `cd` to an absolute path in a Bash session that persisted across tool calls; some later tool resolved a relative path against the original cwd.
2. **Working-tree leak + stray dir** (TASK-022): same files leaked again; additionally, a `.claire/worktrees/agent-XXX/apps/web/tests/setup.ts` directory appeared in main (typo of `.claude`, with `placeholder` content). Cause: same root pattern, plus a path resolution that mis-typed `.claude` as `.claire`.
3. **Direct commit on main** (TASK-023): worse — agent's `git commit` ran from main's working directory and landed `d3ff864 chore: mark TASK-023 as review + document sonner` on the `main` branch instead of `task/TASK-023-detail-page`. The merge absorbed it cleanly, but a less-fortunate diff could have caused conflicts or lost work.

## Required reading

1. `backlog/done/TASK-021-deploy-orchestrator.md` — see "## Completion notes" lines 162-165 for the first observation
2. `backlog/done/TASK-022-template-selection-form-ui.md` — see "## Completion notes — 2026-05-18" for the recurrence + escalation
3. `.claude/agents/team-lead.md` — file you're updating; understand the current dispatch pattern first
4. `.claude/agents/app-engineer.md` — agent definition; understand its current responsibilities
5. `docs/07-working-with-agents.md` — the work-model doc that codifies the autonomous-work pattern

## Acceptance criteria

### `.claude/agents/team-lead.md`

- [ ] Add a new section `## Worktree isolation — verify after every dispatch`
- [ ] The section must contain these explicit checks, written as a bullet list the team-lead applies after every subagent dispatch:
  - Immediately after a subagent completes, run `git status` on the **main** checkout. If there are any modified or untracked files NOT explicitly part of the orchestrator's own work, treat them as a leak.
  - Quarantine leak files via `git stash push <paths> -m "leak-from-<task>"` before merging the worktree branch.
  - After merge, drop the stash (the worktree branch contains the proper committed version).
  - Inspect `git log --oneline main..main@{1}` after the agent finishes — any new commits on main authored by the subagent are direct-commit leaks and indicate a more severe isolation break; flag immediately.
- [ ] Add to the section: "Three leaks observed in TASK-021, TASK-022, TASK-023. Root cause hypothesis: persistent `cd` in Bash sessions plus tools resolving relative paths against the original cwd. Mitigation here is detection + cleanup, not prevention."

### `.claude/agents/app-engineer.md`

- [ ] Add (or extend, if a similar section exists) a section `## Worktree entry contract`
- [ ] Section content must say (paraphrased to match existing doc tone):
  - Your **first action** in any dispatched task is to `cd "<absolute worktree path>" && pwd` and confirm the output matches the expected worktree path. If it doesn't, stop and report — your tooling isolation is broken.
  - Every subsequent `git`, `pnpm`, `node`, or write-tool call must use **paths relative to the worktree root**, OR absolute paths prefixed with the worktree path. Never use `/Volumes/ProjectData/repeat/` directly — it points at the main checkout.
  - Spec files (`backlog/...`) and shared docs (`docs/...`) live in the worktree too (full repo is checked out) — modify them inside the worktree, NOT in the main checkout.
  - When you need to verify isolation, run `git rev-parse --show-toplevel` and compare to the expected worktree path before any `git commit`.

### `.claude/agents/automation-engineer.md`

- [ ] Add the same `## Worktree entry contract` section as in `app-engineer.md` (verbatim — copy paste is fine; both agents face the same risk).

### `.claude/agents/review-agent.md`

- [ ] Read this file. If it already explicitly states "this agent runs in the main checkout, NOT a worktree — read the worktree files via absolute paths" or equivalent, no change needed. Otherwise, add that one-line clarifier near the top — the review-agent is fundamentally different from execution agents.

### `docs/07-working-with-agents.md`

- [ ] Add a new subsection `### Known failure mode: worktree leaks` under the "Working in worktrees" / "Isolation" section (whichever exists; if neither, add the section).
- [ ] The subsection summarises:
  - What the leak looks like (files modified in main during agent work)
  - The three incidents (TASK-021, 022, 023) with one-line each
  - What the orchestrator must do post-dispatch (`git status` check + stash if needed)
  - What the executing agent must do at start (`cd worktree && pwd` check)

### General

- [ ] No code under `apps/`, `templates/`, or `packages/` touched
- [ ] No new dependencies
- [ ] All changes are pure documentation / agent-definition updates
- [ ] After your edits, re-read each file you changed and verify your additions are present and consistent
- [ ] Commit as a single commit with message `docs(agents): harden worktree-isolation guidance [TASK-027]`

## Out of scope

- Adding a pre-commit hook that blocks main-branch commits while a worktree-task is active (separate tier-2 task if guidance alone is insufficient — `TASK-028-worktree-commit-guard` to be filed if this doesn't fix it by TASK-025).
- Refactoring how the Agent tool's `isolation: "worktree"` works (orchestration layer, out of our control).
- Migrating to git submodules / sparse checkout / other isolation mechanisms.
- Cleaning up the existing `.claire/` typo directory in main (founder decides — separate cleanup task).
- Auditing prior tasks for missed leaks (assume already merged tasks are settled; only guard future dispatches).

## Definition of done

- [ ] All AC met (5 file updates + 1 doc subsection)
- [ ] Single commit with the prescribed message
- [ ] Task file frontmatter updated `status: review` (no review-agent dispatch needed for pure-docs tier-1; founder eyeball is sufficient)
- [ ] `git diff --stat HEAD~1..HEAD` shows ≤6 files changed, all under `.claude/` or `docs/`
- [ ] No code-file changes

## Completion notes — 2026-05-18

Merged as `20a18f3` (non-FF). 5 files updated, 1 spec-status flip in a follow-up commit (spec deviation acceptable per DoD).

### Notable: agent did NOT leak
TASK-027 was the first dispatch with the new pwd/rev-parse guidance pre-injected in the prompt. Worker's report: "Main checkout is clean of any new leaks from my session — only `.claire/` is untracked." First clean dispatch in 5 attempts. Validates the prompt-level discipline; the doc-level guidance backs it up for future ad-hoc dispatches.

### Spec wording vs reality
Spec text said "Three leaks observed in TASK-021/022/023". By the time this task ran, TASK-026 had also leaked — so the actual count is 4. Agent kept the verbatim "Three" wording per spec; post-merge, team-lead.md updated inline to "Four" (and to mention TASK-026's distinct root cause: stale worktree base).

### Single follow-up worth considering (tier-2)
A pre-commit hook that errors out when `git commit` runs from main while a worktree-task branch is checked out elsewhere. Out of scope per TASK-027 spec; file as `TASK-028-worktree-commit-guard` if leaks recur despite the new guidance.
