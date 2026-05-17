# Repeat — Product Specification

> The full blueprint of what we're building. Updated at end of each month. Reference for all agents.

## Vision

A 55-year-old bakery owner in Sittard with 12 employees logs in, types "elke dinsdag wil ik de bestelling samenvatten van afgelopen week", and within 8 minutes has an automation running that emails him every Tuesday at 8AM with exactly that summary. He doesn't see a flowchart. He doesn't know what an API is. He never thinks the word "workflow."

That's Repeat.

## Mission

> **Make automation accessible to the people who need it most — small business owners without IT departments.**

## Target user (single ICP for PoC)

**Lokale MKB in Zuid-Nederland, 5-50 medewerkers, geen interne IT.**

Branches we explicitly target for early demos:
- Productiebedrijven (metaal, kunststof, voedsel) — repetitieve administratie pain
- Lokale dienstverleners (drukkerij, schildersbedrijf, installateurs) — order/offerte chaos
- Kleine retail (slagerij, bakker, boetiek) — leveranciers/bestellingen workload
- Lokale horeca (klein restaurant, café) — reserverings + leveranciers
- ZZP en kleine adviespraktijken (boekhouder, juridisch, makelaar) — klantcommunicatie

We exclude for PoC:
- Tech-savvy users (they use Zapier, n8n, Make)
- Large enterprise (different sales cycle, different needs)
- Pure consumers (different pricing, different problems)

## The product in one sentence

> Repeat is een no-code automatiseringsplatform waarmee niet-technische ondernemers hun terugkerende werk laten regelen door AI, zonder dat ze ooit een flowchart hoeven te zien.

## Core differentiators (your moat)

1. **Native Dutch, native local**: not a translated US tool. Voice, examples, integrations all built for Dutch SMB reality.
2. **n8n hidden**: we ride 400+ integrations of n8n without subjecting users to its complexity.
3. **Templates over freeform**: AI matches intent to working templates. Reliable beats magical.
4. **Plain language always**: every error, every status, every prompt in language Hans can understand.

## What's in PoC (the 5 pilot templates)

### 1. E-mailtriage (week 4)

User chooses or describes: "Ik wil dat mijn inbox automatisch geordend wordt — belangrijk vs ruis."

Workflow:
- Trigger: new email arrives (Gmail or Outlook)
- AI: classify (urgent / important / routine / spam)
- Action: apply label, optionally archive ruis, optionally send WhatsApp/email summary of urgent items

Configuration: which mailbox, what counts as "urgent" (with examples from user), where summary goes, frequency.

### 2. Documenten naar spreadsheet (week 5-6)

User says: "Elke factuur die binnenkomt wil ik in een Google Sheet hebben."

Workflow:
- Trigger: new email with attachment OR new file in folder
- AI: extract structured data (invoice number, supplier, amount, date, BTW)
- Action: append row to Google Sheet / Excel Online

Configuration: which folder/inbox to watch, which fields to extract, where the sheet is.

### 3. Wekelijkse samenvatting (week 6-7)

User says: "Elke maandagochtend overzicht van [iets] van afgelopen week."

Workflow:
- Trigger: schedule (e.g., Monday 8AM)
- Action: gather data from source (Gmail, calendar, sheets, CRM if connected)
- AI: summarize per category
- Action: send email (or WhatsApp via integration) with summary

Configuration: source, frequency, recipients, categories.

### 4. Klantvraag-auto-antwoord (week 8-9)

User says: "Standaardvragen van klanten wil ik automatisch beantwoorden."

Workflow:
- Trigger: incoming email with question
- AI: classify if it's a known FAQ
- If yes (high confidence): generate reply from FAQ entry, send (or save as draft)
- If no: forward to user for manual handling

Configuration: which mailbox, FAQ entries (user uploads or types), reply tone, auto-send threshold.

### 5. Vergaderingvoorbereiding (week 9-10)

User says: "Voor elke afspraak wil ik kort overzicht van eerdere contact."

Workflow:
- Trigger: schedule (e.g., 1 hour before each meeting)
- Action: pull calendar event, fetch prior emails with attendees, fetch related docs
- AI: summarize prior interactions and relevant context
- Action: email or notify user with briefing

Configuration: calendar source, time before meeting, what to include, where to send briefing.

## The user journey (PoC)

```
1. LANDING PAGE
   - Tagline: "Automatiseer wat herhaalt. Zonder IT'er."
   - 5 example use cases visualized
   - "Probeer gratis →"

2. SIGNUP
   - Email + password OR Google sign-in
   - No company info required yet

3. ONBOARDING
   - "Wat wil je automatiseren?"
   - Large text box + 5 clickable examples
   - User types or clicks

4. INTENT PARSING (invisible)
   - AI parses to structured intent
   - Matches to template

5. TEMPLATE CONFIRMATION
   - "We denken dat dit past: [template]. Klopt?"
   - Yes → continue / No → show all templates

6. CONFIGURATION CONVERSATION
   - 3-5 questions in chat-like interface
   - Each question with helpful examples
   - OAuth flow for required connections
   - Plain language confirmations

7. PREVIEW RUN
   - "We draaien dit nu eenmalig om te testen."
   - Show result preview
   - User confirms it looks right

8. ACTIVATION
   - "Klaar! Volgende keer: [datum + tijd]"
   - Returns to dashboard

9. DASHBOARD
   - List of active automations
   - For each: status, last run, next run, quick actions
   - Empty state for new users
```

