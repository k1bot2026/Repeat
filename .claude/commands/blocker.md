---
argument-hint: [short-description]
description: Log a blocker for founder review
allowed-tools: Read, Write, Bash
---

# Log Blocker

Create a blocker file for founder to review: **$ARGUMENTS**

## Steps

### 1. Gather context

Ask if not clear:
- What task is this blocking?
- Which agent encountered it?
- What's the priority? (low/medium/high/critical)

### 2. Create blocker file

In `backlog/blockers/`, create `[YYYY-MM-DD-HHMM]-[short-desc].md`:

```markdown
---
task: [TASK-ID or 'none']
agent: [agent name]
created: YYYY-MM-DDTHH:MM:SSZ
priority: [low/medium/high/critical]
---

# Blocker: $ARGUMENTS

## What I was doing
[Brief context]

## What blocked me
[The specific issue]

## Options I see
1. ...
2. ...
3. ...

## What I recommend
[Best option with reasoning]

## What I did in the meantime
[Picked up another task / paused / etc.]
```

### 3. Update task status

If a specific task was blocked: update its file to `status: blocked` with a reference to the blocker file.

### 4. Confirm

```markdown
Blocker logged: `backlog/blockers/[filename]`

Will surface in next `/morning-standup` for founder attention.

[If critical]: Founder should be notified immediately, not wait for standup.
```

## Priority guide

- **Critical**: blocks demo, security risk, data loss possibility — interrupt founder
- **High**: blocks multiple downstream tasks, breaks main flow
- **Medium**: blocks one task, workaround exists
- **Low**: nice-to-resolve, doesn't block progress
