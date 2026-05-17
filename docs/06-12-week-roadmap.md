# 12-Week Roadmap

> Week-by-week plan to demo-able PoC. Updated weekly during `/progress` ritual.

## Phase overview

| Phase | Weeks | Theme |
|---|---|---|
| **Phase 1: Foundation** | 1-4 | Infrastructure + first template working end-to-end |
| **Phase 2: Core product** | 5-8 | More templates + onboarding polish |
| **Phase 3: Demo-ready** | 9-12 | Final templates + demo prep + first external users |

## Phase 1: Foundation (Weeks 1-4)

### Week 1 — Setup + decisions

**Theme**: Get everything ready to build, validate critical assumptions.

**Critical items (do these FIRST):**
- [ ] **Verify n8n licensing** for our embedded use (`docs/research/n8n-licensing.md`)
- [ ] Register domain (repeat.app or alternative)
- [ ] Set up GitHub repository (private)
- [ ] Configure Claude Code Max subscription
- [ ] Provision first Hetzner VPS (CX22 for dev, CX32 later for prod)

**Build:**
- [ ] Next.js app scaffolded with TypeScript + Tailwind + shadcn/ui
- [ ] Database schema v1 (users, automations, runs)
- [ ] Better Auth set up with email + Google OAuth
- [ ] Postgres + Redis in Docker locally
- [ ] CI pipeline (lint, typecheck, test) on every PR
- [ ] Initial landing page (placeholder)

**Outputs by end of week 1:**
- Repository with working dev environment
- Can run app locally with `npm run dev`
- Can sign up via email/Google in dev
- CI green

**Agent breakdown:**
- `product-architect`: validate decisions, write `docs/02-architecture.md`
- `app-engineer`: Next.js scaffold, auth, database schema
- `devops-engineer`: GitHub Actions CI, local Docker setup
- `ux-designer`: landing page copy v1

### Week 2 — n8n integration + auth

**Theme**: App can talk to n8n. Users can connect their data sources.

**Build:**
- [ ] n8n deployed on dev VPS (Hetzner)
- [ ] n8n REST API client in `apps/web/lib/n8n/`
- [ ] Gmail OAuth flow (test with one account end-to-end)
- [ ] Outlook OAuth flow (test with one account)
- [ ] Encrypted credential storage in our DB
- [ ] Credential injection into n8n at runtime

**Outputs by end of week 2:**
- Can create a workflow in n8n via our API (basic test workflow)
- Can authenticate Gmail via our app, see token stored encrypted
- Can list user's recent emails via OAuth in a test endpoint

**Agent breakdown:**
- `app-engineer`: OAuth flows, credential encryption
- `automation-engineer`: n8n API client, workflow creation tests
- `devops-engineer`: n8n production deployment

### Week 3 — First template skeleton

**Theme**: e-mailtriage template runs end-to-end (minus polish).

**Build:**
- [ ] `templates/email-triage/` structure complete
- [ ] Template JSON working manually in n8n (validated by hand first)
- [ ] Config schema (Zod) for email-triage
- [ ] Template generator: take config → produce n8n workflow JSON
- [ ] Basic UI: select template, run config form, activate
- [ ] AI intent parser v1 (parses Dutch user input → structured intent)

**Outputs by end of week 3:**
- User can sign up, pick "e-mail triage" from a list, fill a form, activate
- Workflow runs, classifies actual emails, applies labels in Gmail
- Errors handled (n8n error → user-friendly message v1)

**Agent breakdown:**
- `automation-engineer`: template structure, n8n JSON generator, AI intent parsing
- `app-engineer`: UI for template selection + form
- `ux-designer`: Dutch copy for forms + status messages

### Week 4 — End-to-end polish + DEMO 1

**Theme**: First template polished enough for first internal demo.

**Build:**
- [ ] Conversational config (chat-like) instead of plain form
- [ ] Dashboard showing active automations + recent runs
- [ ] Error translation layer (top-10 n8n errors → Dutch)
- [ ] Empty states for new accounts
- [ ] Onboarding flow refined (signup → first automation in <15 min)

**End of Phase 1 demo target:**
- Demo to founder's spouse / first friendly contact
- Path: signup → describe intent → match template → configure via chat → activate → see it run
- Goal: they understand the value proposition without explanation

**Quality gate before phase 2:**
- [ ] Demo works flawlessly 5 times in a row
- [ ] No English text in user-facing UI
- [ ] Onboarding time under 15 minutes for the demo case
- [ ] CI green, tests cover happy path

## Phase 2: Core product (Weeks 5-8)

### Week 5 — Template 2: Docs-to-spreadsheet

**Build:**
- [ ] Template structure, n8n JSON, config schema
- [ ] Google Sheets OAuth + write integration
- [ ] PDF/image OCR pipeline (via n8n existing nodes)
- [ ] AI extraction prompt for invoices
- [ ] Confidence scoring + escalation for low-confidence

**Outputs:**
- User can connect Gmail + Google Sheets, automate "invoices to sheet"

