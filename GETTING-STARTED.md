# Getting Started — Repeat

> First-read file. After this you're productive in 15 minutes.

## What you have

A complete project scaffold for building **Repeat** — a no-code automation platform for non-technical Dutch SMBs.

Inside:
- **Strategic foundation**: product spec, 12-week roadmap, working model
- **7-agent team**: specialized Claude Code subagents for different parts of the build
- **8 slash commands**: shortcuts for the daily work cycle
- **Backlog system**: structured task management that enables parallel agent work
- **Tech-stack decisions**: ready to start coding day 1

This is **NOT** a running app yet. It's the workshop and blueprints. The agents and you build the actual app from here.

## Prerequisites

- **Node.js** 20+ (`node --version`)
- **Git** (`git --version`)
- **Claude Code** subscription (Pro minimum, Max recommended for serious work)
- **Docker** + **Docker Compose** (for running n8n locally and later in prod)
- A terminal you're comfortable with (Bash, zsh, PowerShell)
- Recommended: VS Code or Cursor as editor

## Install Claude Code

```bash
npm install -g @anthropic-ai/claude-code
claude login
```

Follow OAuth → Anthropic account. Verify with `claude --version`.

## First steps

### 1. Unzip + enter directory

```bash
unzip repeat.zip
cd repeat
```

### 2. Initialize git

```bash
git init
git add .
git commit -m "Initial Repeat scaffold"
```

(Optional: push to a private GitHub/GitLab repo.)

### 3. Start Claude Code

```bash
claude
```

Claude Code will automatically read:
- `CLAUDE.md` — master context
- All `.claude/agents/*.md` — agent definitions
- All `.claude/commands/*.md` — slash commands
- `.claude/settings.json` — permissions

### 4. First conversation

Try this prompt:

```
Lees CLAUDE.md, docs/00-product-spec.md, docs/07-working-with-agents.md
en docs/06-12-week-roadmap.md. Geef me daarna een korte samenvatting van:
1. Wat Repeat is
2. Hoe het werkmodel werkt
3. Wat week 1 prioriteiten zijn

Daarna: laten we de eerste backlog-tasks voor week 1 aanmaken via de
product-architect.
```

This kicks off the actual build.

## The daily cycle (after week 1 setup)

### Start of session

```
> /morning-standup
```

Shows: what was done since last session, blockers, today's recommended focus.

### During work

Work on Tier 3 (synchronous) tasks yourself.
Spawn parallel agents for Tier 2 tasks via `/parallel-tasks`.
Background agents handle Tier 1 tasks.

### Before stepping away

```
> /night-shift
```

Queues Tier 1 + Tier 2 tasks for autonomous overnight work.

## Critical files to know

| File | Why |
|---|---|
| `CLAUDE.md` | Always-in-context — your project's north star |
| `docs/00-product-spec.md` | What we're building, scope discipline |
| `docs/06-12-week-roadmap.md` | Week-by-week milestones |
| `docs/07-working-with-agents.md` | THE work model — read fully once |
| `backlog/` | All current and historical tasks |

## The 7 agents — when to use which

| Agent | When |
|---|---|
| `product-architect` | Architecture, scope, breaking features into tasks |
| `app-engineer` | Next.js code (frontend + backend) |
| `automation-engineer` | n8n + AI + workflow templates |
| `ux-designer` | Dutch copy, user flows, design |
| `devops-engineer` | Hetzner, Docker, deployment |
| `qa-engineer` | Tests, edge cases, demo prep |
| `review-agent` | Auto-invoked to review other agents' work |

Claude Code routes automatically based on agent descriptions. You can also call explicitly:

```
> Use the automation-engineer to design the e-mailtriage template structure.
```

## Pre-launch checklist (do these in week 1)

- [ ] **Verify n8n licensing for embedded commercial use** — see `docs/research/n8n-licensing.md`
- [ ] Register domain (repeat.app preferred, alternatives ready)
- [ ] Set up Claude Code Max subscription (for token budget)
- [ ] Create GitHub repo (private)
- [ ] Hetzner Cloud account opened
- [ ] Anthropic API account + Bedrock access (or set up AWS Bedrock for prod)

## Week 1 starter tasks

After your first standup, here's likely the prioritized list:

**Tier 3 (you decide)**:
- Confirm domain name choice
- Decide on color palette (deep teal vs warm orange — see `ux-designer.md`)
- Verify n8n licensing question

**Tier 2 (semi-autonomous)**:
- `app-engineer`: scaffold Next.js app with strict TypeScript, Tailwind, shadcn/ui
- `app-engineer`: initial database schema (users, automations, runs)
- `devops-engineer`: local Docker Compose for postgres + redis + n8n
- `ux-designer`: landing page v1 copy in Dutch

**Tier 1 (autonomous)**:
- Set up CI pipeline (lint, typecheck)
- Generate initial Drizzle migrations
- Set up Vitest config

## Token budget reality

With this work model, expect:

- **Pro plan ($20/mo)**: Will run out by mid-week. Don't try.
- **Max 5x plan ($100/mo)**: Solo founder, modest parallel work — workable
- **Max 20x plan ($200/mo)**: Solo founder with serious parallel agents — recommended

Plus expect €50–€200/mo Anthropic API directly for n8n's AI calls in production testing.

**Total monthly during build**: €200–€500.

## When things break

- **Agent confused?** Check the agent's `.md` file in `.claude/agents/`. Make sure it has current context.
- **Tasks not picking up?** Verify task file has correct `status: ready` and `agent: [name]`.
- **CI failing?** First check is always: `npm run typecheck && npm run lint && npm test` locally.
- **n8n acting up?** Check Docker logs (`docker compose logs n8n`).

## Update cadence

- `CLAUDE.md`: review weekly
- `docs/00-product-spec.md`: update end-of-month
- `docs/06-12-week-roadmap.md`: update weekly during `/progress`

## Don't forget

You're building a **PoC**, not a polished product. Cut, cut, cut. A working demo in 3 months > a polished half-product in 6 months. The PoC validates the concept; commercial polish comes after.

Goedeluck. Bouw iets dat lokale MKB écht helpt.
