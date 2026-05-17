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

  // n8n connection — must be configurable per tenant (see docs/02-architecture.md Decision 1).
  // For the scaffold/PoC we validate a single global endpoint; per-tenant override comes later.
  N8N_API_URL: z.string().url("N8N_API_URL must be a valid URL"),
  N8N_API_KEY: z.string().min(1, "N8N_API_KEY is required"),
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
      N8N_API_URL: process.env["N8N_API_URL"] ?? "http://localhost:5678/api/v1",
      N8N_API_KEY: process.env["N8N_API_KEY"] ?? "",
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
    N8N_API_URL: process.env["N8N_API_URL"],
    N8N_API_KEY: process.env["N8N_API_KEY"],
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
