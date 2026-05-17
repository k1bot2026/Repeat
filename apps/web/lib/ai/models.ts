/**
 * Amazon Bedrock model factories for the Repeat AI client.
 *
 * Two models are configured:
 *   - sonnet: Claude Sonnet 4.5 — reasoning-heavy tasks (intent parsing, structured extraction)
 *   - haiku:  Claude Haiku 4.5  — fast/cheap tasks (classification, routing)
 *
 * Region MUST be eu-central-1 (Frankfurt) for EU data residency.
 * Model IDs come from env vars so they can be updated without code changes.
 *
 * Usage:
 *   import { sonnetModel, haikuModel } from "@/lib/ai/models";
 */

import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { env } from "@/lib/env";

/**
 * Bedrock provider instance configured with EU-region credentials.
 * Credentials are read from env (validated at startup by lib/env.ts).
 */
const bedrockProvider = createAmazonBedrock({
  region: env.AWS_REGION,
  accessKeyId: env.AWS_ACCESS_KEY_ID,
  secretAccessKey: env.AWS_SECRET_ACCESS_KEY,
});

/**
 * Claude Sonnet 4.5 via Bedrock.
 * Use for structured extraction, intent parsing, complex reasoning.
 * Default model for `generateStructured` unless overridden.
 */
export const sonnetModel = bedrockProvider(env.BEDROCK_MODEL_SONNET);

/**
 * Claude Haiku 4.5 via Bedrock.
 * Use for classification, routing, and any high-volume / latency-sensitive task.
 * Default model for `classify`.
 */
export const haikuModel = bedrockProvider(env.BEDROCK_MODEL_HAIKU);
