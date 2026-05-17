---
description: End of session ritual — queue Tier 1 + 2 tasks for autonomous work while founder is away
allowed-tools: Read, Glob, Grep, Bash
---

# Night Shift Setup

Run before stepping away (end of day, before bed, before a break of 2+ hours). Goal: maximize productive agent work while founder is unavailable.

## Steps to follow

### 1. Quick status check

In one short paragraph:
- What was accomplished this session?
- Anything left in-progress that needs to finish?
- Any pending PRs that need review-agent action?

### 2. Identify Tier 1 candidates (autonomous, overnight-safe)

Scan `backlog/tier-1-autonomous/` for tasks with `status: ready` and no unresolved dependencies.

For each candidate, verify it meets Tier 1 criteria:
- Objective success criteria (tests, types, lint pass)
- No design or scope decisions needed
- Failure is detectable
- Reasonable scope (fits in 2-4 hour solo run)

List candidates in priority order:

```markdown
## Tier 1 candidates (overnight-safe)

1. **[TASK-ID]** — [title] — agent: [name] — est: [hours]
   Files: [files]
   Why safe: [objective verifiability]

2. ...
```

Recommend top 2-3 to queue.

### 3. Identify Tier 2 candidates (semi-autonomous, 1-3h)

Scan `backlog/tier-2-semi-autonomous/` similarly. These can run while founder is asleep but will need review next morning.

Verify each meets Tier 2 criteria:
- Has clear acceptance criteria (5+ items)
- References a design doc or spec
- Agent's choices are bounded
- Reviewable in 10-15 min

List candidates similarly. Recommend top 1-2 — fewer than Tier 1 because each needs proper review.

### 4. Check for parallel-work conflicts

For the recommended set, check the `files:` frontmatter of each task. Flag if any two tasks touch overlapping files. Agents working on the same files will conflict.

If conflicts: re-prioritize to avoid conflict, or pick alternative tasks.

### 5. Present the plan

```markdown
## Proposed night shift

**Tier 1 (background, autonomous)**:
- [TASK-ID] → [agent]
- [TASK-ID] → [agent]
- [TASK-ID] → [agent]

**Tier 2 (parallel, 1-3h then review)**:
- [TASK-ID] → [agent]
- [TASK-ID] → [agent]

**Review agent**: will continuously review completed work in `backlog/done/`

**Estimated wall-clock time**: ~[X hours] of work, ending around [time]

**Token budget**: ~[N million tokens] estimated (~€[X])

**On wake-up (morning standup will show):**
- Completed tasks → `backlog/done/`
- Blockers → `backlog/blockers/`
- PRs ready for your final approval
```

### 6. Get founder confirmation

End with: "Klinkt dit goed? Zeg 'ga' om de night shift te starten, of pas aan."

If founder confirms:
- For each Tier 1 task: update status to `in-progress`, instruct the relevant agent to begin
- For each Tier 2 task: same
- Spawn review-agent to monitor
- Confirm start with timestamp: "Night shift gestart om [time]. Welterusten."

### 7. If founder pre-empts with "no Tier X tonight"

Respect the constraint. Adjust the plan accordingly. Some nights the founder will want fewer tasks running (e.g., critical issue still pending review). Default to fewer-and-safer when in doubt.

## What you do NOT do

- ❌ Spawn agents without confirmation
- ❌ Queue Tier 3 tasks (those need founder present)
- ❌ Queue tasks with unresolved dependencies
- ❌ Queue more than 5 tasks total (too much to review in morning)
- ❌ Queue tasks that touch the same files as other queued tasks
- ❌ Skip the conflict check — file overlap is the most common autonomous-work failure mode

## Edge cases

**No Tier 1 or 2 tasks ready:**
- Suggest: "Geen tasks ready in de backlog. Wil je nu `/parallel-tasks` runnen om tasks te genereren?" of "Wil je dat product-architect tasks aanmaakt vanuit de roadmap?"

**Too many blockers active:**
- Suggest founder addresses blockers tomorrow before queueing new work
- Don't pile on incomplete work

**Founder seems tired or stressed:**
- Suggest a simpler night (1-2 Tier 1 only, no Tier 2)
- Or: "Wil je vandaag overslaan? Soms is geen werk beter dan slecht werk."

Be honest about the cost-benefit. Some nights, sleeping is more productive than running 5 parallel agents.
