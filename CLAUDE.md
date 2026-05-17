# Repeat — Claude Code Project Context

> This file is read automatically at every Claude Code session start. Keep it focused and current.

## What is Repeat?

**Repeat** is a no-code automation platform for non-technical small business users (5–50 employees) in The Netherlands. Users describe in plain language what repetitive task they want automated, and Repeat sets it up, runs it, and maintains it.

**Tagline (working)**: "Automatiseer wat herhaalt. Zonder IT'er."

**Under the hood**: Repeat uses n8n (self-hosted) as the workflow execution engine. Users never see n8n's interface — we wrap it with a clean abstraction layer designed for non-technical users.

## The product in one paragraph

A small bakery owner installs Repeat in his browser. He chats: "Elke maandagochtend wil ik een overzicht van alle nieuwe online bestellingen van afgelopen week, samengevat per categorie." Repeat picks the right template, connects to his e-mail (Gmail OAuth), confirms the details in 3 questions, and the automation runs every Monday at 8AM. He never sees a flowchart, never writes a line of code, never touches n8n. When something breaks, he gets a message in plain Dutch: "Je Gmail-verbinding is verlopen, kun je opnieuw inloggen?"

## Current status

- **Phase**: PoC (Proof of Concept)
- **Target**: Working demo-able product in 3 months
- **Customer**: Lokale MKB Zuid-NL (5–50 medewerkers)
- **Founder**: solo, voltijds beschikbaar, sporadisch verspreid door de dag
- **Approach**: stealth build, demo to 5–10 friendly contacts in month 3

## The 7-agent team

Repeat is built by 7 specialized Claude Code subagents. Routing is mostly automatic based on agent descriptions, but you can invoke explicitly.

| Agent | Role | File |
|---|---|---|
| **product-architect** | Scope guardian, tech decisions, breaking features into tasks | `.claude/agents/product-architect.md` |
| **app-engineer** | Next.js + TypeScript web app (frontend + backend) | `.claude/agents/app-engineer.md` |
| **automation-engineer** | n8n integration, workflow templates, AI orchestration | `.claude/agents/automation-engineer.md` |
| **ux-designer** | Design system, Dutch copy, user flows, error messages | `.claude/agents/ux-designer.md` |
| **devops-engineer** | Hetzner, Docker, n8n hosting, deployment, monitoring | `.claude/agents/devops-engineer.md` |
| **qa-engineer** | Tests, edge cases, demo prep | `.claude/agents/qa-engineer.md` |
| **review-agent** | Reviews PRs from other agents against acceptance criteria | `.claude/agents/review-agent.md` |

## The work model — read this carefully

Repeat is built using a **3-tier autonomous work model** that lets agents work productively while you're not actively present. See `docs/07-working-with-agents.md` for full detail. Quick summary:

- **Tier 1 (autonomous, can run overnight)**: Mechanical tasks with objective success criteria — tests, refactoring, docs generation, dependency updates, lint fixes.
- **Tier 2 (semi-autonomous, 1–3h without check)**: Tasks with clear specs but inhouseinhoudelijke keuzes — building a feature from mockup, implementing a defined API endpoint, creating a template from spec.
- **Tier 3 (synchronous, you present)**: Decisions, ambiguous bugs, scope choices, design judgment calls.

The **backlog** in `backlog/` is organized by tier. Each task has YAML frontmatter that routes it to the right agent and indicates which tier. When you're away, agents work on Tier 1 + Tier 2 tasks. When you're present, you tackle Tier 3 together.

**Daily cycle:**
- Morning (30–45 min): `/morning-standup` — review what was done, plan day, assign tasks
- During the day: Tier 3 work synchronously, agents do Tier 1/2 in parallel
- Evening (30 min): review, commit, `/night-shift` to queue overnight work

## Working principles

1. **Hide n8n entirely from users.** Non-technical users never see flowcharts, JSON, or technical errors. Wrap everything in plain Dutch.
2. **Templates over freeform.** AI matches user intent to existing templates first; freeform "AI builds from scratch" is post-PoC.
3. **Pilot first, breadth later.** 5 templates working perfectly > 20 templates working sometimes.
4. **Dutch for users, English for code.** All UI copy, conversational interface, errors → Dutch. All code, docs, agent instructions, internal logs → English.
5. **EU-data residency by default.** Hetzner (EU), Bedrock (Frankfurt), Azure OpenAI (West Europe). No US-only services for client data.
6. **Demo-quality bar, not enterprise-quality.** PoC is to show the concept works. Optimize for "wow when demoed" over "battle-tested for 1000 users."
7. **Every commit must pass CI.** Lint + typecheck + tests. No exceptions, even for "small changes."
8. **One agent, one branch, one PR.** Agents work in isolation via git worktrees. Merges happen after review.

## Tech stack

