# Conversational config flow — Email-triage

This document describes the step-by-step dialogue used to configure the email-triage automatisering. Transcribed verbatim from `docs/04-template-specs.md` § Template 1.

The bot speaks Dutch at all times. The user never sees a form — only a chat interface with optional button actions.

---

## Dialogue script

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

---

## Config fields collected per step

| Step | Config field(s) populated |
|---|---|
| Mailbox OAuth | `mailbox`, `account` |
| Important examples | `classification_examples.urgent`, `classification_examples.important` |
| Noise examples | `classification_examples.noise` |
| Notification choice | `notification.enabled`, `notification.type`, `notification.destination` |
| Summary choice | `summary.enabled`, `summary.frequency`, `summary.time`, `summary.day_of_week` |
| Final confirmation | Triggers workflow creation via TASK-018 generator |

## Defaults applied silently

- `apply_labels: true` — always on, not surfaced to user in conversation
- `archive_noise: false` — only enabled if user explicitly asks "verwijder ook rommel" or similar
- `notification.only_urgent: true` — default when notification is enabled

## Notes for implementer (TASK-019)

- After the OAuth flow completes, the bot confirms the account email address before proceeding.
- If the user clicks [Eerst testen], trigger a manual test run against the last 5 emails in the inbox, show results in Dutch, then offer [Aanzetten] again.
- If WhatsApp is selected but Twilio credentials are not configured in our system, fall back to email and inform the user: "WhatsApp-meldingen zijn nog niet beschikbaar. We sturen je een e-mail in plaats daarvan."
- The bot should suggest examples for urgent/important/noise if the user seems uncertain (e.g. "Weet je het niet zeker? Denk aan: spoedopdrachten, klachten, facturen.").
