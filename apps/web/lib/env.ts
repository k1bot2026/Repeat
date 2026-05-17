import { z } from "zod";

/**
 * Server-side environment variables.
 * These are NEVER exposed to the client bundle.
 *
 * Only validate what the scaffold actually uses.
 * Other vars (DB, Redis, OAuth, AWS, Postmark) are validated in their
 * respective lib modules as they are introduced (TASK-011, TASK-012, etc.).
 */
const serverSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .default("info"),
  SESSION_SECRET: z.string().min(32, "SESSION_SECRET must be at least 32 characters"),

  // Database — added in TASK-011 (Drizzle ORM setup).
  DATABASE_URL: z.string().url("DATABASE_URL must be a valid URL (e.g. postgresql://...)"),

  // Better Auth — added in TASK-012.
  // Used as the secret for signing/encrypting sessions. Falls back to SESSION_SECRET if not set.
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters").optional(),

  // Google OAuth — added in TASK-012.
  // Scopes: openid email profile only (NOT Gmail — that is TASK-014).
  GOOGLE_CLIENT_ID: z.string().min(1, "GOOGLE_CLIENT_ID is required").optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1, "GOOGLE_CLIENT_SECRET is required").optional(),

  // Encryption key for AES-256-GCM token encryption — added in TASK-014.
  // Must decode to exactly 32 bytes. Generate: openssl rand -base64 32
  ENCRYPTION_KEY: z
    .string()
    .min(1, "ENCRYPTION_KEY is required")
    .refine(
      (v) => Buffer.from(v, "base64").length === 32,
      "ENCRYPTION_KEY must be a base64-encoded 32-byte value (openssl rand -base64 32)",
    ),

  // n8n connection — must be configurable per tenant (see docs/02-architecture.md Decision 1).
  // For the scaffold/PoC we validate a single global endpoint; per-tenant override comes later.
  N8N_API_URL: z.string().url("N8N_API_URL must be a valid URL"),
  N8N_API_KEY: z.string().min(1, "N8N_API_KEY is required"),

  // Amazon Bedrock — added in TASK-008 (AI SDK setup).
  // EU residency: eu-central-1 (Frankfurt). Never use us-* for client data.
  AWS_REGION: z.string().min(1, "AWS_REGION is required (use eu-central-1)"),
  AWS_ACCESS_KEY_ID: z.string().min(1, "AWS_ACCESS_KEY_ID is required"),
  AWS_SECRET_ACCESS_KEY: z.string().min(1, "AWS_SECRET_ACCESS_KEY is required"),
  BEDROCK_MODEL_SONNET: z
    .string()
    .min(1, "BEDROCK_MODEL_SONNET is required")
    .default("anthropic.claude-sonnet-4-5-20251022-v1:0"),
  BEDROCK_MODEL_HAIKU: z
    .string()
    .min(1, "BEDROCK_MODEL_HAIKU is required")
    .default("anthropic.claude-haiku-4-5-20251001-v1:0"),

  // Internal API token — added in TASK-019 (email-triage classification endpoint).
  // Shared secret carried by n8n's HTTP node as X-Internal-Token header.
  // Never expose to users or log.
  INTERNAL_API_TOKEN: z
    .string()
    .min(32, "INTERNAL_API_TOKEN must be at least 32 characters"),
});

/**
 * Client-side environment variables (prefixed with NEXT_PUBLIC_).
 * These ARE included in the browser bundle — keep them non-sensitive.
 */
const clientSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url("NEXT_PUBLIC_APP_URL must be a valid URL"),
});

/**
 * Parse and validate all environment variables at module load time.
 * The app will throw a clear error at startup if anything is missing or malformed.
 * This prevents silent misconfigurations.
 */
