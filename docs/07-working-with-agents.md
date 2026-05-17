# Working with Agents — The Repeat Work Model

> The most important document in this repo. Read it once thoroughly. Reference it daily.

## The problem this solves

You have 3 months to build a working PoC. You can't be present 16 hours a day. Agents can work without you — but only if the work is structured for autonomous execution. This document defines that structure.

## The core principle

**Autonomy is earned by specificity.** An agent left alone with a vague task produces vague work. An agent left alone with a precisely defined task produces good work. Your job — and `product-architect`'s job — is to make tasks specific enough that agents can execute them without your real-time input.

## The 3-tier work model

Every task belongs to exactly one tier:

### Tier 1 — Fully autonomous (overnight-safe)

**Definition**: Tasks where success is objective and verifiable. An agent can run for 2-8 hours, commit results, and you can review in the morning with confidence the work is either done or clearly failed (not subtly wrong).

**Examples**:
- Write unit tests for these 5 utility functions
- Refactor this file to use the new pattern (with rules clearly defined)
- Generate API documentation from these route handlers
- Update all dependencies and run the test suite
- Run lint --fix across the codebase
- Add JSDoc comments to all public functions in this directory
- Convert this CSS to Tailwind classes
- Migrate this old test syntax to new Vitest syntax

**What makes Tier 1 safe**:
- Output is verifiable by automated checks (tests pass, types pass, lint passes)
- No design decisions required
- No new files added without clear scope
- Failure is detectable (CI red), not silent

**Where they live**: `backlog/tier-1-autonomous/`

### Tier 2 — Semi-autonomous (1-3 hour blocks without check)

**Definition**: Tasks with clear specs but requiring inhoudelijke choices during execution. An agent can run for 1-3 hours, but needs a checkpoint afterward to verify the work meets intent.

**Examples**:
- Build the automation list page per this design spec
- Implement the POST /api/automations endpoint per this schema
- Build the email-triage template per `docs/04-template-specs.md`
- Create the conversational onboarding flow component
- Add the OAuth flow for Gmail
- Implement the dashboard with metrics from the database

**What makes Tier 2 work**:
- Clear acceptance criteria (5+ measurable items)
- Design or spec exists in `docs/` or `templates/`
- Agent's choices are within defined boundaries
- Reviewable in 10-15 min by founder or `review-agent`

**Where they live**: `backlog/tier-2-semi-autonomous/`

### Tier 3 — Synchronous (you must be present)

**Definition**: Tasks requiring real-time judgment, design decisions, scope choices, or debugging mysterious issues. These are the tasks where your hour is worth more than 10 hours of agent work.

**Examples**:
- Decide between two architectural approaches
- Investigate a flaky test or weird bug
- Design a new template from scratch (what should the workflow be?)
- Review and decide on UX flow alternatives
- Conduct user research call and integrate findings
- Make pricing/positioning decisions

**Where they live**: `backlog/tier-3-synchronous/`

## The daily cycle

This is the rhythm that makes the work model function. Even if you're "voltijds beschikbaar sporadisch", treat each work session like a day.

### Morning ritual (30-45 minutes)

```
1. cd repeat && claude
2. Run: /morning-standup
```

`/morning-standup` does:
- Summarizes what agents completed overnight (or last session)
- Reports any blockers in `backlog/blockers/`
- Reports any review-agent escalations
- Shows current week's roadmap items
- Asks: "What's your focus today?"

You decide:
- Which Tier 3 task(s) you'll tackle synchronously
- Which Tier 1/2 tasks should run in parallel while you work

### During the work block

You work on Tier 3 in your main Claude Code session. Meanwhile:

- 1-3 Tier 2 tasks run in parallel sessions (via git worktrees)
- 1-2 Tier 1 tasks run in background-agent mode

When you're done with synchronous work, you can:
- Check on parallel work (likely 0-2 PRs ready for review)
- Run `/parallel-tasks` to suggest next batch
- Take a break (agents continue)

### End of session / before stepping away (10 minutes)

```
1. /night-shift
```

