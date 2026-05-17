/**
 * Types and Zod schemas for the intent parser.
 *
 * ParsedIntent — the AI's structured output (matches prompts/intent-parsing.md exactly).
 * IntentResult  — wraps ParsedIntent with call-level metadata (latency, token counts).
 * parsedIntentSchema — Zod schema used to validate AI output before returning to caller.
 *
 * The 5 template slugs are defined as a const tuple so they can be used both
 * in the Zod schema (z.enum) and as a TypeScript union without duplication.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Template slugs — single source of truth for valid slug values
// ---------------------------------------------------------------------------

export const TEMPLATE_SLUGS = [
  "email-triage",
  "invoice-processing",
  "weekly-summary",
  "faq-responder",
  "appointment-reminder",
] as const;

export type TemplateSlug = (typeof TEMPLATE_SLUGS)[number];

// ---------------------------------------------------------------------------
// Zod schema — mirrors prompts/intent-parsing.md output format exactly
// ---------------------------------------------------------------------------

/**
 * The draft config the AI extracts from the user's description.
 * Intentionally loose (z.record) because each template has different fields.
 * Downstream callers apply template-specific schemas (e.g. emailTriageConfigSchema.partial()).
 */
const draftConfigSchema = z.record(z.unknown()).nullable();

export const parsedIntentSchema = z.object({
  /**
   * Best-matching template slug, or null if the intent is out of scope or
   * confidence is too low to commit to a match.
   */
  templateSlug: z.enum(TEMPLATE_SLUGS).nullable(),

  /**
   * Confidence in the match: 0.0 (no idea) to 1.0 (certain).
   * Values below 0.5 typically mean templateSlug should be null.
   */
  confidence: z.number().min(0).max(1),

  /**
   * Any configuration fields the AI could extract from the user's description.
   * Null when nothing useful could be extracted.
   * For email-triage: { classification_examples: { urgent: [], important: [], noise: [] } }
   */
  draftConfig: draftConfigSchema,

  /**
   * Short English reasoning string — for developer debugging only.
   * NEVER shown to users.
   */
  reasoning: z.string(),
});

// ---------------------------------------------------------------------------
// TypeScript types derived from Zod schemas
// ---------------------------------------------------------------------------

/** The structured output of the intent-parsing AI call. */
export type ParsedIntent = z.infer<typeof parsedIntentSchema>;

/**
 * Full result of a parseIntent() call.
 * Includes the parsed intent plus call-level metadata for logging and observability.
 * The metadata fields (latencyMs, tokensIn, tokensOut) are used for internal logging only
 * and are NOT exposed to the API client.
 */
export type IntentResult = {
  intent: ParsedIntent;
  tokensIn: number;
  tokensOut: number;
  latencyMs: number;
};

// ---------------------------------------------------------------------------
// Typed error class
// ---------------------------------------------------------------------------

/**
 * Thrown when intent parsing fails at the AI or infrastructure level.
 * Distinct from validation errors (which return a graceful null-match).
 *
 * The API route catches this and returns 503 with a Dutch user message.
 */
export class IntentParseError extends Error {
  public override readonly cause?: unknown;

  constructor(message: string, cause?: unknown) {
    super(message);
    this.name = "IntentParseError";
    this.cause = cause;
    // Restore prototype chain for instanceof checks across module boundaries.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
