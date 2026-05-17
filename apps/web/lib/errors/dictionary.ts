/**
 * Error dictionary — the single source of truth for all user-facing error
 * messages in Repeat.
 *
 * Every ErrorCode must have an entry here. The type `Record<ErrorCode, ...>`
 * enforces full coverage at compile time — if you add a new ErrorCode to
 * `types.ts` without a dictionary entry this file will not compile.
 *
 * Copy conventions (from ux-designer tone-of-voice):
 *   - Sentence case (only first word and proper nouns capitalised)
 *   - "je"-form (informal, not "u")
 *   - No exclamation marks (never joyful on error paths)
 *   - No jargon ("workflow", "credential", "n8n") — use "automatisering"
 *   - No English words in the user-facing message
 *
 * logSeverity rationale:
 *   "warn"  — user-caused issues: missing connection, OAuth expired
 *   "error" — internal/infra problems: n8n auth, validation, unknown errors
 *             These fire a pager in production; "warn" does not.
 */

import type { ErrorCode, TranslatedError } from "@/lib/errors/types";

// ---------------------------------------------------------------------------
// Dictionary
// ---------------------------------------------------------------------------

export const ERROR_DICTIONARY: Record<ErrorCode, Omit<TranslatedError, "code">> = {
  // -------------------------------------------------------------------------
  // N8N_AUTH
  // n8n API key invalid or missing (HTTP 401/403 from n8n).
  // This is an internal configuration error — the user can't fix it.
  // logSeverity: error — this is a prod-breaking infra problem.
  // -------------------------------------------------------------------------
  N8N_AUTH: {
    userMessage:
      "Verbinding met de automatiseringsmotor lukt niet. Neem contact op met support.",
    severity: "error",
    httpStatus: 500,
    logSeverity: "error",
  },

  // -------------------------------------------------------------------------
  // N8N_NOT_FOUND
  // Workflow / execution / credential no longer exists in n8n.
  // logSeverity: warn — could be user-caused (manual deletion in n8n UI).
  // -------------------------------------------------------------------------
  N8N_NOT_FOUND: {
    userMessage: "Deze automatisering bestaat niet meer.",
    severity: "warning",
    httpStatus: 404,
    logSeverity: "warn",
    action: {
      label: "Terug naar overzicht",
      href: "/",
    },
  },

  // -------------------------------------------------------------------------
  // N8N_VALIDATION
  // n8n rejected the workflow JSON (HTTP 400) — programmer error in template.
  // logSeverity: error — indicates a broken template that needs a fix.
  // -------------------------------------------------------------------------
  N8N_VALIDATION: {
    userMessage:
      "De automatisering kon niet worden aangemaakt door een interne fout. We onderzoeken dit.",
    severity: "error",
    httpStatus: 500,
    logSeverity: "error",
  },

  // -------------------------------------------------------------------------
  // N8N_DOWN
  // n8n returned 5xx — service is temporarily unavailable.
  // logSeverity: error — infra problem that needs attention.
  // -------------------------------------------------------------------------
  N8N_DOWN: {
    userMessage:
      "De automatiseringsmotor heeft tijdelijk problemen. Probeer het over een paar minuten opnieuw.",
    severity: "error",
    httpStatus: 503,
    logSeverity: "error",
    action: {
      label: "Opnieuw proberen",
    },
  },

  // -------------------------------------------------------------------------
  // N8N_NETWORK
  // Cannot reach n8n at all (DNS / ECONNREFUSED / AbortController timeout).
  // logSeverity: error — infra or network problem.
  // -------------------------------------------------------------------------
  N8N_NETWORK: {
    userMessage:
      "Geen verbinding met de automatiseringsmotor. Check je internet of probeer het zo opnieuw.",
    severity: "error",
    httpStatus: 503,
    logSeverity: "error",
    action: {
      label: "Opnieuw proberen",
    },
  },

  // -------------------------------------------------------------------------
  // MISSING_CONNECTION_GMAIL
  // User hasn't connected their Gmail account yet.
  // logSeverity: warn — user-caused, expected in normal flows.
  // httpStatus: 400 — bad request from the client perspective.
  // -------------------------------------------------------------------------
  MISSING_CONNECTION_GMAIL: {
    userMessage:
      "Eerst even je Gmail koppelen. We hebben toegang nodig om mails te lezen en labels te plaatsen.",
    severity: "warning",
    httpStatus: 400,
    logSeverity: "warn",
    action: {
      label: "Gmail verbinden",
      href: "/api/oauth/gmail/start",
    },
  },

  // -------------------------------------------------------------------------
  // MISSING_CONNECTION_OTHER
  // Some other provider (twilio, etc.) is not connected.
  // The userMessage is the generic version; translateError() interpolates the
  // provider name when constructing the TranslatedError at runtime.
  // logSeverity: warn — user-caused.
  // -------------------------------------------------------------------------
  MISSING_CONNECTION_OTHER: {
    userMessage:
      "Je hebt nog geen koppeling voor deze dienst. Verbind je account eerst.",
    severity: "warning",
    httpStatus: 400,
    logSeverity: "warn",
  },

  // -------------------------------------------------------------------------
  // OAUTH_EXPIRED
  // Gmail token expired and the silent refresh failed.
  // logSeverity: warn — expected user-caused event.
  // httpStatus: 401 — re-authentication required.
  // -------------------------------------------------------------------------
  OAUTH_EXPIRED: {
    userMessage:
      "Je Gmail-verbinding is verlopen. Log opnieuw in om verder te gaan.",
    severity: "warning",
    httpStatus: 401,
    logSeverity: "warn",
    action: {
      label: "Opnieuw verbinden",
      href: "/api/oauth/gmail/start",
    },
  },

  // -------------------------------------------------------------------------
  // UNRESOLVED_PLACEHOLDER
  // {{TOKEN}} placeholders remain in the workflow after all injection passes.
  // This is a programmer error in the template generator.
  // logSeverity: error — must not reach production silently.
  // -------------------------------------------------------------------------
  UNRESOLVED_PLACEHOLDER: {
    userMessage:
      "We konden de automatisering niet helemaal opbouwen. Neem contact op met support.",
    severity: "error",
    httpStatus: 500,
    logSeverity: "error",
  },

  // -------------------------------------------------------------------------
  // UNKNOWN
  // Catch-all for anything not specifically handled above.
  // logSeverity: error — we want noise so we can add a specific entry later.
  // -------------------------------------------------------------------------
  UNKNOWN: {
    userMessage: "Er ging iets mis. Probeer het nog eens of neem contact op.",
    severity: "error",
    httpStatus: 500,
    logSeverity: "error",
    action: {
      label: "Opnieuw proberen",
    },
  },
};