This:
- Lists Tier 1 tasks ready for autonomous execution
- Lists Tier 2 tasks safe enough to leave running
- Asks you to confirm which to queue
- Spawns the right agents in background mode

Then you walk away. Agents work. You sleep / eat / live.

### Next morning: back to step 1.

## Parallel work via git worktrees

The mechanic that makes parallel agent work possible without conflicts: **git worktrees**. Each agent works in its own checkout of the repo, on its own branch.

```
# Main worktree (yours, where you do synchronous work)
~/projects/repeat/

# Agent worktrees (spawned automatically)
~/projects/repeat-worktrees/
├── agent-app-engineer-task-042/    # On branch feat/automation-list
├── agent-automation-engineer-tpl-1/ # On branch feat/email-triage-template
└── agent-qa-engineer-tests/         # On branch test/edge-cases
```

Each worktree is a full copy that can be built/tested independently. Conflicts are detected when PRs merge, not during work.

The `/parallel-tasks` command suggests which tasks can run in parallel based on file overlap. Two agents working on the same file = conflict. Two agents working on different files = safe.

### Known failure mode: worktree leaks

The isolation pattern leaks. A subagent dispatched with `isolation: worktree` is *supposed* to confine all reads, writes, and commits to its own worktree directory — but in practice tools sometimes resolve paths against the main checkout instead, producing two leak shapes:

- **Working-tree leak**: files appear as modified/untracked in main's working tree during the agent's session, even though the agent thinks it is working in its worktree. Hypothesis: persistent `cd` in a Bash session plus a later tool resolving a relative path against the original cwd.
- **Direct-commit leak**: more severe — the agent's `git commit` lands a new commit on `main` (instead of on its `worktree-agent-*` branch). The merge may still absorb it cleanly, but the isolation contract is broken and a less-fortunate diff would have caused conflicts or lost work.

Incidents to date:

- **TASK-021 (deploy orchestrator)** — working-tree leak: `package.json` + `pnpm-lock.yaml` modifications appeared in main during the agent's `pnpm install`. Stashed before merge.
- **TASK-022 (template selection form UI)** — working-tree leak recurrence, plus a stray `.claire/worktrees/agent-XXX/apps/web/tests/setup.ts` directory (typo of `.claude`, "placeholder" content) materialised in main.
- **TASK-023 (automation detail / activate)** — working-tree leak AND first direct-commit leak: `d3ff864 chore: mark TASK-023 as review + document sonner` landed on `main` instead of the task branch.
- **TASK-026 (AI intent parser landing)** — fourth occurrence: direct-commit leak `784b85d chore(TASK-026): mark task as review, add eval blocker note` on main. Contributing factor: the worktree had been branched from a stale base that did not yet contain the task spec file, so the agent's "edit" of the spec resolved to main.

What the orchestrator must do post-dispatch (see `.claude/agents/team-lead.md` → `## Worktree isolation — verify after every dispatch` for the canonical checklist):

- Run `git status` on the main checkout after every subagent dispatch returns. Any unexpected modified/untracked files = a working-tree leak; quarantine via `git stash push <paths> -m "leak-from-<task>"` before merging the worktree branch, then drop the stash after merge (the worktree branch carries the proper version).
- Inspect `git log --oneline main..main@{1}` — any new commits on main authored by the subagent are direct-commit leaks; flag immediately.
- Branch worktrees from the latest main HEAD, not from a stale base — stale bases force agents to "edit" files that don't exist in their branch, increasing leak risk.

What the executing agent must do at start (see `## Worktree entry contract` in `.claude/agents/app-engineer.md` and `.claude/agents/automation-engineer.md`):

- First action: `cd "<absolute worktree path>" && pwd` and confirm the output matches the expected worktree path. If it doesn't, stop and report.
- Never use `/Volumes/ProjectData/repeat/` directly in any tool call — that path points at the main checkout. Use paths relative to the worktree root, or absolute paths prefixed with the worktree path.
- Before any `git commit`, run `git rev-parse --show-toplevel` and verify it matches the expected worktree path.

