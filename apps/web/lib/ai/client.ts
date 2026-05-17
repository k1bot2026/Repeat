/**
 * Repeat AI client — thin wrappers around Vercel AI SDK `generateObject`.
 *
 * All AI calls in the app MUST go through this module so that:
 *   1. Logging is centralised (model, latency, token usage — never content).
 *   2. Errors are mapped to typed `AiError` subclasses.
 *   3. Defaults (model, temperature, maxTokens) are applied consistently.
 *
 * Exports:
 *   generateStructured<T>  — extract/generate a Zod-typed object
 *   classify               — fast single-label classification via Haiku
 *
 * SECURITY: NEVER log prompt content, AI output, or user data.
 * Log only: model, latencyMs, tokenUsage.
 */

import { generateObject } from "ai";
import { z, type ZodSchema } from "zod";
import { logger } from "@/lib/logger";
import { sonnetModel, haikuModel } from "@/lib/ai/models";
import { mapAiError } from "@/lib/ai/errors";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

type ModelAlias = "sonnet" | "haiku";

type GenerateStructuredOptions = {
  model?: ModelAlias;
  temperature?: number;
  maxOutputTokens?: number;
};

type ClassifyOptions = {
  model?: ModelAlias;
  instructions?: string;
};

// ---------------------------------------------------------------------------
// Defaults
// ---------------------------------------------------------------------------

const DEFAULT_TEMPERATURE = 0.2;
const DEFAULT_MAX_TOKENS = 1024;
const DEFAULT_STRUCTURED_MODEL: ModelAlias = "sonnet";
const DEFAULT_CLASSIFY_MODEL: ModelAlias = "haiku";

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

function resolveModel(alias: ModelAlias) {
  return alias === "sonnet" ? sonnetModel : haikuModel;
}

function resolveModelId(alias: ModelAlias): string {
  return alias === "sonnet"
    ? (sonnetModel.modelId ?? "sonnet")
    : (haikuModel.modelId ?? "haiku");
}

// ---------------------------------------------------------------------------
// generateStructured
// ---------------------------------------------------------------------------

/**
 * Generate a Zod-validated object from a prompt.
 *
 * Uses `generateObject` from the Vercel AI SDK which calls the model in
 * "tool" mode and retries once on parse failure.
 *
 * @param schema     - Zod schema that defines the expected output shape.
 * @param prompt     - The user/system prompt. Do NOT include sensitive data.
 * @param options    - Optional overrides for model, temperature, maxTokens.
 * @returns          - Parsed + validated object of type T.
 * @throws AiError   - Typed subclass on any failure.
 */
export async function generateStructured<T>(
  schema: ZodSchema<T>,
  prompt: string,
  options: GenerateStructuredOptions = {},
): Promise<T> {
  const modelAlias = options.model ?? DEFAULT_STRUCTURED_MODEL;
  const model = resolveModel(modelAlias);
  const modelId = resolveModelId(modelAlias);
  const temperature = options.temperature ?? DEFAULT_TEMPERATURE;
  const maxOutputTokens = options.maxOutputTokens ?? DEFAULT_MAX_TOKENS;

  const startMs = Date.now();

  try {
    const result = await generateObject({
      model,
      schema,
      prompt,
      temperature,
      maxOutputTokens,
    });

    const latencyMs = Date.now() - startMs;

    logger.debug(
      {
        model: modelId,
        latencyMs,
        tokenUsage: result.usage,
      },
      "generateStructured completed",
    );

    return result.object;
  } catch (error: unknown) {
    const latencyMs = Date.now() - startMs;

    logger.debug(
      {
        model: modelId,
        latencyMs,
        error: error instanceof Error ? error.name : "unknown",
      },
      "generateStructured failed",
    );

    throw mapAiError(error);
  }
}

// ---------------------------------------------------------------------------
// classify
// ---------------------------------------------------------------------------

/**
 * Classify `input` into exactly one of the provided `categories`.
 *
 * Uses Haiku by default (fast + cheap). The output is Zod-validated to
 * ensure the model returns a string that is one of the allowed categories.
 *
 * @param input       - The text to classify. Do NOT include sensitive data.
 * @param categories  - Readonly array of allowed category strings.
 * @param options     - Optional model override and additional instructions.
 * @returns           - One of the values from `categories`.
 * @throws AiError    - Typed subclass on any failure.
 */
export async function classify(
  input: string,
  categories: readonly string[],
  options: ClassifyOptions = {},
): Promise<string> {
  if (categories.length === 0) {
    throw new Error("classify: categories must be a non-empty array");
  }

  const modelAlias = options.model ?? DEFAULT_CLASSIFY_MODEL;
  const model = resolveModel(modelAlias);
  const modelId = resolveModelId(modelAlias);

  // Build a Zod enum schema dynamically from the categories list.
  // z.enum requires a non-empty tuple, so we use z.string().refine as a fallback
  // safe pattern: cast to the tuple type required by z.enum.
  const [first, ...rest] = categories as [string, ...string[]];
  const categorySchema = z.object({
    category: z.enum([first, ...rest]),
  });

  const systemInstructions = options.instructions
    ? `${options.instructions}\n\n`
    : "";

  const prompt = `${systemInstructions}Classify the following input into exactly one of these categories: ${categories.join(", ")}.

Input: ${input}

Respond with the single best matching category.`;

  const startMs = Date.now();

  try {
    const result = await generateObject({
      model,
      schema: categorySchema,
      prompt,
      temperature: DEFAULT_TEMPERATURE,
      maxOutputTokens: DEFAULT_MAX_TOKENS,
    });

    const latencyMs = Date.now() - startMs;

    logger.debug(
      {
        model: modelId,
        latencyMs,
        tokenUsage: result.usage,
      },
      "classify completed",
    );

    return result.object.category;
  } catch (error: unknown) {
    const latencyMs = Date.now() - startMs;

    logger.debug(
      {
        model: modelId,
        latencyMs,
        error: error instanceof Error ? error.name : "unknown",
      },
      "classify failed",
    );

    throw mapAiError(error);
  }
}
