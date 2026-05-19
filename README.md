<p align="center">
  <h1 align="center">Repeat</h1>
  <p align="center"><strong>Automatiseer wat herhaalt. Zonder IT'er.</strong></p>
  <p align="center">
    A no-code automation platform for Dutch small businesses.
  </p>
</p>

<p align="center">
  <a href="#"><img src="https://img.shields.io/badge/status-proof_of_concept-orange" alt="Status: PoC"></a>
  <a href="#"><img src="https://img.shields.io/badge/Next.js-15-black?logo=next.js" alt="Next.js 15"></a>
  <a href="#"><img src="https://img.shields.io/badge/TypeScript-5-blue?logo=typescript" alt="TypeScript"></a>
  <a href="#"><img src="https://img.shields.io/badge/PostgreSQL-16-336791?logo=postgresql&logoColor=white" alt="PostgreSQL 16"></a>
  <a href="#"><img src="https://img.shields.io/badge/AI-Claude_Sonnet_4.5-blueviolet" alt="Claude Sonnet 4.5"></a>
  <a href="#"><img src="https://img.shields.io/badge/hosting-Hetzner_EU-red" alt="Hetzner EU"></a>
  <a href="#"><img src="https://img.shields.io/badge/license-MIT-green" alt="License: MIT"></a>
</p>

---

## The Problem

Small business owners in the Netherlands -- bakeries, print shops, contractors, local retailers -- spend hours every week on repetitive administrative tasks. Sorting email, copying invoice data into spreadsheets, preparing weekly summaries, answering the same customer questions. They know it could be automated. But every tool they find is built for technical users: flowcharts, API keys, JSON configurations. They do not have an IT department. They do not have a developer on staff. They give up.

## The Solution

Repeat lets non-technical business owners describe what they want automated **in plain Dutch**, and handles everything else. No flowcharts. No technical jargon. No code.

A bakery owner in Sittard types: *"Elke maandagochtend wil ik een overzicht van alle nieuwe online bestellingen van afgelopen week."* Repeat picks the right automation template, asks 3-5 clarifying questions in natural Dutch, connects to his email via OAuth, and activates the automation. Every Monday at 8:00, the summary arrives. When something breaks, the error message is in Dutch, not a stack trace.

