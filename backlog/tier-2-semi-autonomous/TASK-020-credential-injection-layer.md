---
id: TASK-020
title: Credential + label injection layer (second-pass placeholder substitution)
tier: 2
agent: automation-engineer
status: review
estimated_hours: 3
created: 2026-05-17
dependencies: [TASK-013, TASK-014, TASK-018]
files:
  - apps/web/lib/templates/credential-injection.ts
  - apps/web/lib/integrations/gmail/labels.ts
  - apps/web/tests/lib/templates/credential-injection.test.ts
  - apps/web/tests/lib/integrations/gmail/labels.test.ts
roadmap_week: 3
priority: high
---

# Task: Credential + label injection layer

## Goal

After `generateEmailTriageWorkflow(config)` produces a workflow JSON, several placeholders deliberately remain unfilled — they reference **runtime-only resources** that don't exist until the workflow is being deployed for a specific user:

- `{{GMAIL_CREDENTIAL_ID}}` / `{{OUTLOOK_CREDENTIAL_ID}}` / `{{TWILIO_CREDENTIAL_ID}}` → the `n8n_credential_id` from the user's `connections` row
- `{{LABEL_URGENT_ID}}` / `{{LABEL_IMPORTANT_ID}}` / `{{LABEL_ROUTINE_ID}}` / `{{LABEL_NOISE_ID}}` / `{{LABEL_SPAM_ID}}` → real Gmail label IDs (must exist before the workflow runs; created lazily on first deploy)

This task builds the layer that performs that **second substitution pass** AND ensures the underlying resources exist (labels are created if missing). The output is a fully-resolved n8n workflow JSON ready to POST to `/api/v1/workflows`.

## Required reading

1. `apps/web/lib/templates/email-triage/generate.ts` — the comment block at line 282-285 explains the two-pass design
2. `apps/web/lib/oauth/gmail.ts` — `getGmailAccessToken(connectionId)` returns a usable access token with refresh-on-expiry baked in
3. `apps/web/lib/db/queries/connections.ts` — how to look up a `connection` row by `user_id` + `provider`
4. `apps/web/lib/n8n/client.ts` (TASK-013) — n8n REST client (will not be called from this layer, but document the call site that DOES use this layer)
5. `templates/email-triage/template.json` — see exactly where each placeholder appears (run `grep -oE '\{\{[A-Z_]+\}\}' templates/email-triage/template.json`)
6. Gmail API labels reference: https://developers.google.com/gmail/api/reference/rest/v1/users.labels

## Acceptance criteria

### Gmail labels helper

- [ ] `apps/web/lib/integrations/gmail/labels.ts` exports:
  - `listLabels(accessToken: string): Promise<GmailLabel[]>` — GET `/gmail/v1/users/me/labels`
  - `createLabel(accessToken: string, name: string): Promise<GmailLabel>` — POST `/gmail/v1/users/me/labels` with `{ name, labelListVisibility: "labelShow", messageListVisibility: "show" }`
  - `ensureLabel(accessToken: string, name: string): Promise<GmailLabel>` — looks up by name (case-sensitive); creates if missing; returns id+name
- [ ] `GmailLabel` type: `{ id: string; name: string; type: "user" | "system" }`
- [ ] Network failures throw a `GmailLabelError` class with `code` enum (`unauthorized`, `quota_exceeded`, `network_error`, `unknown`) — match existing error class patterns in `apps/web/lib/errors/`
- [ ] Tests: mocked `fetch` for listLabels (happy + 401 + 429); createLabel (happy + 409 conflict treated as "lookup-after-create"); ensureLabel (existing → no POST, missing → POST then return)

### Injection layer

- [ ] `apps/web/lib/templates/credential-injection.ts` exports:
  - `injectCredentialsAndLabels(workflow: N8nWorkflow, ctx: InjectionContext): Promise<N8nWorkflow>`
  - `InjectionContext` type:
    ```typescript
    {
      userId: string;
      mailbox: "gmail" | "outlook";
      // optional integrations:
      twilioConnectionId?: string;
    }
    ```
