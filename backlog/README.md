# Backlog System

> The structured task list that enables parallel + autonomous agent work.

## Overview

The backlog is the brain of the work model. Agents pick up tasks from here. Tasks are organized by tier (autonomy level), have clear acceptance criteria, and route to specific agents.

## Directory structure

```
backlog/
├── README.md                          # This file
├── tier-1-autonomous/                 # Overnight-safe tasks
│   ├── TASK-001.md
│   └── EXAMPLE-task.md
├── tier-2-semi-autonomous/            # 1-3h tasks with checkpoint
│   ├── TASK-002.md
│   └── EXAMPLE-task.md
├── tier-3-synchronous/                # Needs founder present
│   ├── TASK-003.md
│   └── EXAMPLE-task.md
├── blockers/                          # Where agents leave questions
│   ├── 2026-05-20-14-30-task-042.md
│   └── (timestamped files)
└── done/                              # Completed tasks
    ├── TASK-001.md
    ├── REVIEW_LOG.md                  # Review agent's running log
    └── REVIEW_NOTES.md                # Notes from approve-with-notes
```

## Tier definitions

### Tier 1 — Fully autonomous (overnight-safe)

Tasks where success is objective and verifiable. Agent can run 2-8 hours unattended.

**Criteria**:
- Output is verifiable by automated checks (tests, types, lint pass)
- No design or scope decisions needed during execution
- No new files added without clear scope
- Failure is detectable, not silent

**Examples**:
- Write unit tests for these N functions
- Refactor file X to use pattern Y
- Generate JSDoc comments for module Z
- Update dependencies and run tests
- Fix all lint warnings in directory W

### Tier 2 — Semi-autonomous (1-3h)

Tasks with clear specs but requiring inhoudelijke choices. Agent works alone but needs review afterward.

**Criteria**:
- Has 5+ measurable acceptance criteria
- References a design doc or technical spec
- Agent's choices are bounded
- Reviewable in 10-15 minutes

**Examples**:
- Build the /automatiseringen page per design spec
- Implement POST /api/automations per the schema
- Build the email-triage template per docs/04-template-specs.md
- Create the OAuth flow for Gmail

### Tier 3 — Synchronous (founder present)

Tasks requiring real-time judgment. Cannot be delegated.

**Examples**:
- Decide between two architectural approaches
- Investigate flaky test (unclear cause)
- Design new template from scratch
- Review user feedback and decide priorities
- Make pricing/positioning decisions

## Task file format

Every task is a markdown file with YAML frontmatter.

```markdown
---
id: TASK-042
title: Build the automation list page
tier: 2
agent: app-engineer
status: ready
estimated_hours: 3
created: 2026-05-20
dependencies: []          # other task IDs that must be done first
files:                    # files this task will create or modify
  - apps/web/app/(app)/automatiseringen/page.tsx
  - apps/web/components/automations/AutomationList.tsx
  - apps/web/components/automations/AutomationRow.tsx
roadmap_week: 2
---

# Task: Build the automation list page

## Goal

Show authenticated users a list of their automations with status, last run, and quick actions.

## Why this matters

This is the main dashboard view. Without it, users can't see what they have running. Roadmap item: week 2 (foundation phase).

## Acceptance criteria

- [ ] Page renders at `/automatiseringen` for authenticated users
- [ ] Shows all automations for the current user (filtered by `user_id`)
- [ ] Each row shows: name, template type, status, last run timestamp
- [ ] Each row has actions: View details, Pause/Resume, Delete (with confirmation)
- [ ] Empty state: friendly message + CTA to create first automation
- [ ] Page is server-rendered (RSC)
- [ ] All strings via `lib/i18n.ts` (Dutch)
- [ ] Mobile-responsive
- [ ] Tests added (empty state + multiple rows)
- [ ] CI passes (typecheck, lint, test, build)

## Implementation notes

- Database query: `apps/web/lib/db/queries/automations.ts` (create if not exists)
- Schema reference: `apps/web/lib/db/schema.ts` (automations table)
- Design reference: `docs/05-user-flows.md` section "Dashboard"
- i18n strings: extend `apps/web/lib/i18n.ts` under `automations.*`
- Components to create:
  - `AutomationList.tsx` (container, RSC)
  - `AutomationRow.tsx` (single row, RSC)
  - `AutomationActions.tsx` (action buttons, client component for interactivity)

## Out of scope

- Editing automations (separate task)
- Filtering/sorting (post-PoC)
- Bulk actions (post-PoC)
- Real-time updates (post-PoC)

## Definition of done

- [ ] Code committed on `feat/TASK-042-automation-list` branch
- [ ] All acceptance criteria met
- [ ] Tests added and passing
- [ ] Manual smoke test in dev environment
- [ ] PR opened with description referencing this task
- [ ] Review-agent verdict obtained
- [ ] This task file moved to `backlog/done/`

## Notes for the agent

If you discover that the database schema needs changes to support this task: STOP. Create a blocker. Schema changes need product-architect review.
```

