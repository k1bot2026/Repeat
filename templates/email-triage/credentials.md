# Credentials — Email-triage

This document lists every OAuth provider and credential required to run the email-triage automatisering.

Users never see credential identifiers or tokens. OAuth flows are handled by Repeat; tokens are stored encrypted in our database and injected into n8n at runtime via the Credentials API.

---

## Required: Gmail OR Outlook (one, not both)

### Gmail

| Field | Value |
|---|---|
| Provider | Google OAuth 2.0 |
| Credential type in n8n | `googleApi` (OAuth2) |
| Required scope | `https://www.googleapis.com/auth/gmail.modify` |
| Why `gmail.modify` | Needed to read messages, apply labels, and archive (move to All Mail). `gmail.readonly` is insufficient for label application and archiving. |
| Additional scope (labels list) | `https://www.googleapis.com/auth/gmail.labels` — needed to list and create labels by name |
| Token storage | Encrypted in Repeat DB (`credentials` table), injected per-execution |
| Refresh handling | Repeat detects `invalid_grant` and prompts user to re-authorize |

### Outlook / Microsoft 365

| Field | Value |
|---|---|
| Provider | Microsoft Identity Platform (OAuth 2.0) |
| Credential type in n8n | `microsoftOutlookOAuth2Api` |
| Required scope | `Mail.ReadWrite` |
| Why `Mail.ReadWrite` | Needed to read messages, apply categories/folders, and move to archive. `Mail.Read` is insufficient. |
| Additional scope (categories) | `MailboxSettings.ReadWrite` — needed to manage mail categories |
| Token storage | Same as Gmail — encrypted in Repeat DB |
| Refresh handling | Same as Gmail |

---

## Optional: Twilio (WhatsApp notifications)

Only required when `notification.type === 'whatsapp'` in the user config.

| Field | Value |
|---|---|
| Provider | Twilio API |
| Credential type in n8n | `twilioApi` |
| Required | Twilio Account SID, Auth Token, WhatsApp-enabled sender number |
| Stored as | Repeat system credential (not per-user; one Twilio account for all users) |
| Fallback | If Twilio is unavailable, silently downgrade to email notification and inform user |

---

## Credential lifecycle

1. User clicks [Gmail koppelen] or [Outlook koppelen] in chat
2. Repeat initiates OAuth redirect (server-side, `redirect_uri` is our callback endpoint)
3. After consent, Repeat stores `access_token` + `refresh_token` encrypted (AES-256)
4. At workflow creation, Repeat calls n8n Credentials API to create/update the credential object
5. n8n workflow nodes reference the credential by ID (never by raw token)
6. On `invalid_grant` error from n8n execution, Repeat surfaces the re-auth prompt to user

---

## Notes

- We store credentials per user account, not per automatisering. One Gmail connection can power multiple templates for the same user.
- Never log credential values — not in n8n execution logs, not in our app logs.
- n8n credential IDs are stored in our DB alongside the user's automation record (foreign key).
