/**
 * Credential + label injection layer (second-pass placeholder substitution).
 *
 * After `generateEmailTriageWorkflow(config)` produces a workflow JSON, several
 * placeholders deliberately remain unfilled — they reference runtime-only
 * resources that don't exist until the workflow is deployed for a specific user:
 *
 *   {{GMAIL_CREDENTIAL_ID}}   / {{OUTLOOK_CREDENTIAL_ID}}
 *   {{TWILIO_CREDENTIAL_ID}}
 *   {{LABEL_URGENT_ID}}   {{LABEL_IMPORTANT_ID}}  {{LABEL_ROUTINE_ID}}
 *   {{LABEL_NOISE_ID}}    {{LABEL_SPAM_ID}}
 *
 * This layer performs the second substitution pass AND ensures the underlying
 * resources exist (Gmail labels are created lazily on first deploy).
 *
 * Design decisions:
 *   - Sequential label creation (for...of + await) to respect Gmail quota.
 *   - No DB writes: label IDs are fetched fresh on every deploy. Acceptable at
 *     PoC scale; caching can be added post-PoC.
 *   - Twilio context absent + {{TWILIO_CREDENTIAL_ID}} present → programmer error
 *     → throw MissingConnectionError (see TASK-020 judgement call documentation).
 *   - Outlook → explicit NotImplementedError (fail loud, not silent placeholder).
 *   - Final guard: scan for any remaining {{...}} tokens after all substitutions;
 *     throw UnresolvedPlaceholderError if any found.
 *   - Re-parse with N8nWorkflowSchema to guarantee shape validity before return.
 *
 * NEVER log access tokens, credential IDs, or label content beyond label names.
 */

import { logger } from "@/lib/logger";
import { getActiveConnectionsByProvider } from "@/lib/db/queries/connections";
import { getGmailAccessToken } from "@/lib/oauth/gmail";
import type { ConnectionTokenMetadata } from "@/lib/db/queries/connections";
import { listLabels, ensureLabel } from "@/lib/integrations/gmail/labels";
import { N8nWorkflowSchema, type N8nWorkflow } from "@/lib/templates/types";
import {
  MissingConnectionError,
  NotImplementedError,
  UnresolvedPlaceholderError,
} from "@/lib/templates/errors";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/**
 * Context provided by the deploy orchestrator so the injection layer can
 * look up the right connections and credentials.
 */
export type InjectionContext = {
  /** Repeat user ID (UUID). */
  userId: string;
  /** Which mailbox provider this workflow targets. */
  mailbox: "gmail" | "outlook";
  /** Optional: Twilio connection ID for WhatsApp notification workflows. */
  twilioConnectionId?: string;
};

// ---------------------------------------------------------------------------
// Dutch label names (user-facing in Gmail sidebar)
// Each "Repeat/X" creates a nested label tree clearly attributed to Repeat.
// Names are fixed Dutch — label translation is out of scope for PoC.
// ---------------------------------------------------------------------------

const LABEL_NAMES = {
  LABEL_URGENT_ID: "Repeat/Urgent",
  LABEL_IMPORTANT_ID: "Repeat/Belangrijk",
  LABEL_ROUTINE_ID: "Repeat/Routine",
  LABEL_NOISE_ID: "Repeat/Ruis",
  LABEL_SPAM_ID: "Repeat/Spam",
} as const;

// ---------------------------------------------------------------------------
// Token helpers
// ---------------------------------------------------------------------------

const PLACEHOLDER_RE = /\{\{[A-Z_]+\}\}/g;

function findRemainingTokens(json: string): string[] {
  return [...json.matchAll(PLACEHOLDER_RE)].map((m) => m[0]);
}