## The backlog system

Tasks are markdown files with YAML frontmatter, stored in tier-specific folders.

### Task file format

```markdown
---
id: TASK-042
title: Build the automation list page
tier: 2
agent: app-engineer
status: ready  # ready | in-progress | review | done | blocked
estimated_hours: 3
dependencies: []  # other task IDs that must be done first
files:           # files this task touches (for parallel-work detection)
  - apps/web/app/(app)/automatiseringen/page.tsx
  - apps/web/components/automations/AutomationList.tsx
created: 2026-05-20
---

# Task: Build the automation list page

## Goal

Show authenticated users a list of their automations with status, last run, and quick actions.

## Acceptance criteria

- [ ] Page renders at `/automatiseringen` for authenticated users
- [ ] Shows all automations for the current user (multi-tenant filter)
- [ ] Each row shows: name, template type, status (Actief/Gepauzeerd/Probleem), last run timestamp
- [ ] Each row has actions: View details, Pause/Resume, Delete (with confirmation)
- [ ] Empty state: "Nog geen automatiseringen. Klik hieronder om er een te maken."
- [ ] Page is server-rendered (RSC)
- [ ] Uses i18n.ts for all Dutch strings
- [ ] Mobile-responsive

## Implementation notes

- Database query: see schema in `apps/web/lib/db/schema.ts` (automations table)
- Design reference: `docs/05-user-flows.md` section "Dashboard"
- Components to create:
  - `AutomationList.tsx` (container, RSC)
  - `AutomationRow.tsx` (single row, RSC)
  - `AutomationActions.tsx` (action buttons, client component)

## Out of scope

- Editing automations (separate task)
- Filtering/sorting (post-PoC)
- Bulk actions (post-PoC)

## Definition of done

- [ ] Code committed
- [ ] Tests added (at least: empty state, single row, multiple rows)
- [ ] Manual check: page works on dev server
- [ ] Review-agent approval
```

### Task lifecycle

```
backlog/tier-N-xxx/TASK-042.md (ready)
        ↓ agent picks up
backlog/tier-N-xxx/TASK-042.md (in-progress) → branch: feat/TASK-042
        ↓ agent finishes
PR created, review-agent reviews
        ↓ if approved
backlog/done/TASK-042.md (done) + review notes
        ↓ if changes requested
backlog/tier-N-xxx/TASK-042.md (in-progress) → revisions
        ↓ if blocked
backlog/blockers/TASK-042-blocker.md (needs founder)
```

## How agents pick up tasks

When an agent is spawned (via `/night-shift` or `/parallel-tasks`), it:

1. Reads `backlog/tier-N-xxx/` for tasks with `status: ready` and matching `agent:` frontmatter
2. Picks the first one with no unresolved dependencies
3. Updates status to `in-progress`
4. Creates worktree + branch
5. Reads task file fully
6. Reads referenced docs
7. Executes
8. Creates PR
9. Updates status to `review`
10. Either picks next task (if more remain and time allows) or stops

The `review-agent` watches for `status: review` and reviews automatically.

## When agents get stuck (the blocker protocol)

If an agent encounters something it can't resolve:

```markdown
# blockers/2026-05-20-14-30-TASK-042.md

---
task: TASK-042
agent: app-engineer
created: 2026-05-20T14:30:00Z
priority: medium  # low | medium | high | critical
---

# Blocker: How should we handle deleted automations in the list?

## What I was doing
Implementing the automation list page (TASK-042).

## What blocked me
The acceptance criteria don't specify whether soft-deleted automations should appear in the list (greyed out) or be filtered out entirely.

## Options I see
1. Filter out soft-deleted entirely (simpler, matches typical UX)
2. Show greyed out with "Hersteld" action available (more flexibility)
3. Show in a separate "Verwijderd" tab (most complete)

## What I recommend
Option 1 for PoC. Soft-deleted automations can be restored from a future settings page if needed. Keeping list clean is more important than restore-from-list capability.

## What I did in the meantime
Moved to TASK-043 (also assigned to me).
```

