---
description: Show current status against 12-week roadmap
allowed-tools: Read, Glob, Grep
---

# Progress Report

Show concise status against `docs/06-12-week-roadmap.md`.

## Steps

### 1. Calculate current week

Project start date is in `CLAUDE.md` (last updated field). Calculate which week of the 12-week roadmap we're in.

### 2. Read roadmap for current week

Pull this week's planned items from `docs/06-12-week-roadmap.md`.

### 3. Check completion

For each planned item, check `backlog/done/` to see what's completed.

### 4. Generate report

```markdown
## Repeat — Week N of 12

**Phase**: 1 (Foundation) | 2 (Core product) | 3 (Demo-ready)

### This week's planned items
- [x] Item 1 — done [TASK-ID]
- [x] Item 2 — done [TASK-ID]
- [ ] Item 3 — in progress (50%)
- [ ] Item 4 — not started

### Velocity check
- Tasks completed this week: N
- Tasks slipped from previous weeks: M
- Active blockers: K

### Overall status
**On track** / **Slightly behind** / **Significantly behind** / **Ahead**

[1-sentence explanation]

### Recommendation
- [If behind] Suggested scope cut: [specific item]
- [If on track] Continue current pace
- [If ahead] Suggested bonus: [from "if ahead" list in roadmap]

### Phase milestone progress
- End of Phase 1 (week 4): [N/M] critical items done
- Next demo target: [date]
```

### 5. Flag concerns

If 2+ weeks behind: explicitly flag and suggest scope cuts.
If blockers > 3: suggest founder address blockers as priority.
If no commits in past 48h: ask if the project needs attention.

## Output style

- Markdown report, scannable in 30 seconds
- Honest assessment — don't sugar-coat slips
- Concrete next-action recommendation at end
