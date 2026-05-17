---
description: Start of day ritual — review overnight/last-session work, plan today's focus, assign tasks
allowed-tools: Read, Glob, Grep, Bash
---

# Morning Standup

Run at the start of every work session. Goal: 30-45 minutes from open to "I know what I'm doing today."

## Steps to follow

### 1. Welcome + date

Greet the founder and note today's date and what day of the project this is (week N, day M).

### 2. What was done since last session

Read `backlog/done/` for tasks completed in the last 24-48 hours. Summarize:
- How many tasks completed
- Major features/components built
- Tests added
- Any commits to `main`

Format as a tight bullet list. If review-agent left notes in `backlog/done/REVIEW_LOG.md`, surface anything important.

### 3. Blockers requiring founder attention

Read all files in `backlog/blockers/`. For each:
- Title and which task/agent it came from
- The core question or issue
- Recommended action (if the blocker has one)
- Priority level

Order by priority (critical → high → medium → low).

These are the most important things to address today.

### 4. Tasks in flight

Check `backlog/tier-1-autonomous/`, `backlog/tier-2-semi-autonomous/`, `backlog/tier-3-synchronous/` for tasks with `status: in-progress` or `status: review`.

Report:
- Tasks still running (probably from overnight)
- Tasks awaiting review
- Tasks ready to be picked up

### 5. Current week's roadmap

Read `docs/06-12-week-roadmap.md`. Identify the current week. List:
- What was planned for this week
- What's done vs not done
- Are we on track, behind, or ahead?

### 6. Recommendation for today's focus

Based on the above, suggest:
- **Tier 3 (synchronous) work** for the founder to do today — usually addressing blockers + roadmap items requiring decisions
- **Tier 2 (semi-autonomous) tasks** to spawn for parallel agents
- **Tier 1 (autonomous) tasks** to queue for background

Format suggestion:

```markdown
## Recommended focus today

**You (synchronous, ~3-4 hours)**:
- Resolve blocker [X] from backlog/blockers/
- Decide on [open question Y]
- Pair with [agent] on [task Z] (Tier 3)

**Parallel agents (start now, check after)**:
- [agent A] → [task #ID] — [description]
- [agent B] → [task #ID] — [description]

**Background (Tier 1, can run unattended)**:
- [agent C] → [task #ID] — [description]
```

### 7. Ask for go-ahead

End with: "Klinkt dit als een goed plan voor vandaag? Pas aan waar nodig, of zeg 'ga' om de parallel + background taken te starten."

Wait for founder confirmation before spawning anything.

## Output style

- Tight, scannable, not chatty
- Bullet points over prose
- Bold for things requiring attention
- Use Dutch only in the closing question, English otherwise (internal)
- No emojis

## If first run (no backlog yet)

If `backlog/done/` is empty and there's nothing in flight:
- Skip sections 2-4
- Focus on: "We're at week N of the roadmap. Today's focus should be [first roadmap items]. Want me to create the initial backlog tasks for this week?"
- If yes: invoke `product-architect` to break the week's roadmap items into backlog tasks