The agent leaves the blocker, picks up the next task, and continues. You handle blockers in your `/morning-standup` ritual.

## CI as the safety net

Every commit by every agent goes through CI before it can be merged:

- TypeScript typecheck
- ESLint
- Unit + integration tests
- Build success (catches import errors, etc.)

If CI fails: PR can't merge. Agent must fix.

This catches 80% of "agent did something weird" in an automated way. The review-agent catches another 15%. You catch the last 5%.

## Token budget management

Realistic token consumption (per agent per hour of active work):

| Agent | Tokens/hour | Why |
|---|---|---|
| product-architect | 50-100k | Reads docs, light code |
| app-engineer | 200-500k | Lots of code generation + reading |
| automation-engineer | 200-400k | Code + prompt iteration |
| ux-designer | 50-150k | Mostly text |
| devops-engineer | 100-200k | Config files, scripts |
| qa-engineer | 150-300k | Reading code + writing tests |
| review-agent | 50-150k | Reading PRs |

**Estimate for "real day"** (you + 3 parallel agents active 8 hours):
- ~2-3 million tokens/day
- At Claude pricing: roughly €15-50/day
- Monthly: €450-1500

**Mitigations**:
- Use Claude Code Max ($100-200/mo) instead of per-token
- Be selective on agent context — don't load whole codebase if not needed
- Use Haiku for simple tasks
- Clear context aggressively (`/compact` or `/clear`)

## Anti-patterns (things that look productive but aren't)

### ❌ "Just let it run"

Spawning an agent with "build the rest of the feature" and walking away. Without specific acceptance criteria, the agent guesses. Guesses cumulate. Five hours later you have to throw it away.

**Fix**: invest 15 minutes writing a specific task file before starting any autonomous work.

### ❌ "Review later"

Letting PRs pile up unreviewed. Each subsequent agent's work builds on what came before — if foundation is bad, everything above is bad.

**Fix**: enforce that PRs are reviewed within 24h, blockers acknowledged at start of next session.

### ❌ "All agents on the same task"

Spawning 3 agents to "help on the same feature." They overlap, conflict, duplicate.

**Fix**: one task = one agent. Parallelism is across different tasks, not within tasks.

### ❌ "Tier shift up"

Treating a Tier 3 task as Tier 2 because you're tired of decisions. The agent makes the decision based on guess. You inherit the consequences.

**Fix**: if you're tired, do a Tier 1 task synchronously, or stop. Don't push real decisions to agents.

### ❌ "Context bloat"

Keeping massive context windows in agent sessions. Costs more, performs worse.

**Fix**: each agent reads only what it needs for its current task. Use `Read` strategically.

## The dashboard (your own visibility)

You'll want to see at a glance:

1. **What's done this week** — `backlog/done/` count + summary
2. **What's blocking** — `backlog/blockers/` content
3. **What's in flight** — tasks with `status: in-progress`
4. **What's ready for review** — tasks with `status: review`
5. **Where we are on roadmap** — `docs/06-12-week-roadmap.md` progress

`/progress` command summarizes all of this.

## Maintenance of the work model

Review this document every Friday for 5 minutes:
- Are agents getting stuck on the same kind of blocker repeatedly? → Improve task specs
- Are blockers piling up? → Allocate more Tier 3 time
- Are reviews taking too long? → Tune review-agent prompt or batch reviews
- Are you hitting token limits? → Optimize agent contexts

This is the only meta-work that pays for itself.

## Summary

**The pact you're making**:
- You invest 15-30 min per task writing specific specs.
- Agents invest 2-8 hours executing.
- You invest 10-15 min reviewing.
- Net: 10x leverage on your time, IF you keep specs sharp.

**The pact you're NOT making**:
- "I sleep, the project builds itself" — never works.
- "I describe vaguely, agents figure it out" — produces vague work.
- "Quality emerges from quantity" — produces a mess.

Sharp specs in, working code out. Now read `docs/01-quickstart.md` for the practical day-1 setup.
