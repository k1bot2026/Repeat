/**
 * Intent parser — Dutch free-text → matched template + draft config.
 *
 * This is the core of the "wow moment": user types in natural Dutch what
 * they want automated; we return a matched template slug and any config
 * fields we can extract from the description.
 *
 * Uses Claude Sonnet 4.5 (not Haiku) — intent parsing requires reasoning,
 * not just fast classification.
 *
 * Privacy: NEVER log raw user input or AI response content.
 * Log only: { userId, latencyMs, tokensIn, tokensOut, templateSlug, confidence }
 */

import fs from "fs";
import path from "path";
import { generateObject } from "ai";
import { logger } from "@/lib/logger";
import { sonnetModel } from "@/lib/ai/models";
import { mapAiError, AiError } from "@/lib/ai/errors";
import {
  parsedIntentSchema,
  IntentParseError,
} from "@/lib/ai/intent-parser.types";
import type { ParsedIntent, IntentResult } from "@/lib/ai/intent-parser.types";

// Re-export IntentParseError so callers can import it from either the types or parser module.
export { IntentParseError };

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const MAX_INPUT_LENGTH = 1000;
const MIN_INPUT_LENGTH = 1; // after trim; UI enforces 5-char minimum
const MAX_OUTPUT_TOKENS = 800; // room for reasoning string
const TEMPERATURE = 0.2; // low temp for consistent structured output

// ---------------------------------------------------------------------------
// Prompt loading — cached at module level (one FS read per process lifetime)
// ---------------------------------------------------------------------------

let promptCache: string | null = null;

/**
 * Load the intent-parsing system prompt from disk, cache it for the process lifetime.
 *
 * Path: <monorepo-root>/prompts/intent-parsing.md
 * From apps/web/ (Next.js cwd), that is: ../../prompts/intent-parsing.md
 */
function loadSystemPrompt(): string {
  if (promptCache !== null) return promptCache;

  const promptPath = path.join(
    process.cwd(),
    "..",
    "..",
    "prompts",
    "intent-parsing.md",
  );

  promptCache = fs.readFileSync(promptPath, "utf-8");
  return promptCache;
}

// ---------------------------------------------------------------------------
// Graceful null-match fallback
// ---------------------------------------------------------------------------

/**
 * Returned when the AI output cannot be parsed or validated.
 * Guarantees the caller always gets a valid ParsedIntent shape.
 */
function gracefulNullMatch(reason: string): ParsedIntent {
  return {
    templateSlug: null,
    confidence: 0,
    draftConfig: null,
    reasoning: reason,
  };
}

// ---------------------------------------------------------------------------
// Main export
// ---------------------------------------------------------------------------

/**
 * Parse a free-form Dutch user description into a matched template + draft config.
 *
 * @param input  - The user's raw text description (Dutch, informal).
 * @param opts   - Optional: userId for logging, model override for testing.
 * @returns      - IntentResult containing parsed intent + call metadata.
 * @throws IntentParseError - on AI infrastructure failure (network, timeout, etc.).
 *                            Does NOT throw on bad AI output — returns graceful null-match.
 */
export async function parseIntent(
  input: string,
  opts: { userId?: string } = {},
): Promise<IntentResult> {
  // ── 1. Input validation ────────────────────────────────────────────────────

  const trimmed = input.trim();

  if (trimmed.length < MIN_INPUT_LENGTH) {
    // Empty input is a UI bug — throw immediately
    throw new IntentParseError("Input must not be empty after trimming.");
  }

  if (trimmed.length > MAX_INPUT_LENGTH) {
    // Long inputs are rejected to flag UI bugs; we hard-reject rather than silently truncate
    throw new IntentParseError(
      `Input exceeds maximum length of ${MAX_INPUT_LENGTH} characters.`,
    );
  }

  // ── 2. Load prompt ─────────────────────────────────────────────────────────

  const systemPrompt = loadSystemPrompt();

  // ── 3. Call AI ─────────────────────────────────────────────────────────────

  const startMs = Date.now();

  let rawUsage: { inputTokens: number; outputTokens: number } = {
    inputTokens: 0,
    outputTokens: 0,
  };
  let intent: ParsedIntent;

  try {
    const result = await generateObject({
      model: sonnetModel,
      schema: parsedIntentSchema,
      system: systemPrompt,
      prompt: trimmed,
      temperature: TEMPERATURE,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
    });

    rawUsage = {
      inputTokens: result.usage?.inputTokens ?? 0,
      outputTokens: result.usage?.outputTokens ?? 0,
    };
    intent = result.object;
  } catch (error: unknown) {
    const latencyMs = Date.now() - startMs;

    // If the AI SDK's built-in schema validation + retry still failed to produce
    // a valid object, fall back to graceful null-match rather than throwing.
    // We distinguish "infrastructure failure" (AiError) from "bad output" (AiInvalidResponseError).
    const mappedError = mapAiError(error);

    if (mappedError instanceof AiError) {
      // Check if this is a response-parsing error (not infrastructure) — if so, be graceful
      const isInvalidResponse =
        mappedError.name === "AiInvalidResponseError";

      if (isInvalidResponse) {
        logger.warn(
          {
            userId: opts.userId,
            latencyMs,
            errorName: mappedError.name,
          },
          "intent-parser: AI returned non-conformant output; using null-match fallback",
        );

        const fallbackIntent = gracefulNullMatch("Could not parse AI output");
        return {
          intent: fallbackIntent,
          tokensIn: rawUsage.inputTokens,
          tokensOut: rawUsage.outputTokens,
          latencyMs,
        };
      }

      // Infrastructure failure (network, timeout, rate-limit) — throw IntentParseError
      // so the API route can return a 503 with a user-friendly retry message.
      throw new IntentParseError(
        `AI infrastructure error during intent parsing: ${mappedError.message}`,
        mappedError,
      );
    }

    // Non-AiError (shouldn't happen but be defensive)
    throw new IntentParseError("Unexpected error during intent parsing.", error);
  }

  const latencyMs = Date.now() - startMs;

  // ── 4. Log metadata (no raw input/output) ─────────────────────────────────
  logger.info(
    {
      userId: opts.userId,
      latencyMs,
      tokensIn: rawUsage.inputTokens,
      tokensOut: rawUsage.outputTokens,
      templateSlug: intent.templateSlug,
      confidence: intent.confidence,
    },
    "intent-parser: completed",
  );

  return {
    intent,
    tokensIn: rawUsage.inputTokens,
    tokensOut: rawUsage.outputTokens,
    latencyMs,
  };
}