function createEnv() {
  // During Next.js's static build phase, server env vars may be absent.
  // We use safeParse and fall back to defaults for build-time only.
  // At runtime serving (next start), the full schema is enforced.
  //
  // Do NOT add a generic `CI=true` branch here: that would let a misconfigured
  // production container silently skip secret validation. Flagged in TASK-010 review.
  const isBuildPhase = process.env["NEXT_PHASE"] === "phase-production-build";

  if (isBuildPhase) {
    // During build, only validate client-side vars (they must be present even at build)
    const clientResult = clientSchema.safeParse({
      NEXT_PUBLIC_APP_URL: process.env["NEXT_PUBLIC_APP_URL"],
    });

    return {
      // Server vars — provide defaults for build, will be enforced at runtime
      NODE_ENV: (process.env["NODE_ENV"] ?? "production") as "development" | "test" | "production",
      LOG_LEVEL: (process.env["LOG_LEVEL"] ?? "info") as
        | "fatal"
        | "error"
        | "warn"
        | "info"
        | "debug"
        | "trace"
        | "silent",
      SESSION_SECRET: process.env["SESSION_SECRET"] ?? "",
      DATABASE_URL: process.env["DATABASE_URL"] ?? "postgresql://localhost:5432/repeat",
      BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"],
      GOOGLE_CLIENT_ID: process.env["GOOGLE_CLIENT_ID"],
      GOOGLE_CLIENT_SECRET: process.env["GOOGLE_CLIENT_SECRET"],
      // 32 zero bytes in base64 — build-phase placeholder only, never used at runtime
      ENCRYPTION_KEY: process.env["ENCRYPTION_KEY"] ?? Buffer.alloc(32).toString("base64"),
      N8N_API_URL: process.env["N8N_API_URL"] ?? "http://localhost:5678/api/v1",
      N8N_API_KEY: process.env["N8N_API_KEY"] ?? "",
      AWS_REGION: process.env["AWS_REGION"] ?? "eu-central-1",
      AWS_ACCESS_KEY_ID: process.env["AWS_ACCESS_KEY_ID"] ?? "",
      AWS_SECRET_ACCESS_KEY: process.env["AWS_SECRET_ACCESS_KEY"] ?? "",
      BEDROCK_MODEL_SONNET:
        process.env["BEDROCK_MODEL_SONNET"] ?? "anthropic.claude-sonnet-4-5-20251022-v1:0",
      BEDROCK_MODEL_HAIKU:
        process.env["BEDROCK_MODEL_HAIKU"] ?? "anthropic.claude-haiku-4-5-20251001-v1:0",
      INTERNAL_API_TOKEN: process.env["INTERNAL_API_TOKEN"] ?? "",
      // Client vars
      NEXT_PUBLIC_APP_URL: clientResult.success
        ? clientResult.data.NEXT_PUBLIC_APP_URL
        : "http://localhost:3000",
    };
  }

  const serverResult = serverSchema.safeParse({
    NODE_ENV: process.env["NODE_ENV"],
    LOG_LEVEL: process.env["LOG_LEVEL"],
    SESSION_SECRET: process.env["SESSION_SECRET"],
    DATABASE_URL: process.env["DATABASE_URL"],
    BETTER_AUTH_SECRET: process.env["BETTER_AUTH_SECRET"],
    GOOGLE_CLIENT_ID: process.env["GOOGLE_CLIENT_ID"],
    GOOGLE_CLIENT_SECRET: process.env["GOOGLE_CLIENT_SECRET"],
    ENCRYPTION_KEY: process.env["ENCRYPTION_KEY"],
    N8N_API_URL: process.env["N8N_API_URL"],
    N8N_API_KEY: process.env["N8N_API_KEY"],
    AWS_REGION: process.env["AWS_REGION"],
    AWS_ACCESS_KEY_ID: process.env["AWS_ACCESS_KEY_ID"],
    AWS_SECRET_ACCESS_KEY: process.env["AWS_SECRET_ACCESS_KEY"],
    BEDROCK_MODEL_SONNET: process.env["BEDROCK_MODEL_SONNET"],
    BEDROCK_MODEL_HAIKU: process.env["BEDROCK_MODEL_HAIKU"],
    INTERNAL_API_TOKEN: process.env["INTERNAL_API_TOKEN"],
  });

  const clientResult = clientSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env["NEXT_PUBLIC_APP_URL"],
  });

  const errors: string[] = [];

  if (!serverResult.success) {
    errors.push(
      ...serverResult.error.issues.map(
        (issue) => `[server] ${issue.path.join(".")}: ${issue.message}`,
      ),
    );
  }

  if (!clientResult.success) {
    errors.push(
      ...clientResult.error.issues.map(
        (issue) => `[client] ${issue.path.join(".")}: ${issue.message}`,
      ),
    );
  }

  if (errors.length > 0) {
    throw new Error(`Invalid environment variables:\n${errors.map((e) => `  - ${e}`).join("\n")}`);
  }

  return {
    ...serverResult.data!,
    ...clientResult.data!,
  };
}

export const env = createEnv();

export type Env = typeof env;
