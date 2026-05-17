# Template Specifications

> Detailed specs for the 5 pilot templates. These ARE the PoC product.

## Template structure

Every template lives in `templates/[name]/` with:

```
templates/[name]/
├── README.md              # Overview + when to use
├── template.json          # n8n workflow JSON with {{placeholders}}
├── config-schema.ts       # Zod schema for user-provided config
├── conversation.md        # Dialogue flow for configuration
├── credentials.md         # Which OAuth providers needed
├── error-mappings.md      # n8n errors → user-friendly Dutch
├── test-cases.md          # Edge case scenarios
└── prompts/               # AI prompts used in this template
    └── [prompt-name].md
```

## Template 1: Email-triage

**Build week**: 3–4
**Tagline (UI)**: "Houd je inbox overzichtelijk — automatisch."

### What it does

Watches an inbox. Classifies each new email by importance. Applies labels and optionally archives noise. Optionally sends a summary of urgent items.

### User benefit

Hans receives 60 emails/day. Most are noise (newsletters, CC's, bounces). He wants to see only the important ones quickly, and not miss urgent matters.

### Workflow steps

1. **Trigger**: New email in inbox (Gmail or Outlook, configurable)
2. **AI classification**: Categorize as urgent / important / routine / noise / spam
3. **Apply label/folder**: Based on classification
4. **Optional action**: Archive noise + spam
5. **Optional action**: If urgent → send notification (email or SMS via integration)
6. **Daily/weekly summary** (optional): Aggregate of urgent + important

### Configurable fields

```typescript
{
  mailbox: 'gmail' | 'outlook',           // OAuth provider chosen
  account: string,                         // OAuth identifier (selected during config)
  classification_examples: {              // user-provided examples to teach the model
    urgent: string[];                      // 1-3 examples of what's urgent for them
    important: string[];                   // 1-3 examples
    noise: string[];                       // 1-3 examples
  },
  apply_labels: boolean,                   // default: true
  archive_noise: boolean,                  // default: false (user must opt in)
  notification: {
    enabled: boolean,
    type: 'email' | 'whatsapp',           // WhatsApp via Twilio if available
    destination: string,                   // email or phone
    only_urgent: boolean,                  // default: true
  } | null,
  summary: {
    enabled: boolean,
    frequency: 'daily' | 'weekly',
    time: string,                          // e.g., '08:00'
    day_of_week?: string,                  // for weekly
  } | null,
}
```

### Conversational config flow

```
Bot: "Welke mailbox wil je laten triëren?"
     [Gmail koppelen] [Outlook koppelen]
User: clicks Gmail → OAuth flow

Bot: "Gekoppeld als hans@drukkerijhans.nl. Geef me 2-3 voorbeelden van mails die altijd belangrijk voor je zijn."
User: "Mails van mijn grootste klant X" / "Spoedopdrachten" / "Klachten"

Bot: "En 2-3 voorbeelden van mails die je niet hoeft te zien?"
User: "Marketingmails van leveranciers" / "LinkedIn meldingen"

Bot: "Wil je ook een melding krijgen bij spoedmails?"
     [Ja, via e-mail] [Ja, via WhatsApp] [Nee]

Bot: "En een wekelijks of dagelijks overzicht van belangrijke mails?"
     [Dagelijks, 08:00] [Wekelijks, maandagochtend] [Nee]

Bot: "Klaar om aan te zetten?"
     [Aanzetten] [Eerst testen]
```

### Known edge cases (see `test-cases.md`)

- Out-of-office replies
- Forwarded threads
- Calendar invites
- Newsletters with multiple topics
- Multi-language emails
- Empty subject lines
- Auto-replies from bots

### Error mappings

| n8n error | User-friendly Dutch |
|---|---|
| `Gmail API: invalid_grant` | "Je Gmail-koppeling is verlopen. Even opnieuw inloggen?" + button |
| `Rate limit exceeded` | "Even pauze om Gmail niet te overbelasten. We proberen het over 5 minuten weer." |
| `AI classification timeout` | "Het classificeren duurde te lang. We proberen deze mail later opnieuw." |

---

## Template 2: Docs-to-spreadsheet

**Build week**: 5–6
**Tagline (UI)**: "Van factuur of bon naar je administratie — automatisch."

### What it does

Watches a folder or inbox for incoming documents (PDF, image). Extracts structured data via AI. Writes a row to Google Sheets or Excel Online.

### User benefit

Hans receives PDF invoices and bonnetjes. He used to type them into a spreadsheet manually. Now Repeat does it.

### Workflow steps

1. **Trigger**: New file in folder (Drive/OneDrive) OR new email with attachment
2. **OCR**: Convert image/PDF to text if needed
3. **AI extraction**: Pull structured fields per template (invoice / receipt / form)
4. **Validation**: Check required fields, flag low confidence
5. **Write row**: Append to Google Sheet or Excel
6. **On low confidence**: Flag for user review (email link)

### Configurable fields

```typescript
{
  source: {
    type: 'gmail_attachment' | 'gdrive_folder' | 'onedrive_folder',
    location: string,                      // folder ID or email filter
  },
  document_type: 'invoice' | 'receipt' | 'expense' | 'custom',
  destination: {
    type: 'google_sheets' | 'excel_online',
    spreadsheet_id: string,
    sheet_name: string,
    column_mapping: Record<string, string>, // field → column letter
  },
  fields_to_extract: string[],             // e.g., ['supplier', 'amount', 'date', 'vat']
  confidence_threshold: number,            // 0–1, below this = flag for review
  on_low_confidence: 'flag' | 'skip',
  flag_email: string,                      // where to send review notifications
}
```

### Conversational config flow

```
Bot: "Welk type document wil je verwerken?"
     [Inkoopfacturen] [Bonnetjes] [Onkostendeclaraties] [Iets anders]

User: clicks "Inkoopfacturen"

Bot: "Waar komen ze binnen?"
     [Via e-mail als bijlage] [In een map op Google Drive] [...]

User: "via e-mail"

Bot: "Vanuit welke mailbox? En zal ik alle bijlagen pakken, of alleen
     mails met 'factuur' in onderwerp?"
     [Alle bijlagen] [Alleen 'factuur' in onderwerp]

[OAuth flow if needed]

Bot: "Naar welk Google Sheet moeten de gegevens?"
     [Sheet kiezen]

[OAuth + sheet picker]

Bot: "Welke velden uit de factuur wil je in het sheet?"
     [Standaard: leverancier, factuurdatum, bedrag, BTW, totaal] [Aanpassen]

Bot: "Klaar. Bij elke nieuwe factuur komt er automatisch een rij bij.
     Bij onduidelijke facturen krijg jij een mailtje om te checken."
```

### Edge cases

- Multi-page invoices
- Image-based PDFs needing OCR
- Foreign-language invoices
- Handwritten elements
- Damaged files
- Multiple documents in one PDF

---

## Template 3: Weekly summary

**Build week**: 6–7
**Tagline (UI)**: "Elke week een helder overzicht van wat er gebeurde."

### What it does

Every [day] at [time], gather data from selected sources of the past week and email a human-readable summary.

### User benefit

Hans wants to start his Monday with overzicht. Instead of scrolling through 200 emails and his calendar, he gets one well-organized summary.

### Workflow steps

1. **Trigger**: Cron schedule (configured day + time)
2. **Gather data**:
   - Inbox: emails received past week
   - Calendar: meetings attended past week
   - Optionally: orders/transactions from connected systems
3. **AI summarization**: Group + summarize per category
4. **Format**: Render as readable email or doc
5. **Deliver**: Send to user's email

### Configurable fields

```typescript
{
  schedule: {
    day_of_week: 'monday' | 'tuesday' | ...,
    time: string,                          // 'HH:MM' in user's timezone
    timezone: string,                      // default Europe/Amsterdam
  },
  sources: {
    email_inbox: { provider: 'gmail' | 'outlook', filter?: string } | null,
    calendar: { provider: 'google' | 'outlook' } | null,
    custom_sources: Array<{ url: string, type: string }>, // post-PoC
  },
  recipients: string[],                    // email addresses
  scope: 'past_7_days' | 'past_workweek',
  categories: string[],                    // user-defined or AI-suggested
  detail_level: 'brief' | 'standard' | 'detailed',
}
```

### Conversational config flow

```
Bot: "Wanneer wil je het overzicht ontvangen?"
     [Maandagochtend 08:00] [Vrijdagmiddag 17:00] [Aangepast]

Bot: "Wat moet er in het overzicht?"
     [✓] Inkomende mails (categorieën)
     [✓] Vergaderingen (samenvatting per overleg)
     [ ] Iets anders

Bot: "Naar welk e-mailadres?"
     [hans@drukkerijhans.nl, zelfde als ingelogd]
     [Een ander adres...]

Bot: "Klaar. Eerste overzicht volgende [maandag/dag]."
```

### Edge cases

- Empty week (no emails/events)
- Vacation periods
- Holiday weeks
- Sources temporarily unavailable
- Very high-volume weeks (100s of emails)

---

## Template 4: Customer-FAQ

**Build week**: 8–9
**Tagline (UI)**: "Standaardvragen automatisch beantwoorden — jij focust op echt werk."

### What it does

Watches an inbox for customer questions. Matches against a FAQ knowledge base. If high-confidence match: drafts (or sends) reply. If no match: forwards to user for manual handling.

### User benefit

Hans gets 20 questions a week, of which 15 are repeats ("Wat zijn jullie openingstijden?", "Hoe lang levert een briefkaart?"). He wants those auto-handled.

### Workflow steps

1. **Trigger**: New email in support mailbox
2. **AI classification**: Is this a question? Is it in FAQ scope?
3. **FAQ matching**: Find best-matching FAQ entry
4. **Confidence scoring**: How certain is the match?
5. **Action based on confidence**:
   - High (>0.85): generate + send reply
   - Medium (0.5–0.85): generate reply as draft, forward to user
   - Low (<0.5): forward original to user without draft
6. **Log**: Save what was answered automatically

### Configurable fields

```typescript
{
  mailbox: {
    provider: 'gmail' | 'outlook',
    filter?: string,                       // e.g. 'info@'
  },
  faq_entries: Array<{
    id: string,
    question_examples: string[],           // 1-5 examples of how customers ask
    answer_template: string,               // Dutch reply with optional placeholders
    placeholders?: Record<string, string>, // e.g. opening_hours: "9-17 ma-vr"
  }>,
  auto_send_threshold: number,             // default 0.85
  signature: string,                       // user's email signature
  cc_user_on_auto_replies: boolean,       // default true initially
  on_no_match: 'forward' | 'ignore',
}
```

### Conversational config flow

```
Bot: "Welke mailbox?"
     [info@bedrijf.nl] [Anders...]

Bot: "Welke vragen zijn vaak voorkomend? Begin met de top 3."

User types: "Openingstijden", "Leveringskosten", "Retourbeleid"

For each:
Bot: "Hoe willen klanten dat vragen? Geef 2-3 voorbeelden van de zin
     waarmee ze het vragen."

Bot: "En wat is het standaardantwoord?"

User types: "Onze openingstijden zijn maandag t/m vrijdag van 09:00 tot 17:00..."

Bot: "Wil je dat antwoorden direct verstuurd worden, of eerst als concept?"
     [Direct versturen] [Altijd eerst als concept]

Bot: "En jouw handtekening onder elk antwoord?"
     [Default uit Gmail/Outlook] [Eigen handtekening...]
```

### Edge cases

- Compound questions (multiple FAQs needed)
- Sarcastic/angry tone disguised as question
- Questions about competitors
- Questions in other languages
- Questions that look like FAQs but have unique context

---

## Template 5: Meeting-prep

**Build week**: 9–10
**Tagline (UI)**: "Voor elke afspraak een briefing — automatisch klaar."

### What it does

Before each scheduled meeting, gather context (prior emails with attendees, relevant docs) and prepare a brief. Send to user X minutes before meeting starts.

### User benefit

Hans has 4 meetings a day. He's never sure what was last discussed with whom. He wants a one-page briefing 30 min before each meeting.

### Workflow steps

1. **Trigger**: Calendar event approaching (configurable lead time)
2. **Fetch attendees**: External vs internal
3. **Gather emails**: Past 30 days of correspondence with each attendee
4. **Gather docs**: Recently shared docs in email or Drive with attendees
5. **AI summarization**: Last interactions + key context
6. **Format**: Clean briefing
7. **Deliver**: Email to user before meeting

### Configurable fields

```typescript
{
  calendar: {
    provider: 'google' | 'outlook',
    account_email: string,
  },
  lead_time_minutes: number,               // default 30
  include: {
    prior_emails: boolean,                 // default true
    shared_documents: boolean,             // default true
    linkedin_profile: boolean,             // false in PoC
    crm_notes: boolean,                    // false in PoC
  },
  filter: {
    exclude_internal_only: boolean,        // skip internal-only meetings
    exclude_recurring: boolean,            // skip recurring meetings
    min_duration_minutes: number,          // default 15 (skip very short)
  },
  delivery: {
    type: 'email' | 'in_app_notification',
    destination?: string,
  },
}
```

### Conversational config flow

```
Bot: "Welke agenda wil je laten voorbereiden?"
     [Google Calendar koppelen] [Outlook koppelen]

Bot: "Hoe lang voor een vergadering wil je de briefing krijgen?"
     [30 minuten] [1 uur] [Andere tijd]

Bot: "Wat moet er in de briefing staan?"
     [✓] Vorige mailwisseling met de aanwezigen
     [✓] Recent gedeelde documenten

Bot: "Welke afspraken overslaan?"
     [✓] Alleen interne afspraken zonder externe deelnemers
     [✓] Terugkerende afspraken (zoals weekly stand-up)
     [✓] Korter dan 15 minuten

Bot: "Klaar. Voor elke geschikte afspraak krijg je 30 minuten van tevoren
     een briefing via mail."
```

### Edge cases

- Meeting with unknown attendees (no history)
- Calendar permissions denied
- 20+ attendee meetings
- All-day events
- Meetings cancelled last-minute

---

## Cross-template considerations

### Common error mappings

| n8n / API error | User-friendly Dutch |
|---|---|
| OAuth token expired | "Je [provider]-verbinding is verlopen. Even opnieuw inloggen?" |
| Rate limit | "Even pauze om [provider] niet te overbelasten. We gaan zo door." |
| Network error | "Tijdelijk verbindingsprobleem. We proberen het opnieuw." |
| AI low confidence | "Deze keer kan ik het niet zeker beantwoorden. We sturen het naar jou door." |
| Schedule misfire | "Een eerdere uitvoering is overgeslagen. Loopt weer normaal." |

### Common config fields (across templates)

- Notification preferences (when does user get pinged?)
- Pause/resume controls (in dashboard)
- Quick test (run once before activating)
- Sharing (post-PoC: share with team)

### Quality bar for "template done"

- [ ] Works end-to-end via the app (not n8n UI)
- [ ] OAuth flow works for all required providers
- [ ] Error messages all in Dutch
- [ ] At least 10 edge cases tested
- [ ] Configurable via conversation (not just form)
- [ ] Test data in `test-cases.md`
- [ ] Reviewed by `ux-designer` for Hans-test
- [ ] Reviewed by `automation-engineer` for n8n implementation
- [ ] Reviewed by `qa-engineer` for test coverage

---

## Template additions (post-PoC)

When PoC validates, candidates for v2 templates (in priority order):

1. **Lead-tracking centraal** — leads uit website + LinkedIn + e-mail → CRM
2. **Social-media distributie** — één tekst → LinkedIn + Facebook + Instagram
3. **Vergaderingsnotities** — opname → notulen + actiepunten
4. **Klant-onboarding** — nieuwe klant → welkomstpakket + intake-mail
5. **Voorraad-alerting** — wekelijks lage voorraad → alert + bestellijst

Not in PoC scope. Don't build now.
