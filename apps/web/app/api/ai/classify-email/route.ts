/**
 * POST /api/ai/classify-email
 *
 * Internal endpoint called by the n8n email-triage workflow to classify a
 * single email into one of five categories.
 *
 * Auth: X-Internal-Token header must match env.INTERNAL_API_TOKEN.
 * This endpoint is NOT authenticated via Better Auth sessions — it is
 * machine-to-machine, called by n8n's HTTP node, not by browsers.
 *
 * Design notes:
 *  - Uses Haiku 4.5 (fast + cheap — this runs on every incoming email).
 *  - Temperature 0.2, max_tokens 256 (output is small JSON).
 *  - Prompt file loaded from filesystem; placeholders replaced at call time.
 *  - Logger records { userId, model, latencyMs, resultCategory, resultConfidence }
 *    at info level. Email content is NEVER logged.
 */

import type { NextRequest } from "next/server";
import { NextResponse } from "next/server";
import { z } from "zod";
import fs from "fs";
import path from "path";
import { generateStructured } from "@/lib/ai/client";
import { AiError } from "@/lib/ai/errors";
import { env } from "@/lib/env";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";

// ---------------------------------------------------------------------------
// Input schema
// ---------------------------------------------------------------------------

const classifyEmailInputSchema = z.object({
  /** UUID of the user whose automation is running. Used for logging only — never logged alongside email content. */
  userId: z.string().uuid("userId must be a valid UUID"),
  emailSubject: z.string().min(1, "emailSubject is required"),
  emailFrom: z.string().min(1, "emailFrom is required"),
  /** Plain-text body of the email. Only first 500 chars are forwarded to the model. */
  emailBodyText: z.string(),
  userExamples: z.object({
    urgent: z.array(z.string().min(1)).min(1).max(3),
    important: z.array(z.string().min(1)).min(1).max(3),
    noise: z.array(z.string().min(1)).min(1).max(3),
  }),
});

type ClassifyEmailInput = z.infer<typeof classifyEmailInputSchema>;

// ---------------------------------------------------------------------------
// Output schema (Zod-validated AI response)
// ---------------------------------------------------------------------------

const classifyEmailOutputSchema = z.object({
  category: z.enum(["urgent", "important", "routine", "noise", "spam"]),
  confidence: z.number().min(0).max(1),
  reasoning: z.string().min(1),
});

// ---------------------------------------------------------------------------
// Prompt loading + placeholder substitution
// ---------------------------------------------------------------------------

/**
 * Load the classify-email prompt file once and cache it for the process lifetime.
 * Using a module-level variable avoids repeated filesystem reads per request.
 *
 * The prompt lives at: <monorepo-root>/templates/email-triage/prompts/classify-email.md
 * From apps/web/ (Next.js cwd), that is: ../../templates/email-triage/prompts/classify-email.md
 */
let promptCache: string | null = null;

function loadPrompt(): string {
  if (promptCache !== null) return promptCache;

  const promptPath = path.join(
    process.cwd(),
    "..",
    "..",
    "templates",
    "email-triage",
    "prompts",
    "classify-email.md",
  );

  promptCache = fs.readFileSync(promptPath, "utf-8");
  return promptCache;
}

/**
 * Extract the system prompt block from the markdown file (between the ```...``` fences
 * under "## System prompt") and substitute all {{PLACEHOLDER}} tokens.
 */
function buildPrompt(input: ClassifyEmailInput): string {
  const raw = loadPrompt();

  // Extract content between the first ```\n...``` block that follows "## System prompt"
  const systemPromptMatch = /## System prompt\s*\n```\s*\n([\s\S]*?)```/.exec(raw);
  const systemPrompt: string = systemPromptMatch?.[1] ?? raw;

  // Format user examples as bullet lists
  const formatExamples = (examples: string[]): string =>
    examples.map((ex) => `- ${ex}`).join("\n");

  // Truncate email body to first 500 characters, then strip any leading/trailing whitespace.
  const bodySnippet = input.emailBodyText.slice(0, 500).trim();

  return systemPrompt
    .replace("{{USER_EXAMPLES_URGENT}}", formatExamples(input.userExamples.urgent))
    .replace("{{USER_EXAMPLES_IMPORTANT}}", formatExamples(input.userExamples.important))
    .replace("{{USER_EXAMPLES_NOISE}}", formatExamples(input.userExamples.noise))
    .replace("{{EMAIL_FROM}}", input.emailFrom)
    .replace("{{EMAIL_SUBJECT}}", input.emailSubject)
    .replace("{{EMAIL_BODY_SNIPPET}}", bodySnippet);
}

// ---------------------------------------------------------------------------
// Error response helpers
// ---------------------------------------------------------------------------

function errorResponse(
  code: string,
  message: string,
  status: number,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    { error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status },
  );
}

// ---------------------------------------------------------------------------
// Route handler
// ---------------------------------------------------------------------------

export async function POST(request: NextRequest): Promise<NextResponse> {
  // ── 1. Auth: X-Internal-Token ──────────────────────────────────────────────
  const token = request.headers.get("x-internal-token");
  if (!token || token !== env.INTERNAL_API_TOKEN) {
    return errorResponse("UNAUTHORIZED", "Missing or invalid X-Internal-Token header.", 401);
  }

  // ── 2. Parse + validate request body ──────────────────────────────────────
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return errorResponse("BAD_REQUEST", "Request body must be valid JSON.", 400);
  }

  const parseResult = classifyEmailInputSchema.safeParse(body);
  if (!parseResult.success) {
    return errorResponse("VALIDATION_ERROR", "Invalid request body.", 400, parseResult.error.issues);
  }

  const input = parseResult.data;
  const startMs = Date.now();
  const modelAlias = "haiku" as const;

  // ── 3. Build prompt + call AI ──────────────────────────────────────────────
  let result: z.infer<typeof classifyEmailOutputSchema>;

  try {
    const prompt = buildPrompt(input);

    result = await generateStructured(classifyEmailOutputSchema, prompt, {
      model: modelAlias,
      temperature: 0.2,
      maxOutputTokens: 256,
    });
  } catch (err: unknown) {
    const latencyMs = Date.now() - startMs;

    // Log failure without email content.
    logger.info(
      {
        userId: input.userId,
        model: modelAlias,
        latencyMs,
        error: err instanceof Error ? err.name : "unknown",
      },
      "classify-email AI call failed",
    );

    if (err instanceof AiError) {
      return errorResponse(
        "AI_ERROR",
        "Classification service temporarily unavailable. Please retry.",
        502,
      );
    }

    // Unexpected error (e.g. prompt file missing)
    return errorResponse("INTERNAL_ERROR", "An unexpected error occurred.", 500);
  }

  const latencyMs = Date.now() - startMs;

  // ── 4. Log result metadata (no email content ever) ────────────────────────
  logger.info(
    {
      userId: input.userId,
      model: modelAlias,
      latencyMs,
      resultCategory: result.category,
      resultConfidence: result.confidence,
    },
    "classify-email completed",
  );

  // ── 5. Return validated result ─────────────────────────────────────────────
  return NextResponse.json(result, { status: 200 });
}
