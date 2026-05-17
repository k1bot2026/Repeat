---
description: Suggest 3-5 tasks that can run in parallel without conflict
allowed-tools: Read, Glob, Grep
---

# Parallel Task Suggestion

Identify tasks safe to run in parallel — no file overlap, no shared dependencies.

## Steps

### 1. Read backlog

Read all tasks with `status: ready` from:
- `backlog/tier-1-autonomous/`
- `backlog/tier-2-semi-autonomous/`

Skip Tier 3 (those need founder synchronously, not in parallel).

### 2. Check dependencies

For each ready task:
- `dependencies:` field — are they all in `backlog/done/`?
- If any dependency unmet: exclude

### 3. Check file overlap

For each pair of ready tasks, compare their `files:` fields. If any file appears in both: they can't run in parallel.

Build a conflict graph: nodes = tasks, edges = file overlaps.

### 4. Find independent set

Greedy algorithm: pick tasks with most "isolation" (fewest conflicts), add to parallel set. Repeat until 3-5 tasks selected.

### 5. Suggest set

```markdown
## Parallel-safe task set

**[TASK-ID-1]** — [title]
- Agent: [name]
- Tier: [1/2]
- Files: [list]
- Estimated: [hours]

**[TASK-ID-2]** — [title]
- Agent: [name]
- Tier: [1/2]
- Files: [list]
- Estimated: [hours]

**[TASK-ID-3]** — [title]
- Agent: [name]
- Tier: [1/2]
- Files: [list]
- Estimated: [hours]

## File overlap analysis

No conflicts detected between selected tasks. ✓

## Estimated parallel completion
- Wall clock: ~[max of individual estimates] hours
- Total work: ~[sum of estimates] agent-hours
- Token estimate: ~[N] million

## Recommendation

Spawn these as parallel agents now. Each agent will:
1. Pick its task from backlog
2. Update status to in-progress
3. Create worktree + branch
4. Execute
5. Open PR for review-agent

Confirm with 'ga' to spawn, or adjust the set.
```

### 6. Edge cases

**Less than 3 ready tasks**: report and suggest `/feature` to create more tasks, or surface roadmap items.

**All ready tasks conflict on same file**: suggest serial execution instead, or break up that file's tasks.

**Mostly Tier 1 in ready**: fine — Tier 1 can run with minimal risk in parallel.