## Task lifecycle

```
1. Task created (status: ready)
   ↓
2. Agent picks it up (status: in-progress)
   ↓
3. Agent works (creates branch, commits)
   ↓
4. Agent completes (status: review)
   ↓ Review-agent automatically reviews
5. Outcomes:
   - APPROVE → status: done → moved to backlog/done/
   - APPROVE WITH NOTES → status: done → moved to backlog/done/ + notes
   - REQUEST CHANGES → status: in-progress → agent revises
   - BLOCK → status: blocked → file in backlog/blockers/
```

## Status values

- `ready` — task is ready to be picked up
- `in-progress` — agent is working on it
- `review` — awaiting review
- `done` — completed, in backlog/done/
- `blocked` — has unresolved blocker
- `cancelled` — won't be done (move to done with status, mark reason)

## How agents pick tasks

When an agent is spawned (via `/night-shift` or `/parallel-tasks`):

1. Reads `backlog/tier-N/` for tasks matching its agent name and `status: ready`
2. Filters out tasks with unresolved `dependencies` (any dependency not in done/)
3. Picks first one (by `created` date, oldest first)
4. Updates `status: in-progress`, sets `started_at`
5. Creates worktree + branch
6. Reads task file fully
7. Reads referenced docs
8. Executes
9. Creates PR
10. Updates `status: review`
11. If more tasks ready and time permits: pick next

## Conflict detection (for parallel work)

Two tasks can run in parallel ONLY IF their `files:` arrays don't overlap.

`/parallel-tasks` enforces this — it scans ready tasks and picks a non-conflicting set.

Manual conflict (file overlap discovered during work) → blocker.

## Blocker protocol

When an agent gets stuck, it creates a file in `backlog/blockers/`:

```markdown
---
task: TASK-042
agent: app-engineer
created: 2026-05-20T14:30:00Z
priority: medium  # low | medium | high | critical
---

# Blocker: How to handle deleted automations in list?

## What I was doing
Implementing TASK-042 (automation list page).

## What blocked me
Acceptance criteria don't specify whether soft-deleted automations should appear in the list.

## Options I see
1. Filter out soft-deleted entirely (simpler)
2. Show greyed-out with restore action
3. Separate "Verwijderd" tab

## What I recommend
Option 1 for PoC.

## What I did in the meantime
Moved to TASK-043 (also assigned to me).
```

Agent then picks next available task.

Founder addresses blockers in `/morning-standup`.

## Review logging

Review-agent maintains `backlog/done/REVIEW_LOG.md`:

```markdown
# Review Log

## 2026-05-21

### TASK-042 — Build automation list page
- **Verdict**: APPROVE WITH NOTES
- **Agent**: app-engineer
- **Reviewed by**: review-agent at 2026-05-21T03:15:00Z
- **AC met**: 9/10 ✓
- **Issue**: AC #7 (Dutch strings) partially missed — `AutomationActions.tsx`
  has 2 inline English strings. Notes to ux-designer.
- **PR**: #42
- **Merged**: yes

### TASK-038 — Auth middleware
- **Verdict**: APPROVE
- ...
```

Founder reads this in `/morning-standup`.

## Creating tasks

### Manually (you)

Create file directly:
```bash
touch backlog/tier-2-semi-autonomous/TASK-XXX.md
```

Use task template from above.

### Via `product-architect`

For features:
```
> /feature [feature-name]
```

Product-architect breaks into tasks and creates files.

### Via `/template` for workflow templates

```
> /template [template-name]
```

Creates the structure + task files for template implementation.

## Task ID convention

`TASK-{YYYY}{NNN}` — e.g., `TASK-2026042` (2026, 42nd task).

For PoC simplicity: just sequential `TASK-001`, `TASK-002`, etc. Adjust later if it gets large.

## Don't add to backlog

❌ Tasks without acceptance criteria
❌ Tasks with no clear deliverable
❌ "Research" tasks without specific output expected
❌ Tasks blocked by something not in backlog (resolve dependency first)
❌ Tasks larger than 4 hours (break them down)

## Healthy backlog metrics

Aim for:
- 5-10 Tier 1 tasks ready at any time (overnight inventory)
- 10-20 Tier 2 tasks ready at any time (parallel work inventory)
- 3-5 Tier 3 tasks ready (your focus list)
- <3 blockers active (clear them first thing in morning)
- <50 total tasks (cap inventory; if exceeding, scope-cut needed)

## Examples to learn from

See:
- `backlog/tier-1-autonomous/EXAMPLE-task.md`
- `backlog/tier-2-semi-autonomous/EXAMPLE-task.md`
- `backlog/tier-3-synchronous/EXAMPLE-task.md`

These are template files showing the format. Don't pick them up — they're for reference.
