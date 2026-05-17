---
argument-hint: [feature-name]
description: Scaffold a new feature with task breakdown and branch
allowed-tools: Read, Write, Edit, Bash, Glob
---

# New Feature Scaffold

Scaffold the work for a new feature: **$ARGUMENTS**

## Steps

### 1. Invoke product-architect

The `product-architect` subagent should handle the breakdown. Give it the feature name and ask it to:

1. Read `docs/00-product-spec.md` to verify feature fits PoC scope
2. Read `docs/06-12-week-roadmap.md` to find which week this feature belongs to
3. Read `docs/02-architecture.md` for technical context
4. Break the feature into Tier 1/2/3 tasks

### 2. Output: feature breakdown

Product-architect produces:

```markdown
## Feature: $ARGUMENTS

**Roadmap fit**: Week N — [item from roadmap]
**Goal**: [one sentence]
**Effort estimate**: [hours total]

### Tasks created

#### Tier 1 (autonomous)
- [TASK-XXX] in `backlog/tier-1-autonomous/`
- ...

#### Tier 2 (semi-autonomous)
- [TASK-XXX] in `backlog/tier-2-semi-autonomous/`
- ...

#### Tier 3 (synchronous — needs founder)
- [TASK-XXX] in `backlog/tier-3-synchronous/`
- ...
```

### 3. Create the task files

For each task, create a markdown file in the appropriate backlog directory with the full task spec format (see `backlog/README.md`).

Use IDs like TASK-YYYY-NNN where YYYY-NNN is sequential.

### 4. Optionally create the feature branch

If the founder agrees, create a feature branch:

```bash
git checkout -b feature/[short-name]
```

(For Tier 2 tasks, individual branches will be created per task when agents pick them up.)

### 5. Report back

```markdown
**Feature scaffolded**: $ARGUMENTS

**Tasks created**: N (X Tier 1, Y Tier 2, Z Tier 3)

**Next steps**:
- Pick up Tier 3 task [TASK-XXX] when ready for synchronous work
- Tier 1/2 ready to be queued via `/night-shift` or `/parallel-tasks`

**Estimated completion**: [date] given current pace
```

## What you do NOT do

- ❌ Build the feature in this command — only scaffold task structure
- ❌ Skip the product-architect check — they validate scope fit
- ❌ Create tasks without acceptance criteria — every task needs them
