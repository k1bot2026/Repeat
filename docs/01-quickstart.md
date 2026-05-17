# Quickstart — Werken in dit repo

> Hoe je echt productief wordt vanaf dag 1.

## Eerste sessie ooit

```bash
cd repeat
claude
```

Eerste prompt om project te kalibreren:

```
Lees CLAUDE.md, docs/00-product-spec.md, docs/06-12-week-roadmap.md,
en docs/07-working-with-agents.md.

Geef me daarna:
1. Een 5-zin samenvatting van Repeat
2. Het werkmodel in 3 zinnen
3. Wat we deze week (week 1) moeten doen

Daarna: laten we de eerste backlog-tasks aanmaken via product-architect.
```

Claude leest, vat samen, en de `product-architect` agent maakt de eerste tasks aan in `backlog/tier-2-semi-autonomous/`.

## Daily rhythm

### Start van dagsessie (10 min)

```
> /morning-standup
```

Je krijgt:
- Wat is er gedaan sinds laatste sessie
- Blockers die je aandacht nodig hebben
- Tasks in flight + ready
- Roadmap-stand voor deze week
- Voorstel voor vandaag (Tier 3 sync + Tier 1/2 parallel)

Beantwoord met "ga" of pas aan.

### Tijdens werk

**Synchronoon (Tier 3)**: Werk samen met Claude aan beslissingen en debugging.

**Parallel (Tier 2)**: Als je Tier 2 wilt parallel laten lopen:

```
> /parallel-tasks
```

Claude stelt 3-5 niet-conflicterende tasks voor. Confirm met "ga" om ze parallel te starten.

**Background (Tier 1)**: Bij periodes waar je niets specifieks doet, kan een Tier 1 agent doorlopen.

### Einde sessie (5-10 min)

```
> /night-shift
```

Stelt voor welke Tier 1/2 tasks veilig 's nachts kunnen lopen. Confirm met "ga" en stap weg.

## Veel-voorkomende prompts

### "Plan a new feature"

```
> Use the product-architect to break down the feature: [omschrijving in NL].
  Maak tasks aan in de juiste backlog directories.
```

### "Build a template"

```
> /template email-triage
```

Of als de structuur al staat:

```
> Use the automation-engineer to implement TASK-XXX.
```

### "Review what an agent did"

```
> Use the review-agent to review the latest commit / PR / changes
  in [path]. Check tegen acceptance criteria van TASK-XXX.
```

### "Stuck on something"

```
> Help me debug: [omschrijving]. Loop het systematisch door.
  Begin met checken van [hypothese].
```

### "Demo readiness"

```
> /demo-check
```

### "Week update"

```
> /progress
```

## Git workflow (via worktrees voor parallel werk)

### Hoofdwerkdirectory

```bash
cd ~/projects/repeat        # always work here for your synchronous Tier 3 work
```

### Agent worktrees (parallel)

Claude Code maakt automatisch worktrees aan voor parallel werk:

```bash
~/projects/repeat-worktrees/
├── agent-app-engineer-TASK-042/    # On branch feat/automation-list
├── agent-automation-engineer-TPL-1/ # On branch feat/email-triage-template
└── agent-qa-engineer-tests/         # On branch test/edge-cases
```

Elke worktree = eigen sandbox. Geen conflicten tijdens werk; conflicten worden gedetecteerd bij PR-merge.

### Branch-naamgeving

- `feat/[task-id]-[short-desc]` — features
- `fix/[short-desc]` — bug fixes
- `refactor/[short-desc]` — refactoring
- `test/[short-desc]` — test-only changes
- `docs/[short-desc]` — documentation
- `infra/[short-desc]` — infrastructure

### Commit messages

Conventional commits:

```
<type>(<scope>): <description> [TASK-ID]

feat(automations): add automation list page [TASK-042]
fix(auth): handle expired session correctly [TASK-038]
docs(arch): update tech stack with bedrock decision
test(templates): add edge cases for email-triage [TASK-051]
```

## Code review flow

```
1. Agent finishes Tier 2 task → commits to its branch
2. Agent opens PR (or you do, via `gh pr create`)
3. review-agent automatically reviews against task AC
4. review-agent posts verdict: APPROVE / APPROVE-WITH-NOTES / REQUEST-CHANGES / BLOCK
5. If APPROVE: you merge (or auto-merge if CI green)
6. If REQUEST-CHANGES: original agent revises
7. If BLOCK: you investigate
```

You only manually review when review-agent flags something.

## Quality gates (automatic)

Every commit goes through CI:
- `npm run typecheck` — must pass
- `npm run lint` — must pass
- `npm test` — must pass
- `npm run build` — must succeed

If any fail: PR cannot merge. Agent must fix.

## When you're stuck

### Code is mysteriously broken

```
> Run `npm run typecheck` and `npm test`. Show me the errors.
  Then: investigate the most recent commits for what might have caused this.
```

### Agent is making bad decisions

Probably: task spec was too vague. Update the task file with more acceptance criteria, more constraints, more files specified. Re-spawn.

### Tokens running out fast

Check: are agents loading more context than they need? Run `/compact` to summarize current chat. Consider:
- Smaller, focused tasks (less context per task)
- More precise file references
- Subagents instead of one giant context

### Roadmap slipping

```
> /progress
```

If significantly behind: invoke `product-architect` for scope reduction proposal.

## Anti-patterns

❌ **Vague prompts to agents**: "Build the automation feature" → agent guesses → bad work
✅ **Specific tasks**: "Implement TASK-042 per its acceptance criteria"

❌ **Skipping morning standup**: lose context of what happened, lose focus
✅ **5 min standup**: always start there

❌ **One mega-PR with 10 features**: impossible to review
✅ **One task = one PR**: small, reviewable

❌ **Building features outside roadmap**: scope creep kills 3-month PoC
✅ **Check roadmap first**: if not there, escalate before building

## Cheat sheet

| Want to... | Run... |
|---|---|
| Start day | `/morning-standup` |
| End day | `/night-shift` |
| Add a feature | `/feature [name]` |
| Add a template | `/template [name]` |
| See progress | `/progress` |
| Check demo readiness | `/demo-check` |
| Get parallel tasks | `/parallel-tasks` |
| Log a blocker | `/blocker [desc]` |
| Force-spawn specific agent | `> Use the [agent-name] to ...` |

## Update this file

If you find yourself doing the same thing repeatedly, document it here. This is your operational manual.
