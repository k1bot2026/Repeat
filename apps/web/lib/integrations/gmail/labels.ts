/**
 * Gmail Labels API helpers.
 *
 * Provides list / create / ensureLabel operations over the Gmail REST API.
 * All network calls use native fetch (Node 20+ built-in) with Zod validation
 * on responses.
 *
 * Quota safety:
 *   - ensureLabel performs a single list + conditional create.
 *   - When called for multiple labels, the caller must loop sequentially
 *     (for...of + await) — not Promise.all — to avoid per-second quota bursts.
 *
 * Race-condition handling:
 *   - If createLabel receives HTTP 409 (label already exists), ensureLabel
 *     re-lists and picks up the newly-existing label rather than throwing.
 *
 * NEVER log access tokens. Label names are safe to log (they appear in Gmail UI).
 */

import { z } from "zod";
import { logger } from "@/lib/logger";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** A Gmail label as returned by the Labels API. */
export type GmailLabel = {
  id: string;
  name: string;
  type: "user" | "system";
};

// ---------------------------------------------------------------------------
// Error class
// ---------------------------------------------------------------------------

export type GmailLabelErrorCode =
  | "unauthorized"
  | "quota_exceeded"
  | "network_error"
  | "unknown";

/**
 * Thrown when a Gmail Labels API call fails.
 *
 * `code` provides a machine-readable category for error translation / routing.
 */
export class GmailLabelError extends Error {
  readonly code: GmailLabelErrorCode;

  constructor(code: GmailLabelErrorCode, message?: string, cause?: unknown) {
    super(message ?? `Gmail label API error: ${code}`);
    this.name = "GmailLabelError";
    this.code = code;
    if (cause instanceof Error) {
      this.cause = cause;
    }
    // Maintain proper prototype chain in transpiled code.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// Zod schemas for API responses
// ---------------------------------------------------------------------------

const GmailLabelSchema = z.object({
  id: z.string(),
  name: z.string(),
  type: z.enum(["user", "system"]).optional(),
});

const ListLabelsResponseSchema = z.object({
  labels: z.array(GmailLabelSchema).optional(),
});

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

const GMAIL_API_BASE = "https://www.googleapis.com/gmail/v1/users/me";

function authHeaders(accessToken: string): Record<string, string> {
  return { Authorization: `Bearer ${accessToken}` };
}

/**
 * Map a Gmail API HTTP status code to a GmailLabelErrorCode.
 */
function mapStatusToCode(status: number): GmailLabelErrorCode {
  if (status === 401 || status === 403) return "unauthorized";
  if (status === 429) return "quota_exceeded";
  return "unknown";
}

// ---------------------------------------------------------------------------
// listLabels
// ---------------------------------------------------------------------------

/**
 * List all Gmail labels for the authenticated user.
 *
 * @throws {GmailLabelError} on network failure or non-2xx response.
 */
export async function listLabels(accessToken: string): Promise<GmailLabel[]> {
  let response: Response;
  try {
    response = await fetch(`${GMAIL_API_BASE}/labels`, {
      headers: authHeaders(accessToken),
    });
  } catch (err) {
    throw new GmailLabelError(
      "network_error",
      "Network error listing Gmail labels",
      err,
    );
  }

  if (!response.ok) {
    logger.warn({ status: response.status }, "listLabels: Gmail API returned non-2xx");
    throw new GmailLabelError(
      mapStatusToCode(response.status),
      `Gmail labels list failed: HTTP ${response.status}`,
    );
  }

  const raw: unknown = await response.json();
  const parsed = ListLabelsResponseSchema.safeParse(raw);
  if (!parsed.success) {
    throw new GmailLabelError("unknown", "Gmail labels list response schema mismatch");
  }

  return (parsed.data.labels ?? []).map((l) => ({
    id: l.id,
    name: l.name,
    type: l.type ?? "user",
  }));
}

// ---------------------------------------------------------------------------
// createLabel
// ---------------------------------------------------------------------------

/**
 * Create a new Gmail label for the authenticated user.
 *
 * @throws {GmailLabelError} on network failure or non-2xx response (except 409
 *   which is handled by ensureLabel — callers should not call createLabel directly
 *   if they need idempotency).
 */
export async function createLabel(
  accessToken: string,
  name: string,
): Promise<GmailLabel> {
  let response: Response;
  try {
    response = await fetch(`${GMAIL_API_BASE}/labels`, {
      method: "POST",
      headers: {
        ...authHeaders(accessToken),
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        name,
        labelListVisibility: "labelShow",
        messageListVisibility: "show",
      }),
    });
  } catch (err) {
    throw new GmailLabelError(
      "network_error",
      "Network error creating Gmail label",
      err,
    );
  }

  if (!response.ok) {
    const code = mapStatusToCode(response.status);
    throw new GmailLabelError(
      code,
      `Gmail label create failed: HTTP ${response.status}`,
    );
  }

  const raw: unknown = await response.json();
  const parsed = GmailLabelSchema.safeParse(raw);
  if (!parsed.success) {
    throw new GmailLabelError("unknown", "Gmail label create response schema mismatch");
  }

  return {
    id: parsed.data.id,
    name: parsed.data.name,
    type: parsed.data.type ?? "user",
  };
}

// ---------------------------------------------------------------------------
// ensureLabel
// ---------------------------------------------------------------------------

/**
 * Ensure a Gmail label with `name` exists, creating it if needed.
 *
 * Idempotent: safe to call multiple times. Handles race-condition 409
 * conflicts from concurrent deploys by re-listing labels after a 409.
 *
 * @returns The label (existing or newly created).
 * @throws {GmailLabelError} on network or API failure.
 */
export async function ensureLabel(
  accessToken: string,
  name: string,
): Promise<GmailLabel> {
  // 1. List existing labels and look for the target by name (case-sensitive).
  const existing = await listLabels(accessToken);
  const found = existing.find((l) => l.name === name);
  if (found) {
    logger.debug({ labelName: name }, "ensureLabel: label already exists");
    return found;
  }

  // 2. Label not found — attempt to create.
  try {
    const created = await createLabel(accessToken, name);
    logger.info({ labelName: name }, "ensureLabel: label created");
    return created;
  } catch (err) {
    // 3. Race condition: another process created the label between list and create.
    //    Handle 409 by re-listing and returning the now-existing label.
    if (
      err instanceof GmailLabelError &&
      err.message.includes("HTTP 409")
    ) {
      logger.info(
        { labelName: name },
        "ensureLabel: 409 conflict — re-listing to pick up label",
      );
      const retry = await listLabels(accessToken);
      const raceLabel = retry.find((l) => l.name === name);
      if (raceLabel) {
        return raceLabel;
      }
      // Extremely unlikely: still not there after 409 + re-list.
      throw new GmailLabelError(
        "unknown",
        `Label "${name}" not found after 409 conflict`,
      );
    }
    throw err;
  }
}
