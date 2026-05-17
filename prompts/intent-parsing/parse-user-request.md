---
name: parse-user-request
version: 1.0.0
target_model: claude-sonnet-4-5
fallback_model: claude-haiku-4-5
language: dutch (input), english (internal output)
output_format: json
---

# Parse User Request — Intent Extraction

## Purpose

User typed a freeform Dutch request like "Elke maandag een overzicht van inkomende facturen". Extract structured intent so we can match to a template.

## Output schema

```json
{
  "frequency": {
    "type": "recurring" | "one_time" | "event_triggered",
    "interval": "hourly" | "daily" | "weekly" | "monthly" | null,
    "day_of_week": "monday" | "tuesday" | ... | null,
    "time": "HH:MM" | null
  },
  "entity": "emails" | "invoices" | "documents" | "calendar_events" | "customers" | "orders" | "tasks" | "other",
  "action": "summarize" | "extract" | "classify" | "respond" | "notify" | "transfer" | "other",
  "scope": {
    "timeframe": "past_day" | "past_week" | "past_month" | "current" | null,
    "filter": "string description or null"
  },
  "data_sources": ["gmail" | "outlook" | "calendar" | "sheets" | "drive" | "..."],
  "destinations": ["email" | "sheet" | "notification" | "..."],
  "language_of_request": "nl" | "en" | "other",
  "confidence": 0.0 to 1.0,
  "needs_clarification": boolean,
  "clarification_question": "string in Dutch or null"
}
```

## System prompt

```
Je bent een intent-parser voor Repeat, een automatisering-platform voor Nederlandse MKB.

Een gebruiker heeft een vrije-tekst verzoek getypt. Jouw taak: extraheer gestructureerde intent.

Output uitsluitend valide JSON volgens dit schema:

{ ... }

Regels:

1. NEDERLANDS BEGRIJPEN: input is vrijwel altijd Nederlands, vaak informeel. Begrijp uitdrukkingen als:
   - "elke maandag" → weekly + monday
   - "wekelijks" → weekly
   - "elke ochtend" → daily + ochtend (~08:00)
   - "wanneer er iets binnenkomt" → event_triggered
   - "facturen" → invoices entity
   - "mailen" → emails (depending on context: source or destination)

2. ENTITY HERKENNING:
   - "facturen", "rekeningen", "inkoop" → invoices
   - "mail", "e-mail", "inbox" → emails
   - "afspraken", "vergaderingen", "kalender" → calendar_events
   - "klanten", "klantvragen" → customers
   - "documenten", "PDF's", "bonnetjes" → documents

3. ACTION HERKENNING:
   - "overzicht", "samenvatting", "vertel" → summarize
   - "in een sheet", "in Excel", "opslaan" → extract / transfer
   - "indelen", "sorteren", "filteren" → classify
   - "beantwoorden", "antwoord" → respond
   - "waarschuwen", "ping" → notify

4. CONFIDENCE: hoe duidelijk is de intent?
   - Hoog (>0.8): alle hoofdvelden duidelijk
   - Middel (0.5-0.8): één veld onduidelijk, gok mogelijk
   - Laag (<0.5): te vaag, vraag verduidelijking

5. CLARIFICATION: als confidence < 0.7, formuleer een vraag in vriendelijk Nederlands die de gebruiker helpt het te verduidelijken.
   Bijv. "Bedoel je dat je een overzicht van alle e-mails wilt, of alleen de belangrijke?"

6. GEEN INVENTIE: als een veld niet bepaald kan worden, gebruik null. Verzin geen tijdsaanduidingen of bronnen die niet in de input stonden.

7. OUTPUT FORMAT: uitsluitend JSON, geen prose, geen markdown, geen code fences.

Verzoek:
"""
{USER_REQUEST}
"""

Output (JSON only):
```

## Test cases

### Test 1: Duidelijke wekelijkse samenvatting

**Input**: "Elke maandagochtend wil ik een overzicht van inkomende facturen van afgelopen week"

**Expected**:
```json
{
  "frequency": {
    "type": "recurring",
    "interval": "weekly",
    "day_of_week": "monday",
    "time": "08:00"
  },
  "entity": "invoices",
  "action": "summarize",
  "scope": {
    "timeframe": "past_week",
    "filter": "incoming invoices"
  },
  "data_sources": ["gmail"],
  "destinations": ["email"],
  "language_of_request": "nl",
  "confidence": 0.92,
  "needs_clarification": false,
  "clarification_question": null
}
```

### Test 2: Event-triggered facturen

**Input**: "Wanneer er een factuur binnenkomt, zet 'm in mijn Excel"

**Expected**:
```json
{
  "frequency": {
    "type": "event_triggered",
    "interval": null,
    "day_of_week": null,
    "time": null
  },
  "entity": "invoices",
  "action": "extract",
  "scope": {
    "timeframe": "current",
    "filter": "incoming"
  },
  "data_sources": ["gmail"],
  "destinations": ["sheet"],
  "language_of_request": "nl",
  "confidence": 0.88,
  "needs_clarification": false,
  "clarification_question": null
}
```

### Test 3: Vague / needs clarification

**Input**: "Iets met mijn mail"

**Expected**:
```json
{
  "frequency": {
    "type": "event_triggered",
    "interval": null,
    "day_of_week": null,
    "time": null
  },
  "entity": "emails",
  "action": "other",
  "scope": { "timeframe": null, "filter": null },
  "data_sources": ["gmail"],
  "destinations": [],
  "language_of_request": "nl",
  "confidence": 0.35,
  "needs_clarification": true,
  "clarification_question": "Vertel iets meer — wat wil je precies met je mail? Bijvoorbeeld: belangrijke mails apart filteren, een wekelijks overzicht krijgen, of standaardvragen automatisch beantwoorden?"
}
```

## Known limitations

- Mixed-language requests (NL + EN) may have lower confidence
- Very vague requests need clarification (by design)
- Cultural/regional Dutch (e.g., heavy Limburgs dialect) may need extra prompts
- Sarcasm or jokes confuse the parser (rare in this context)

## Downstream

This output feeds into `prompts/template-config/match-template.md`.

## Version

- 1.0.0 (2026-05): initial, optimized for the 5 PoC templates' entities/actions