- [ ] Logic:
  1. Load user's mailbox connection from DB (`provider = mailbox`, `status = 'active'`) — throw `MissingConnectionError` if not found
  2. Substitute `{{GMAIL_CREDENTIAL_ID}}` or `{{OUTLOOK_CREDENTIAL_ID}}` with `connection.n8n_credential_id`
  3. If Twilio context: load Twilio connection, substitute `{{TWILIO_CREDENTIAL_ID}}` (skip if no `{{TWILIO_CREDENTIAL_ID}}` token in workflow)
  4. If mailbox = `gmail`: get an access token via `getGmailAccessToken(connection.id)`, then `ensureLabel` for each of `Repeat/Urgent`, `Repeat/Belangrijk`, `Repeat/Routine`, `Repeat/Ruis`, `Repeat/Spam` — label names ARE Dutch (user-facing in Gmail UI); substitute their IDs into `{{LABEL_*_ID}}`
  5. If mailbox = `outlook`: outlook uses folder names directly (not IDs) — out of scope for this PoC task; throw `NotImplementedError("Outlook folder injection deferred")` for now to fail loud rather than silently leave placeholders
  6. After all substitutions, verify NO `{{...}}` tokens remain — if any do, throw `UnresolvedPlaceholderError(tokens: string[])` (defence in depth — better to fail loudly than POST broken JSON to n8n)
  7. Re-parse with `N8nWorkflowSchema.parse(...)` to guarantee shape is still valid
- [ ] Error class hierarchy lives in `apps/web/lib/templates/errors.ts` (extend existing):
  - `MissingConnectionError` extends `TemplateError`
  - `UnresolvedPlaceholderError` extends `TemplateError` (includes list of unresolved tokens in message)
  - `NotImplementedError` extends `TemplateError` (used for Outlook stub)

### Tests

- [ ] `apps/web/tests/lib/templates/credential-injection.test.ts`:
  - Gmail happy path: mocked DB returns connection + token, mocked Gmail labels API returns existing labels → workflow returns with all tokens substituted, zero `{{...}}` remaining
  - Missing connection → `MissingConnectionError`
  - Unresolved placeholder (deliberately leave a token unmatched in fake workflow) → `UnresolvedPlaceholderError` with token name in message
  - Outlook → `NotImplementedError`
  - Twilio token NOT requested but present in workflow → skip silently OR substitute with placeholder? **Decision required by agent**: workflow generator only emits Twilio token when notification.type=whatsapp, so if Twilio context is missing AND token is present → that's a programmer error; throw. Document the choice in the task closure.
- [ ] `apps/web/tests/lib/integrations/gmail/labels.test.ts` per "Gmail labels helper" AC above (5+ tests)

### General

- [ ] Logger logs `{ userId, mailbox, labelsCreated: number, durationMs }` at info level on success. NEVER log access tokens or label content beyond names.
- [ ] All CI checks pass: typecheck, lint, test, build
- [ ] Type-aware lint: ensure no floating promises in label-loop logic (likely `await` in a `for ... of` rather than `Promise.all` — see implementation notes)

## Implementation notes

- **Sequential vs parallel label creation**: Gmail API has per-second quotas. Use sequential `for...of` with `await` rather than `Promise.all` — five labels is small and predictable; avoids accidental quota burst.
- **Label naming**: top-level `Repeat/Urgent` etc. Gmail labels with `/` create a nested label tree. This makes labels visually clear in the Gmail sidebar and clearly attributed to Repeat.
- **Idempotency**: `ensureLabel` must be safe to call repeatedly. If two simultaneous workflow deploys both call `ensureLabel("Repeat/Urgent")` for the first time, one will get a 409 from `createLabel` — handle gracefully by re-running `listLabels` and picking up the now-existing label.
- **No DB writes**: this layer does not persist label IDs to the DB. They're fetched fresh each deploy. **Trade-off**: if Gmail returns 500 labels we re-list every deploy. For PoC scale (hundreds of users, ~20 labels per user max) this is fine. Caching can come post-PoC. Document this in the task closure.

## Out of scope

- Outlook folder injection (deferred — explicit `NotImplementedError` for now)
- Label translation when user switches UI language (label names are fixed Dutch)
- Caching label IDs (post-PoC optimisation)
- Twilio number provisioning (assumes user has a Twilio account+number; out of scope)

## Definition of done

- [ ] All AC met
- [ ] No `{{...}}` tokens remain in workflow after injection (verified by test)
- [ ] Manual smoke test with founder's Gmail account: deploy a real email-triage workflow → verify in n8n UI that credential is set + label IDs are real Gmail label IDs
- [ ] Branch + commits referencing TASK-020
- [ ] Task file frontmatter `status: review`

## Call site (for future awareness, not part of this task)

The full deploy pipeline will be:

```typescript
// (post-TASK-020 future task)
async function deployEmailTriage(userId: string, config: EmailTriageConfig) {
  const workflow = generateEmailTriageWorkflow(config);
  const ready = await injectCredentialsAndLabels(workflow, {
    userId,
    mailbox: config.mailbox,
  });
  const { id } = await n8nClient.createWorkflow(ready);
  return id;
}
```

The deploy orchestrator is a separate Tier 2 task (TBD); this task only delivers the injection layer + label helper.
