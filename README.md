# Repeat

**Automatiseer wat herhaalt. Zonder IT'er.**

A no-code automation platform for non-technical small business users in the Netherlands. Users describe in plain Dutch what repetitive task they want automated, and Repeat sets it up, runs it, and maintains it. Under the hood: n8n. To the user: invisible.

---

## Status

🚧 **PoC phase** (months 1–3 of build)

Target: working demo-able product by end of week 12.

## Quick start (for the founder)

```bash
cd repeat
claude
```

Then in Claude Code:

```
> /morning-standup
```

Or first session:

```
> Lees CLAUDE.md, docs/00-product-spec.md, docs/07-working-with-agents.md en docs/06-12-week-roadmap.md en geef me een overzicht. Wat zijn de eerste tasks voor week 1?
```

## Repository structure

```
repeat/
├── CLAUDE.md                  # Master context — Claude Code reads automatically
├── README.md                  # This file
├── GETTING-STARTED.md         # First-time setup instructions
├── .claude/                   # Claude Code configuration
│   ├── agents/                # 7 specialized subagents
│   ├── commands/              # Slash commands for day cycle
│   └── settings.json
├── docs/                      # Product + technical documentation
│   ├── 00-product-spec.md     # The product blueprint
│   ├── 01-quickstart.md       # How to work in this repo
│   ├── 02-architecture.md     # Technical architecture
│   ├── 03-tech-stack.md       # Tech choices + rationale
│   ├── 04-template-specs.md   # The 5 pilot templates spec
│   ├── 05-user-flows.md       # Onboarding + daily use flows
│   ├── 06-12-week-roadmap.md  # Week-by-week milestones
│   ├── 07-working-with-agents.md  # THE work model
│   ├── 08-compliance.md       # AI Act + GDPR basics
│   └── research/              # Source research
├── backlog/                   # Agent-readable task list
│   ├── tier-1-autonomous/     # Overnight-safe tasks
│   ├── tier-2-semi-autonomous/# 1-3h tasks
│   ├── tier-3-synchronous/    # Needs founder
│   ├── blockers/              # Agents leave questions here
│   └── done/                  # Completed tasks log
├── apps/
│   ├── web/                   # Next.js app
│   ├── workers/               # Background workers
│   └── n8n-config/            # n8n setup
├── packages/                  # Shared code
├── templates/                 # The 5 workflow templates
├── prompts/                   # AI prompts
├── infrastructure/            # Docker, Hetzner setup
├── scripts/                   # Ops scripts
├── tests/                     # Test setup
└── content/                   # Marketing assets (later)
```

## The 7-agent team

| Agent | Role |
|---|---|
| product-architect | Scope, architecture, task breakdown |
| app-engineer | Next.js + TypeScript + database |
| automation-engineer | n8n integration + AI + templates |
| ux-designer | Dutch copy + flows + design system |
| devops-engineer | Hetzner, Docker, n8n hosting |
| qa-engineer | Tests, edge cases, demo prep |
| review-agent | Reviews PRs from other agents |

## The work model (briefly)

Three tiers of work:
- **Tier 1** — autonomous (overnight-safe): mechanical tasks with objective success criteria
- **Tier 2** — semi-autonomous (1–3h): clear specs but needs inhoudelijke choices
- **Tier 3** — synchronous: requires founder judgment

Daily cycle: `/morning-standup` → parallel agent work + Tier 3 sync → `/night-shift` to queue overnight work.

See `docs/07-working-with-agents.md` for the full model.

## Tech stack (PoC)

| Layer | Choice |
|---|---|
| Web app | Next.js 15 + TypeScript |
| Database | PostgreSQL 16 + Drizzle ORM |
| Auth | Better Auth |
| Workflow engine | **n8n self-hosted** |
| LLM | Claude Sonnet 4.5 (Bedrock Frankfurt) |
| Styling | Tailwind + shadcn/ui |
| Hosting | Hetzner Cloud (Falkenstein DE) |

## License

This repository is private. Not for redistribution.

## Contact

Founder — see git config for current contact.