| Layer | Choice | Rationale |
|---|---|---|
| Web app | Next.js 15 (App Router) + TypeScript | Industry standard, agents know it well |
| Database | PostgreSQL 16 | Robust, supports vectors via pgvector |
| ORM | Drizzle ORM | Type-safe, lightweight |
| Auth | Better Auth | Modern, OAuth-friendly |
| Workflow engine | n8n self-hosted (latest) | THE choice — see `docs/02-architecture.md` |
| LLM (primary) | Claude Sonnet 4.5 via Bedrock (Frankfurt) | Best reasoning, EU-hosted |
| LLM (cheap/fast) | Claude Haiku 4.5 via Bedrock | High-volume classification |
| Styling | Tailwind CSS + shadcn/ui | Productive, no vendor lock-in |
| Hosting | Hetzner Cloud (Falkenstein DE) | EU, cheap, performant |
| Job queue | BullMQ + Redis | For background tasks (n8n handles workflows themselves) |
| Email | Postmark | Reliable, transactional |

## Repository layout

```
repeat/
├── CLAUDE.md                  ← You are here
├── README.md
├── GETTING-STARTED.md
├── .claude/                   ← Claude Code config
│   ├── agents/                ← 7 specialized subagents
│   ├── commands/              ← Slash commands for day cycle
│   └── settings.json
├── docs/                      ← Product + work model docs
│   ├── 00-product-spec.md     ← The product blueprint
│   ├── 01-quickstart.md       ← How to work in this repo
│   ├── 02-architecture.md     ← Tech architecture
│   ├── 03-tech-stack.md
│   ├── 04-template-specs.md   ← The 5 pilot templates
│   ├── 05-user-flows.md       ← Onboarding, daily use
│   ├── 06-12-week-roadmap.md  ← Week-by-week milestones
│   ├── 07-working-with-agents.md  ← THE work model
│   ├── 08-compliance.md       ← AI Act + GDPR
│   └── research/              ← Source research
├── backlog/                   ← Agent-readable task list
│   ├── README.md              ← How the backlog works
│   ├── tier-1-autonomous/     ← Overnight-safe tasks
│   ├── tier-2-semi-autonomous/← 1-3h tasks
│   ├── tier-3-synchronous/    ← Needs you
│   ├── blockers/              ← Agents leave questions here
│   └── done/                  ← Completed tasks log
├── apps/
│   ├── web/                   ← Next.js app
│   ├── workers/               ← Background workers
│   └── n8n-config/            ← n8n setup
├── packages/                  ← Shared code
├── templates/                 ← The 5 workflow templates
├── prompts/                   ← AI prompts (intent parsing, etc.)
├── infrastructure/            ← Docker, Hetzner setup
├── scripts/                   ← Ops scripts
├── tests/                     ← Test setup
└── content/                   ← Marketing assets (later)
```

## Quick command reference

Run inside Claude Code (`claude` in this dir):

| Command | What it does |
|---|---|
| `/morning-standup` | Review overnight work, plan today, assign tasks |
| `/night-shift` | Queue tasks for overnight autonomous work |
| `/feature [name]` | Scaffold a new feature with branch + task structure |
| `/template [name]` | Scaffold a new workflow template |
| `/progress` | Status against 12-week roadmap |
| `/demo-check` | What's missing for the next demo |
| `/parallel-tasks` | Suggest 3-5 tasks for parallel agent execution |
| `/blocker [issue]` | Log a blocker for your review |

## Things NOT to do

- ❌ Build features outside the 12-week roadmap without `product-architect` sign-off
- ❌ Expose n8n's interface or terminology to users (no "workflows" in UI — call them "automatiseringen")
- ❌ Skip CI checks "just this once" — they exist to keep agents honest
- ❌ Merge to `main` without `review-agent` (or your) approval
- ❌ Add new tech stack dependencies without updating `docs/03-tech-stack.md`
- ❌ Write UI copy in English (always Dutch for user-facing strings)
- ❌ Use consumer LLM APIs (free ChatGPT, free Claude.ai) for client data
- ❌ Work on Tier 1 tasks during synchronous time — that's waste

## Critical pre-launch items (don't forget)

- [ ] **n8n licensing check** — confirm our embedded usage is OK under their license. See `docs/research/n8n-licensing.md`
- [ ] **Domain registration** — repeat.app, repeat.nl, or alternative
- [ ] **Privacy policy + ToS** — needed before first external user
- [ ] **GDPR basis documented** — what data we process and why
- [ ] **First friendly user lined up** — for end-of-month-1 testing

## Update cadence

- This file: review weekly, edit when fundamentals change
- `docs/00-product-spec.md`: update at end of each month, full revision quarterly
- Agent files: edit when an agent consistently misroutes or misses context
- Roadmap: update weekly during `/progress`

---

**Last updated**: 2026-05 (initial scaffold)
**Project owner**: founder
**Phase**: PoC (months 1–3)
**Next milestone**: Month 1 — first template (e-mailtriage) working end-to-end
