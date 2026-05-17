/**
 * Database reset script — DEVELOPMENT ONLY.
 *
 * Drops all application tables (in dependency order) then re-runs all migrations.
 * Useful for a clean-slate local reset during development.
 *
 * Run via: pnpm --filter web db:reset
 *
 * SAFETY: This script throws immediately if NODE_ENV !== 'development'.
 * It must NEVER run in staging or production environments.
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { sql } from "drizzle-orm";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "@/lib/logger";

// ---------------------------------------------------------------------------
// Guard: only allow reset in development
// ---------------------------------------------------------------------------

if (process.env["NODE_ENV"] !== "development") {
  throw new Error(
    `db:reset is only allowed in NODE_ENV=development. ` +
      `Current NODE_ENV: "${process.env["NODE_ENV"] ?? "(not set)"}". ` +
      `Refusing to drop tables.`,
  );
}

// ---------------------------------------------------------------------------
// Resolve migrations folder
// ---------------------------------------------------------------------------

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsFolder = path.join(__dirname, "..", "lib", "db", "migrations");

// ---------------------------------------------------------------------------
// Reset logic
// ---------------------------------------------------------------------------

async function resetDatabase(): Promise<void> {
  const databaseUrl = process.env["DATABASE_URL"];

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL environment variable is required.\n" +
        "Set it in your .env.local file or shell environment.",
    );
  }

  logger.warn(
    { migrationsFolder },
    "Resetting database (drop + migrate) — DEVELOPMENT ONLY",
  );

  const client = postgres(databaseUrl, {
    max: 1,
    connect_timeout: 30,
  });

  const db = drizzle(client);

  try {
    // Drop application tables in reverse dependency order to avoid FK violations.
    // Order: audit_logs, connections, runs, automations.
    // __drizzle_migrations is also dropped so migrate() replays from scratch.
    //
    // CASCADE handles any remaining FK constraints from partial runs.
    await db.execute(sql`
      DROP TABLE IF EXISTS audit_logs          CASCADE;
      DROP TABLE IF EXISTS connections         CASCADE;
      DROP TABLE IF EXISTS runs                CASCADE;
      DROP TABLE IF EXISTS automations         CASCADE;
      DROP TABLE IF EXISTS __drizzle_migrations CASCADE;
    `);

    logger.info("Application tables dropped");

    await migrate(db, { migrationsFolder });

    logger.info("Database reset complete — migrations re-applied");
  } finally {
    await client.end();
  }
}

// Run and exit with appropriate code
resetDatabase()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    logger.error({ error }, "Database reset failed");
    process.exit(1);
  });