**Target time signup → first activated automation: under 10 minutes for common cases.**

## Pricing (post-PoC)

Not built in PoC. Probably:
- Free tier: 1 automation, limited runs
- Starter: €19/mo, 5 automations
- Business: €49/mo, unlimited

Decided after PoC validation with real users.

## What's explicitly NOT in PoC

- ❌ Payment / Stripe integration
- ❌ Multi-user teams within one account
- ❌ Mobile apps (web only)
- ❌ Marketplace for user-created templates
- ❌ White-label / reseller options
- ❌ External API for developers
- ❌ Advanced admin panel
- ❌ AI-generated workflows from scratch (templates only)
- ❌ Compliance dashboard for users (just basics)
- ❌ Custom domain per tenant
- ❌ SSO/SAML
- ❌ Audit logs for users (just for us internally)
- ❌ Notifications via SMS / push
- ❌ Drag-and-drop workflow editor (we don't want this — defeats our value prop)
- ❌ Workflow versioning / rollback
- ❌ A/B testing of templates
- ❌ Analytics dashboard for users

If you find yourself wanting to build one of these in PoC: STOP and consult `product-architect`.

## Architecture overview (see `02-architecture.md` for detail)

```
[User Browser]
     │
     │ HTTPS
     ▼
[Next.js App on Hetzner]
  ├── Frontend (RSC + client components)
  ├── API routes
  ├── Better Auth (sessions)
  ├── AI SDK (Claude via Bedrock)
  └── n8n REST client
     │
     │ Internal network
     ▼
[n8n self-hosted]
  ├── Workflow execution
  ├── Built-in integrations (400+)
  └── Credentials (encrypted)
     │
     │
     ▼
[PostgreSQL]
  ├── App data (users, automations meta, runs)
  └── n8n data (workflows, executions, creds)
```

## Success criteria for PoC

By end of week 12:
- All 5 templates working end-to-end via the app
- 2-3 friendly external users have completed full onboarding successfully
- Demo can be given start-to-finish in 10 minutes without breaking
- Founder can pitch the product comfortably with working software
- Tech stack stable enough to add 5 more templates without major refactor

By end of week 4:
- First template (e-mailtriage) works end-to-end
- Onboarding flow exists (rough but functional)
- Hosting deployed and stable
- Auth working
- Demo-able to founder's spouse / first friendly

By end of week 8:
- 3 templates working end-to-end
- Conversational configuration polished
- First friendly external user testing
- Error handling translated to Dutch consistently

## Compliance baseline (see `08-compliance.md`)

For PoC:
- ✅ EU data residency (Hetzner DE, Bedrock Frankfurt)
- ✅ Privacy policy + ToS published before first external user
- ✅ DPA-ready (template, not yet signed with users — PoC)
- ✅ GDPR consent on signup
- ✅ AI Act art. 4 (literacy) addressed via "How it works" page
- ✅ AI Act art. 50 (transparency) addressed in UI (we tell users when AI is being used)
- ⚠️ Not yet: full DPA flow, sub-processor list public, data export/deletion self-service

Post-PoC essentials (before paid users):
- Stripe integration with SCA support
- Full GDPR self-service (data export, account deletion)
- DPA template signable per tenant
- Audit log retention compliant with GDPR

## Risks and mitigations

| Risk | Mitigation |
|---|---|
| n8n licensing ambiguous for our use | Verify in week 1, alternative is plan B |
| AI intent parsing too unreliable | Templates over freeform; fallback to "pick one from list" |
| OAuth complications (Gmail/Outlook) | Pre-test in week 1-2 before depending on it |
| Founder bandwidth (sporadic availability) | Tier-1/2/3 model + agent automation |
| Token costs spiral | Monitor weekly, switch to Haiku where possible |
| Demo flakiness | Pre-recorded backup of critical demo segments |
| Users want features we deliberately excluded | "Coming soon" honest list, build post-PoC |

## Decision log (key decisions, with rationale)

- **2026-05**: Use n8n as engine instead of building own — saves 6-12 months, mature integrations
- **2026-05**: Templates over freeform AI for PoC — reliability beats magic
- **2026-05**: Web-only (no Tauri) for PoC — faster to ship, easier to demo
- **2026-05**: Hetzner over US hosting — EU compliance built-in
- **2026-05**: Better Auth over Clerk — open source, no vendor lock
- **2026-05**: PostgreSQL shared (app + n8n) for PoC — separate post-PoC at 5+ tenants

## Glossary (terms used internally)

| Term | Definition |
|---|---|
| **Automatisering** | User-facing word for what we build (NOT "workflow") |
| **Template** | Pre-built workflow blueprint with placeholder configuration |
| **Run** / **Uitvoering** | Single execution of an automation |
| **Trigger** | What starts an automation (schedule, event, etc.) — internal term only |
| **Tenant** | One user account (or company, when multi-user added) |
| **The 5 pilots** | Email-triage, docs-to-sheet, weekly-summary, customer-FAQ, meeting-prep |
| **Tier 1/2/3** | Autonomous work tiers — see `07-working-with-agents.md` |
| **The Hans test** | "Would a 55-year-old printer-shop owner understand this?" |

---

**Owner**: founder
**Last full review**: 2026-05 (initial)
**Next review**: end of month 1 (week 4)
**Status**: PoC phase, week 0 — pre-build