function replaceToken(json: string, token: string, value: string): string {
  return json.split(`{{${token}}}`).join(value);
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Perform second-pass substitution on a workflow JSON produced by a template
 * generator, injecting real credential IDs and Gmail label IDs.
 *
 * @param workflow - Partially-resolved workflow from `generateEmailTriageWorkflow`.
 * @param ctx      - Deployment context (user, mailbox, optional Twilio).
 * @returns        - Fully-resolved workflow ready to POST to n8n `/api/v1/workflows`.
 *
 * @throws {MissingConnectionError}      No active connection for user + provider.
 * @throws {NotImplementedError}         mailbox = "outlook" (deferred post-PoC).
 * @throws {UnresolvedPlaceholderError}  {{...}} tokens remain after all passes.
 */
export async function injectCredentialsAndLabels(
  workflow: N8nWorkflow,
  ctx: InjectionContext,
): Promise<N8nWorkflow> {
  const startMs = Date.now();
  const { userId, mailbox } = ctx;

  // Serialize to string for token substitution.
  let json = JSON.stringify(workflow);

  // -------------------------------------------------------------------------
  // Step 1: Resolve mailbox credential
  // -------------------------------------------------------------------------

  if (mailbox === "outlook") {
    // Outlook folder injection is out of scope for PoC.
    // Throwing here is intentional — fail loud rather than silently leave
    // {{OUTLOOK_CREDENTIAL_ID}} in the workflow JSON.
    throw new NotImplementedError("Outlook folder injection deferred");
  }

  // gmail path
  const mailboxConnections = await getActiveConnectionsByProvider(userId, "gmail");
  const mailboxConn = mailboxConnections[0];
  if (!mailboxConn?.n8nCredentialId) {
    throw new MissingConnectionError(userId, "gmail");
  }

  json = replaceToken(json, "GMAIL_CREDENTIAL_ID", mailboxConn.n8nCredentialId);

  // -------------------------------------------------------------------------
  // Step 2: Resolve Twilio credential (only if token present in workflow)
  // -------------------------------------------------------------------------

  const hasTwilioToken = json.includes("{{TWILIO_CREDENTIAL_ID}}");
  if (hasTwilioToken) {
    // JUDGEMENT CALL (TASK-020):
    // The workflow generator only emits {{TWILIO_CREDENTIAL_ID}} when
    // notification.type = "whatsapp". If the token is present in the workflow
    // but no Twilio context was provided, that indicates a programmer error —
    // the caller generated a WhatsApp workflow but didn't pass twilioConnectionId.
    // We throw rather than silently leaving the placeholder, because posting
    // broken JSON to n8n would produce a silent runtime failure later.
    if (!ctx.twilioConnectionId) {
      throw new MissingConnectionError(userId, "twilio");
    }
    const twilioConnections = await getActiveConnectionsByProvider(userId, "twilio");
    const twilioConn = twilioConnections.find(
      (c) => c.id === ctx.twilioConnectionId,
    );
    if (!twilioConn?.n8nCredentialId) {
      throw new MissingConnectionError(userId, "twilio");
    }
    json = replaceToken(json, "TWILIO_CREDENTIAL_ID", twilioConn.n8nCredentialId);
  }

  // -------------------------------------------------------------------------
  // Step 3: Gmail labels — ensure each label exists, then substitute its ID
  //
  // Sequential (for...of + await) — NOT Promise.all — to respect Gmail's
  // per-second write quota. Five labels is small and predictable.
  // -------------------------------------------------------------------------

  const metadata = mailboxConn.metadata as ConnectionTokenMetadata;
  const accessToken = await getGmailAccessToken(mailboxConn.id, metadata);

  // Pre-fetch the label list once so we can detect freshly-created labels
  // without issuing an extra list call per label.
  const existingLabelNames = new Set(
    (await listLabels(accessToken)).map((l) => l.name),
  );

  let labelsCreated = 0;
  const labelEntries = Object.entries(LABEL_NAMES) as Array<
    [keyof typeof LABEL_NAMES, string]
  >;

  for (const [placeholder, labelName] of labelEntries) {
    if (!json.includes(`{{${placeholder}}}`)) {
      // Token not present in this workflow variant — skip.
      continue;
    }

    const label = await ensureLabel(accessToken, labelName);

    if (!existingLabelNames.has(labelName)) {
      labelsCreated++;
    }

    json = replaceToken(json, placeholder, label.id);
  }

  // -------------------------------------------------------------------------
  // Step 4: Defence-in-depth — verify no {{...}} tokens remain
  // -------------------------------------------------------------------------

  const remaining = findRemainingTokens(json);
  if (remaining.length > 0) {
    throw new UnresolvedPlaceholderError(remaining);
  }

  // -------------------------------------------------------------------------
  // Step 5: Re-parse with N8nWorkflowSchema to guarantee shape validity
  // -------------------------------------------------------------------------

  const resolved = N8nWorkflowSchema.parse(JSON.parse(json) as unknown);

  // -------------------------------------------------------------------------
  // Success log — userId + mailbox + metrics; never logs tokens or secrets
  // -------------------------------------------------------------------------

  logger.info(
    {
      userId,
      mailbox,
      labelsCreated,
      durationMs: Date.now() - startMs,
    },
    "credential-injection: workflow fully resolved",
  );

  return resolved;
}
