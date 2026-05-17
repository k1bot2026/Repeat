/**
 * Drizzle Kit configuration.
 *
 * Used by drizzle-kit CLI commands:
 *   pnpm db:generate   — generate SQL migration files from schema changes
 *   pnpm db:migrate    — apply pending migrations (via custom migrate script)
 *   pnpm db:studio     — open Drizzle Studio UI
 *
 * DATABASE_URL must be set (validated by apps/web/lib/env.ts at runtime).
 * For migrations we read the env var directly here since drizzle-kit runs
 * as a standalone CLI process outside the Next.js runtime.
 */

import type { Config } from "drizzle-kit";

const databaseUrl = process.env["DATABASE_URL"];

if (!databaseUrl) {
  throw new Error(
    "DATABASE_URL environment variable is required for drizzle-kit commands.\n" +
    "Set it in your .env.local file or shell environment before running db:* scripts.",
  );
}

const config: Config = {
  // Schema file — all application tables defined here
  schema: "./lib/db/schema.ts",

  // Output directory for generated migration SQL files
  out: "./lib/db/migrations",

  // postgres-js dialect
  dialect: "postgresql",

  dbCredentials: {
    url: databaseUrl,
  },

  // Verbose output helps when debugging migration generation
  verbose: true,
  strict: true,
};

export default config;
