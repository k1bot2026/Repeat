# Compliance — AI Act + GDPR (PoC baseline)

> What we need for PoC. Not exhaustive. Full compliance review needed before paid users.

## TL;DR

For PoC (free users only, < 50 active users):
- ✅ EU data residency
- ✅ Privacy policy + ToS published
- ✅ GDPR signup consent
- ✅ AI Act art. 4 addressed (literacy info)
- ✅ AI Act art. 50 addressed (AI disclosure in UI)
- ⚠️ DPA template ready (signed per paying user later)
- ⚠️ Self-service data export/deletion (post-PoC)

Reference: see `docs/research/regulatory.md` (full timeline) and `docs/07-compliance.md` (consultancy version still applies broadly).

## EU AI Act — what applies to Repeat

### Article 4 — AI Literacy (since Feb 2025)

**Requirement**: We provide AI-literate experience to users.

**Our compliance**:
- Landing page section "Hoe werkt het" explains AI in plain Dutch
- In-app first-time tooltip mentions AI involvement
- FAQ entry: "Wat doet de AI precies?"

**Status**: Implement by week 4.

### Article 5 — Prohibited practices

**Requirement**: Don't do any of 8 prohibited categories.

**Our review**: None of our 5 PoC templates fall into prohibited categories. We don't do:
- Manipulative techniques
- Social scoring
- Predictive policing
- Face scraping
- Emotion recognition in workplace/school
- Biometric categorization
- Real-time biometric ID in public
- AI-driven behavioral manipulation

✅ Safe.

### Article 50 — Transparency (from Aug 2026)

**Requirement**: Tell users when they're interacting with AI.

**Our compliance**:
- Conversational config interface labeled "AI-assistent" or similar
- First message in chat: "Hoi, ik help je je automatisering op te zetten. Ik gebruik AI om je vragen te begrijpen."
- Generated content (auto-replies, summaries) marked: "Dit is door AI opgesteld."

**Status**: Implement by week 8 (well before Aug 2026 deadline).

### Annex III — High-risk systems (from Dec 2027)

**Requirement**: special rules if your system falls in high-risk categories.

**Our review**: None of our 5 PoC templates are high-risk. We don't do:
- HR screening / hiring decisions
- Credit scoring
- Critical infrastructure
- Education access decisions
- Law enforcement
- Migration/asylum
- Justice / democratic processes

✅ Safe.

**Future consideration**: if we add CV-screening templates or similar, we'd hit high-risk. Stay away from that for now.

## GDPR / AVG

### Lawful basis (per data type)

| Data type | Basis |
|---|---|
| Account email / password | Contract (precontractual + ongoing) |
| Name, organization | Contract |
| Connected services (OAuth tokens) | Contract |
| Workflow content (emails, docs being processed) | Contract |
| Usage analytics | Legitimate interest (and consent if needed) |
| Marketing emails | Consent (opt-in) |

### What data we process

#### Identifying data (about our users)
- Email, name, optional company name
- OAuth identifiers (e.g., Gmail email address)
- IP addresses (logs, 90 days)

#### Workflow content (passing through)
- Emails being classified (subject + body)
- Documents being extracted (file content)
- Calendar events being summarized

**Important**: workflow content is **processed but not retained**. We:
- Send to AI for processing
- Store only the extracted/summarized result (per template config)
- Do NOT log raw email/document content (except brief metadata for debugging, scrubbed after 24h)

### Sub-processors

We use these processors:

| Processor | Purpose | DPA available |
|---|---|---|
| Hetzner | Hosting (compute + storage) | ✅ Hetzner DPA |
| Amazon Web Services | Bedrock LLM (Frankfurt) | ✅ AWS DPA |
| Postmark | Transactional email | ✅ Postmark DPA |
| Cloudflare | DNS | ✅ Cloudflare DPA |

Documented in `compliance/sub-processors.md` (file to create). All have DPAs available.

### User rights

| Right | PoC status | How |
|---|---|---|
| Access | ⚠️ Manual (email request) | User emails support@, we export and send |
| Rectification | ✅ Self-service | Settings page |
| Erasure | ⚠️ Manual (email request) | Will be self-service post-PoC |
| Data portability | ⚠️ Manual | JSON export on request |
| Object to processing | ⚠️ Manual | Email request |
| Withdraw consent | ✅ Self-service | Settings → notifications |

Post-PoC: build self-service for all of these.

### Data retention

| Data | Retention |
|---|---|
| Account data | Until account deletion + 30 days (for recovery) |
| Workflow content (raw) | Not retained (processed and discarded) |
| Run logs | 90 days |
| Audit logs (security) | 365 days |
| OAuth tokens | Until user disconnects |
| Email subscriptions | Until unsubscribe |

### Breach notification

Procedure (to formalize before paid users):

1. Detect: monitoring alerts on suspicious activity
2. Assess: is personal data involved? (within 72 hours)
3. Notify Autoriteit Persoonsgegevens (if applicable)
4. Notify affected users (if high risk)
5. Document the incident

For PoC: minimum viable response procedure documented but not extensively tested.

### Cross-border data transfers

We DO NOT transfer personal data outside the EU/EEA.

- Hetzner: DE
- AWS Bedrock: Frankfurt
- Postmark: US — **EXCEPTION**: only transactional email (sender + recipient address + subject). Falls under SCCs (Standard Contractual Clauses).
- Cloudflare: global edges but DPA + SCCs cover this.