Under the hood, Repeat uses [n8n](https://n8n.io) (self-hosted) as the workflow execution engine with 400+ integrations. The user never sees it.

## Features

| Feature | Description |
|---|---|
| **Plain-language setup** | Users describe their task in Dutch. AI parses intent and matches to a proven template. |
| **Conversational configuration** | A chat-like interface guides users through setup in 3-5 questions with helpful examples. |
| **5 pilot automation templates** | Email triage, document-to-spreadsheet, weekly summaries, customer FAQ auto-reply, meeting preparation. |
| **OAuth integrations** | Connect Gmail, Outlook, Google Sheets, Google Calendar with one click. |
| **Dashboard** | View active automations, run history, next scheduled execution, and status at a glance. |
| **Dutch-first UX** | All user-facing copy, errors, and notifications in natural Dutch. |
| **EU data residency** | All data stays in the EU. Hosted on Hetzner (Germany), AI via AWS Bedrock (Frankfurt). |
| **Invisible complexity** | Users see "automatiseringen," not workflows. No flowcharts, no JSON, no technical UI. |

## Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Web framework** | Next.js 15 (App Router) + TypeScript | Server-rendered frontend and API routes |
| **Database** | PostgreSQL 16 + Drizzle ORM | Persistent storage with type-safe queries |
| **Authentication** | Better Auth | Email + Google OAuth, session management |
| **Workflow engine** | n8n (self-hosted) | 400+ integrations, hidden behind our abstraction layer |
| **AI -- primary** | Claude Sonnet 4.5 via Bedrock (Frankfurt) | Intent parsing, template matching, content generation |
| **AI -- fast** | Claude Haiku via Bedrock | High-volume classification tasks |
| **Styling** | Tailwind CSS + shadcn/ui | Design system and component library |
| **Job queue** | BullMQ + Redis | Background task processing |
| **Email** | Postmark | Transactional emails and notifications |
| **Hosting** | Hetzner Cloud (Falkenstein, DE) | EU-based cloud infrastructure |

## Architecture Overview

```
[User Browser]
     |
     | HTTPS
     v
[Next.js App -- Hetzner Cloud]
  |-- Frontend (React Server Components + client components)
  |-- API routes
  |-- Better Auth (sessions, OAuth)
  |-- AI SDK (Claude via Bedrock Frankfurt)
  |-- n8n REST client
     |
     | Internal network
     v
[n8n -- self-hosted]
  |-- Workflow execution engine
  |-- Built-in integrations (400+)
  |-- Encrypted credential storage
     |
     v
[PostgreSQL 16]
  |-- App data: users, automations, runs, configuration
  |-- n8n data: workflows, executions, credentials
```

```mermaid
flowchart LR
    A[User describes task\nin Dutch] --> B[Claude AI\nClassification]
    B --> C[n8n Workflow\nGeneration]
    C --> D[Automated\nExecution]
    D --> E[Status\nDashboard]
    E --> A
```

**Key architectural decisions:**

- **Templates over freeform.** AI matches user intent to pre-built, tested templates. Reliability beats magic.
- **n8n hidden entirely.** Users never see the workflow engine. All complexity is abstracted away.
- **Shared PostgreSQL for PoC.** App and n8n share one database instance. Will be separated post-PoC.
- **EU-only data path.** Hetzner (Germany) for hosting, Bedrock (Frankfurt) for AI, no US-routed data.

## The 5 Pilot Templates

| # | Template | What it does |
|---|---|---|
| 1 | **E-mailtriage** | Classifies incoming email (urgent / important / routine / spam), applies labels, sends summary of urgent items |
| 2 | **Documenten naar spreadsheet** | Extracts structured data from invoices (PDF/image) and appends rows to Google Sheets |
| 3 | **Wekelijkse samenvatting** | Gathers data from email/calendar/sheets weekly, summarizes per category, sends a digest |
| 4 | **Klantvraag-auto-antwoord** | Identifies FAQ-type customer questions, auto-replies with high confidence or escalates to human |
| 5 | **Vergaderingvoorbereiding** | Pulls prior emails and documents related to meeting attendees, sends a briefing before each meeting |

## Getting Started

### Prerequisites

- **Node.js** >= 20
- **pnpm** (recommended) or npm
- **Docker** and **Docker Compose** (for PostgreSQL, Redis, n8n locally)
- **Git**

### Local Development Setup

```bash
# Clone the repository
git clone https://github.com/k1bot2026/repeat.git
cd repeat

# Install dependencies
pnpm install

# Start infrastructure (PostgreSQL, Redis, n8n)
docker compose up -d

# Copy environment template and fill in values
cp .env.example .env

# Run database migrations
pnpm db:migrate

# Start the development server
pnpm dev
```

The app runs at `http://localhost:3000`. n8n is accessible internally at `http://localhost:5678`.

### Environment Variables

| Variable | Description | Required |
|---|---|---|
| `DATABASE_URL` | PostgreSQL connection string | Yes |
| `REDIS_URL` | Redis connection string for BullMQ | Yes |
| `N8N_API_URL` | Internal n8n REST API endpoint | Yes |
| `N8N_API_KEY` | n8n API authentication key | Yes |
| `AWS_ACCESS_KEY_ID` | AWS credentials for Bedrock | Yes |
| `AWS_SECRET_ACCESS_KEY` | AWS credentials for Bedrock | Yes |
| `AWS_REGION` | Bedrock region (`eu-central-1`) | Yes |
| `BETTER_AUTH_SECRET` | Session encryption secret | Yes |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID | Yes |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret | Yes |
| `POSTMARK_API_KEY` | Postmark transactional email key | Yes |

## Repository Structure

```
repeat/
|-- apps/
|   |-- web/                   # Next.js application
|   |-- workers/               # BullMQ background workers
|   |-- n8n-config/            # n8n deployment configuration
|-- packages/                  # Shared libraries
|-- templates/                 # Automation template definitions
|-- prompts/                   # AI prompt templates
|-- infrastructure/            # Docker, Hetzner IaC
|-- scripts/                   # Operational scripts
|-- tests/                     # Test configuration and fixtures
|-- docs/                      # Product and technical documentation
|   |-- 00-product-spec.md     # Full product specification
|   |-- 02-architecture.md     # Technical architecture details
|   |-- 03-tech-stack.md       # Technology choices and rationale
|   |-- 04-template-specs.md   # Pilot template specifications
|   |-- 05-user-flows.md       # User journey documentation
|   |-- 06-12-week-roadmap.md  # Week-by-week development plan
|   |-- 08-compliance.md       # GDPR and AI Act compliance
|-- backlog/                   # Task management by tier
```

## Roadmap

### Phase 1: Foundation (Weeks 1--4)

- Project scaffolding, CI/CD, local development environment
- n8n deployment and API integration
- Better Auth setup with email and Google OAuth
- First template (e-mailtriage) working end-to-end
- Conversational configuration interface
- Dashboard with active automations and run history
- **Milestone:** Internal demo -- signup to first running automation

### Phase 2: Core Product (Weeks 5--8)

- Templates 2--4: document extraction, weekly summaries, customer FAQ
- Improved AI intent parsing (80%+ accuracy target)
- Monitoring and observability for running automations
- User-facing automation management (pause, resume, delete)
- Failure notifications in plain Dutch
- **Milestone:** First external users complete onboarding independently

### Phase 3: Demo-Ready (Weeks 9--12)

- Template 5: meeting preparation briefings
- Full polish pass: loading states, empty states, error messages
- Accessibility review
- Landing page with real copy
- Demo script and backup recording
- **Milestone:** Live demos to 5--10 local SMB contacts

### Post-PoC (Planned)

- Stripe integration and pricing tiers
- Multi-user teams per account
- Additional automation templates
- GDPR self-service (data export, account deletion)
- Performance optimization for scale

## Compliance

Repeat is designed with EU regulatory compliance as a baseline:

- **GDPR:** EU data residency (all infrastructure in Germany), consent on signup, DPA-ready
- **AI Act Article 4:** User-facing "How it works" page explaining AI usage
- **AI Act Article 50:** Transparency in the UI when AI is processing user data

See [`docs/08-compliance.md`](docs/08-compliance.md) for full details.

## License

[MIT](LICENSE)

## Author

Built by [k1bot2026](https://github.com/k1bot2026).
