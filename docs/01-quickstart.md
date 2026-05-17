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

## Dev environment setup (eerste keer)

Voor je code kunt draaien, één keer doen:

### 1. Dependencies installeren

```bash
pnpm install
```

Vereist `pnpm 10+` en `node 20+`. Monorepo bevat `apps/web` (Next.js) en `packages/` (gedeelde libs, nog grotendeels leeg).

### 2. Environment variables

```bash
cp .env.example .env.local
```

Vul in `.env.local` minimaal in:

- `SESSION_SECRET` — genereer: `openssl rand -base64 32`
- `ENCRYPTION_KEY` — idem `openssl rand -base64 32` (voor encrypted OAuth tokens, AES-256-GCM, TASK-014)
- `DATABASE_URL` — laat default voor lokaal: `postgresql://repeat:repeat_dev_password@localhost:5432/repeat`
- `N8N_API_URL` + `N8N_API_KEY` — alleen nodig zodra je n8n lokaal draait; env validation kent een build-fallback voor de PoC scaffold
- `AWS_REGION=eu-central-1` + `AWS_ACCESS_KEY_ID` + `AWS_SECRET_ACCESS_KEY` — alleen nodig wanneer je AI-werk doet (TASK-008+). Frankfurt voor EU-residentie.
- `GOOGLE_CLIENT_ID` + `GOOGLE_CLIENT_SECRET` — alleen voor sign-in + Gmail OAuth (TASK-012 / TASK-014); zie sectie "Google OAuth setup" hieronder
- `INTERNAL_API_TOKEN` — shared secret tussen onze app en n8n workflows (TASK-019); `openssl rand -hex 32`

### 3. PostgreSQL via Docker

```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d postgres
```

Wacht ~3 seconden. Daarna migrations toepassen:

```bash
pnpm --filter web db:migrate
```

Verifieer (handig na elke schema-wijziging):

```bash
docker compose -f infrastructure/docker/docker-compose.yml exec postgres psql -U repeat -d repeat -c '\dt'
```

Verwacht na TASK-011: 4 tabellen (`automations`, `runs`, `connections`, `audit_logs`). Better Auth voegt `users`/`sessions`/`accounts`/`verifications` toe zodra TASK-012 gemerged is.

### 4. Dev server

```bash
pnpm --filter web dev
```

Open http://localhost:3000 — homepage met "Repeat" + tagline rendert binnen ~8s.

### 5. Google OAuth setup (later, voor TASK-012 / TASK-014)

1. Ga naar https://console.cloud.google.com/
2. Maak nieuw project ("Repeat Dev")
3. APIs & Services → Credentials → Create OAuth 2.0 Client ID
4. Application type: Web application
5. Authorized redirect URIs:
   - Sign-in: `http://localhost:3000/api/auth/callback/google`
   - Gmail OAuth: `http://localhost:3000/api/oauth/gmail/callback`
6. Kopieer Client ID + Secret naar `.env.local`
7. Voor Gmail-templates: APIs & Services → Library → enable "Gmail API"

### 6. AWS Bedrock setup (later, voor TASK-008)

1. AWS Console → eu-central-1 (Frankfurt — EU-residentie vereist)
2. Bedrock → Model access → request access voor `anthropic.claude-sonnet-4-5-*` en `anthropic.claude-haiku-4-5-*`
3. IAM → create user "repeat-bedrock-dev" met policy `AmazonBedrockFullAccess` (PoC; tighten post-PoC)
4. Maak access keys aan → kopieer naar `.env.local`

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
.claude/worktrees/                                   # in-repo, gitignored
├── agent-<harness-generated-id>/                    # branch: worktree-agent-<id>
└── ...
```

Elke worktree = eigen sandbox met een eigen branch. Geen conflicten tijdens werk; conflicten worden gedetecteerd bij merge naar `main`. De harness creëert worktrees automatisch wanneer een agent met `isolation: worktree` gedispatched wordt — jij hoeft niet handmatig `git worktree` te draaien.

Worktrees blijven na agent-completion staan (om partial werk te kunnen salvagen bij stalls). Cleanup is `git worktree remove -f -f <path> && git branch -d worktree-agent-<id>` — door team-lead automatisch gedaan na merge.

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
- `pnpm typecheck` — must pass
- `pnpm lint` — must pass
- `pnpm test` — must pass
- `pnpm build` — must succeed

If any fail: PR cannot merge. Agent must fix.

## When you're stuck

### Code is mysteriously broken

```
> Run `pnpm typecheck` and `npm test`. Show me the errors.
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