### Week 6 — Template 3: Weekly summary + AI improvements

**Build:**
- [ ] Weekly-summary template
- [ ] Schedule trigger setup (cron-style, hidden from user)
- [ ] AI summarization prompt (Dutch outputs)
- [ ] Improved intent parsing (handles more variations)
- [ ] Template matching with confidence threshold + fallback

**Outputs:**
- Three templates work end-to-end
- Intent parser handles 80%+ of test cases correctly

### Week 7 — Refinement + monitoring

**Theme**: Things must be stable, observable, recoverable.

**Build:**
- [ ] Monitoring dashboard (internal, for you to debug)
- [ ] Uptime Kuma alerts for n8n + app
- [ ] User-facing run history (list of past executions)
- [ ] Pause/resume automations from dashboard
- [ ] Delete automation flow (with confirmation)
- [ ] Notification email when automation fails (user-friendly)

**Outputs:**
- You can see what's happening with all running automations
- Users can manage their automations (not just create)

### Week 8 — Template 4 + DEMO 2

**Build:**
- [ ] Template: customer-FAQ
- [ ] FAQ entry management (user adds Q&A pairs)
- [ ] Confidence-based auto-reply vs forward-to-human

**End of Phase 2 demo target:**
- Demo to 2-3 friendly external users (your network)
- They go through full onboarding with light guidance
- Capture: what confused them, what worked, what they'd want

**Quality gate before phase 3:**
- [ ] 4 templates working end-to-end
- [ ] 2-3 external users have signed up + activated at least one automation
- [ ] No critical bugs in demo path
- [ ] Onboarding time <12 minutes for friendly users

## Phase 3: Demo-ready (Weeks 9-12)

### Week 9 — Template 5

**Build:**
- [ ] Template: meeting-prep
- [ ] Calendar integration (Google Calendar + Outlook)
- [ ] Document context gathering (Gmail attachments + Drive if connected)
- [ ] Briefing email format polished

**Outputs:**
- All 5 PoC templates work

### Week 10 — Polish pass

**Theme**: Everything that's "good enough" becomes "actually good."

**Build:**
- [ ] Error message review (every error has a friendly Dutch version)
- [ ] Loading states everywhere
- [ ] Empty states everywhere
- [ ] Help text where users get stuck (based on phase 2 user feedback)
- [ ] Performance pass (page load <2s, especially dashboard)
- [ ] Accessibility check (keyboard nav, screen reader basics)

### Week 11 — Demo prep

**Build:**
- [ ] Landing page polish (real copy, not placeholders)
- [ ] Demo script written (`content/demo-script/`)
- [ ] Pitch deck v1 (`content/pitch-deck/`)
- [ ] Demo recording (3-5 min screen capture as backup)
- [ ] FAQ for likely questions during demos
- [ ] Bug bash week — find and fix demo-path bugs

**Outputs:**
- Founder can run end-to-end demo from cold start in 10 min
- Backup recording exists for if-live-fails scenarios

### Week 12 — Final demos + reflection

**Theme**: Show the world (a small, friendly part of it).

**Activities:**
- [ ] Demo to 5-10 lokale MKB contacts in your network
- [ ] Capture feedback systematically
- [ ] Document what worked, what didn't
- [ ] Decide: what's the v2 priority based on this?

**End of PoC milestone:**
- A working product that genuinely solves problems
- Validated (or refuted) core hypotheses
- Foundation to build commercial product on top of (or pivot from)

## Buffer week (week 13, "just in case")

Realistically, software slips. Plan for 1 buffer week within the 12. If you need it: cut Template 5 (meeting-prep) to post-PoC.

## What's NOT in this roadmap

Deliberately deferred to post-PoC:
- Payment / Stripe
- Multi-user teams
- Mobile apps
- Marketplace
- White-label
- Custom integrations beyond n8n's built-ins
- Advanced analytics for users
- Custom AI model fine-tuning

If founder feels strongly about any of these mid-PoC: discuss with `product-architect`, but default is "no, after PoC."

## Risk-adjusted timing

If you fall behind:
- Week 4: cut configurability of email-triage to minimum, ship "good enough"
- Week 8: drop one template (customer-FAQ → defer), keep onboarding polish
- Week 11: simplify pitch deck, focus on demo software
- Week 12: do 3 demos instead of 5-10, keep quality high

If you're ahead:
- Add 6th template (lead-tracking, social posts, or other ICP-relevant case)
- Build basic admin panel
- Add Stripe scaffold (don't enable, just prep)
- Polish UI further

## Tracking progress

Each week's tasks become entries in `backlog/`. Run `/progress` weekly to see:
- Tasks done this week
- Tasks slipped to next week
- Blockers active
- Overall pace vs roadmap

Adjust scope, not deadlines. A 12-week PoC delivered with fewer features is better than 16 weeks with all features.

---

**Owner**: founder (with `product-architect`)
**Cadence**: review weekly, full revision at end of each phase
**Hard end date**: week 12 — demo regardless of completeness
