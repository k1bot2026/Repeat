---
name: match-template
version: 1.0.0
target_model: claude-haiku-4-5
output_format: json
---

# Match Template to Parsed Intent

## Purpose

Take parsed user intent and match to one of the 5 pilot templates. Return match + confidence + initial config draft.

## Available templates

1. **email-triage** — entity: emails, action: classify/notify
2. **docs-to-spreadsheet** — entity: invoices/documents, action: extract/transfer
3. **weekly-summary** — frequency: recurring weekly, action: summarize
4. **customer-faq** — entity: emails/customers, action: respond
5. **meeting-prep** — entity: calendar_events, action: summarize

## Output schema

```json
{
  "matched_template": "email-triage" | "docs-to-spreadsheet" | "weekly-summary" | "customer-faq" | "meeting-prep" | "none",
  "confidence": 0.0 to 1.0,
  "alternative_templates": [
    { "name": "...", "confidence": 0.0 }
  ],
  "initial_config_draft": {
    // partial config based on intent, template-specific fields
  },
  "reasoning": "short explanation in English"
}
```

## System prompt

```
You are a template matcher for Repeat.

Given a parsed user intent (in JSON), match it to ONE of these templates:

1. email-triage: handles incoming emails — classify, label, notify
   - Best match when: entity=emails AND action=classify/notify
2. docs-to-spreadsheet: extract data from documents to spreadsheets
   - Best match when: entity=invoices/documents AND action=extract/transfer AND destination=sheet
3. weekly-summary: scheduled summary of [X] from past period
   - Best match when: frequency=recurring AND action=summarize AND scope.timeframe is set
4. customer-faq: auto-respond to incoming customer questions
   - Best match when: entity=emails AND action=respond
5. meeting-prep: pre-meeting briefings
   - Best match when: entity=calendar_events AND action=summarize

Output rules:

1. Pick ONE primary match (the best one).
2. Confidence: how clear the match is. <0.5 means "no clear match" — set matched_template to "none".
3. Alternative_templates: list up to 2 other plausible matches with their confidence.
4. Initial_config_draft: extract whatever config fields you can from the intent.
5. Reasoning: 1-2 sentences in English explaining the match.

Output ONLY valid JSON. No markdown, no code fences.

Parsed intent:
"""
{PARSED_INTENT}
"""

Output (JSON only):
```

## Examples

### Match: weekly-summary

**Input**:
```json
{
  "frequency": { "type": "recurring", "interval": "weekly", "day_of_week": "monday", "time": "08:00" },
  "entity": "invoices",
  "action": "summarize",
  "scope": { "timeframe": "past_week", "filter": "incoming invoices" },
  ...
}
```

**Output**:
```json
{
  "matched_template": "weekly-summary",
  "confidence": 0.92,
  "alternative_templates": [
    { "name": "docs-to-spreadsheet", "confidence": 0.35 }
  ],
  "initial_config_draft": {
    "schedule": { "day_of_week": "monday", "time": "08:00", "timezone": "Europe/Amsterdam" },
    "sources": { "email_inbox": { "provider": "gmail", "filter": "invoices" } },
    "scope": "past_workweek"
  },
  "reasoning": "Recurring weekly schedule + summarize action clearly indicates weekly-summary template. User wants a Monday morning summary of past-week invoices."
}
```

## Version

- 1.0.0 (2026-05): initial