Document in privacy policy.

## Required documents (before first external user)

### Privacy policy (verplicht)

Publish at `/privacy`. Includes:
- Wie wij zijn (Repeat, KvK-nummer)
- Welke gegevens we verzamelen
- Waarvoor we ze gebruiken (per category)
- Met wie we ze delen (sub-processors)
- Hoe lang we ze bewaren
- Rechten van betrokkenen + hoe uit te oefenen
- Contact (support@ adres)
- Cookie/tracking info
- Laatste update + versiebeheer

Template: have lawyer draft once, reuse.

### Terms of Service (Algemene Voorwaarden)

Publish at `/voorwaarden`. Includes:
- Wat de dienst is
- Wat de gebruiker mag/niet mag
- Aansprakelijkheid (beperkt)
- Beëindiging
- Toepasselijk recht (NL)
- Wijzigingen

Template: lawyer draft once.

### Cookie / consent banner

If using analytics (Plausible self-hosted = no consent needed since no cookies). If using anything tracking: cookie banner with consent.

For PoC: use Plausible. No banner needed.

### AI disclosure

In privacy policy + visible in UI:
- We use AI to understand your intent and configure your automations
- We use AI providers: Anthropic via AWS Bedrock (EU)
- AI does not learn from your data (contractually excluded)
- AI-generated content is marked as such

## Templates per template

For each of the 5 templates, document in `templates/[name]/compliance.md`:

| Template | Personal data processed | AI Act risk class | Special considerations |
|---|---|---|---|
| email-triage | Email metadata + content | Minimal | Article 50 if reply auto-sent |
| docs-to-spreadsheet | Document content (possibly PII) | Minimal | Need user attestation for sensitive docs |
| weekly-summary | Email + calendar metadata | Minimal | None |
| customer-faq | Email content (customer PII) | Limited (chatbot interaction) | Article 50 transparency — disclosure in reply |
| meeting-prep | Email + calendar metadata | Minimal | None |

## Acceptable use policy

We need a clear AUP. Forbid:

- Illegal use
- Processing of special category data (health, race, etc.) without explicit basis
- Spam / unsolicited messaging
- High-risk AI applications (CV-screening, credit decisions, etc.)
- Abuse / harassment / disinformation
- Circumventing rate limits or security measures
- Using Repeat to violate third-party ToS (e.g., scraping Gmail in violations of their ToS)

Document in ToS + enforce via terms of service.

## Vendor management

For each vendor (sub-processor):
- DPA signed and stored
- Annual review of their security posture (post-PoC)
- Notification setup for their breach announcements

## What to do BEFORE first external user

Checklist (do all of these):

- [ ] Lawyer-drafted privacy policy and ToS published
- [ ] Sub-processor list documented in privacy policy
- [ ] AI disclosure visible in UI (Article 50 prep)
- [ ] DPAs from all sub-processors collected
- [ ] Breach response procedure documented
- [ ] Cookie/tracking minimized (Plausible self-hosted)
- [ ] Personal data minimization reviewed (we only collect what we need)
- [ ] Encryption at rest (Postgres) and in transit (TLS) verified
- [ ] User account deletion process tested (even if manual)
- [ ] Data export tested (manual JSON for PoC)
- [ ] Pseudonymization where possible (logs)

## What to do BEFORE first PAID user (post-PoC)

In addition:

- [ ] Verwerkersovereenkomst (DPA) template signable per tenant
- [ ] Self-service data export (downloadable JSON)
- [ ] Self-service account deletion
- [ ] Self-service notification preferences
- [ ] Audit log accessible to user (their account activity)
- [ ] AI Act conformity assessment documented
- [ ] Insurance: beroepsaansprakelijkheid (€1M dekking minimum)
- [ ] Cyber-aansprakelijkheidsverzekering (optional but recommended)

## Lawyer engagement (recommended)

Eenmalige opdracht aan ICT-jurist:
- Privacy policy + ToS (NL + EN)
- DPA template
- Sub-processor template
- AUP

Geschatte kosten: €1.500 - €2.500 eenmalig. Doe dit voor je launch.

## Common questions

### "Should we be GDPR-compliant if we don't have paying users?"
**Yes.** GDPR applies to processing of EU personal data, regardless of business model. Free users still have rights.

### "Can we use OpenAI's ChatGPT consumer for development?"
**No** for any real user data. Free ChatGPT has different data handling than enterprise/API. Use Anthropic Bedrock or Anthropic API with enterprise terms.

### "Do we need a DPO (Data Protection Officer)?"
**Not yet** at PoC scale. Required only for:
- Public bodies
- Large-scale systematic monitoring
- Large-scale processing of special category data

We're none of these. Revisit at 1000+ users or if we expand into high-risk processing.

### "What if a user inputs personal data of others (e.g., emails from customers)?"
The user is the controller of that data; we're the processor. DPA needed (post-PoC). For PoC: document this clearly in ToS — user attests they have the right to process this data.

## See also

- Full regulatory timeline: `docs/research/regulatory.md` (TBD — port from earlier docs)
- Per-template compliance: `templates/[name]/compliance.md`
- Vendor DPAs: `compliance/sub-processor-dpas/` (TBD)

## Update cadence

- Quarterly: review for new regulations
- After each AP-uitspraak or EU AI Office guidance: review for impact
- After adding sub-processor: update privacy policy + this doc
