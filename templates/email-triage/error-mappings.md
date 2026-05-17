# Error mappings — Email-triage

Maps n8n execution errors to user-friendly Dutch messages shown in the Repeat dashboard. Users never see raw n8n errors or technical details.

Format: each row has the n8n error pattern (string match or regex), the Dutch user message, and the suggested action surfaced as a button or link.

Errors are matched in order — first match wins.

---

## Error mapping table

Transcribed from `docs/04-template-specs.md` § Template 1: Error mappings.

| n8n error pattern | Dutch user message | Suggested action |
|---|---|---|
| `Gmail API: invalid_grant` | "Je Gmail-koppeling is verlopen. Even opnieuw inloggen?" | [Opnieuw koppelen] button → OAuth flow |
| `Rate limit exceeded` | "Even pauze om Gmail niet te overbelasten. We proberen het over 5 minuten weer." | Automatic retry after 5 min; no user action needed |
| `AI classification timeout` | "Het classificeren duurde te lang. We proberen deze mail later opnieuw." | Automatic retry once; log if retry also fails |

---

## Additional error mappings

The following mappings cover obvious failure modes not listed in the spec.

| n8n error pattern | Dutch user message | Suggested action |
|---|---|---|
| `invalid_grant` (Outlook / Microsoft) | "Je Outlook-koppeling is verlopen. Even opnieuw inloggen?" | [Opnieuw koppelen] button → OAuth flow |
| `AuthenticationError` / `401 Unauthorized` | "Repeat heeft geen toegang meer tot je mailbox. Koppel je account opnieuw." | [Opnieuw koppelen] button |
| `quota exceeded` / `storageQuotaExceeded` / `User-rate limit exceeded` | "Je mailbox zit (bijna) vol. Maak ruimte vrij en de automatisering hervat automatisch." | Link to mailbox settings (Gmail/Outlook) |
| `ECONNREFUSED` / `ETIMEDOUT` / `Network error` | "We konden even geen verbinding maken. We proberen het automatisch opnieuw." | Automatic retry with exponential backoff; alert after 3 consecutive failures |
| `Twilio error` / `SMS delivery failed` | "Je WhatsApp-melding kon niet worden verstuurd. We hebben het naar je e-mail gestuurd als back-up." | No user action needed; log for ops |
| `Label not found` / `folder does not exist` | "Een map in je mailbox kon niet worden gevonden. We hebben de map opnieuw aangemaakt." | Automatic recovery: create label/folder and retry |

---

## Error escalation policy

- **Transient errors** (rate limit, network timeout): retry up to 3 times with exponential backoff. No user notification unless all retries fail.
- **Auth errors** (invalid_grant, 401): immediately surface to user — no retries possible without re-auth.
- **Quota errors**: surface to user after first occurrence — retrying won't help until the user clears space.
- **Persistent failures** (3+ consecutive execution failures on the same automatisering): disable the automatisering, notify user via email: "Je automatisering 'E-mail triage' is tijdelijk uitgeschakeld. [Reden] [Opnieuw inschakelen]"

---

## Implementation notes

- Match on partial string (substring) — n8n error messages vary by API version.
- Log the raw n8n error internally (with execution ID) even when we show a friendly message.
- Never show the raw error to the user.
- The error translation layer lives in `apps/web/lib/n8n/error-translator.ts` (to be built in TASK-018).
