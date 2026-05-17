/**
 * Database migration script — applies all pending Drizzle migrations.
 *
 * Run via: pnpm --filter web db:migrate
 *
 * Uses drizzle-orm/postgres-js/migrator which reads SQL files from
 * lib/db/migrations/ and applies any that haven't been recorded in
 * the __drizzle_migrations table yet (idempotent).
 *
 * This script runs outside Next.js, so we read DATABASE_URL directly
 * from process.env rather than importing lib/env.ts (which requires
 * all runtime env vars to be present at parse time).
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import path from "path";
import { fileURLToPath } from "url";
import { logger } from "@/lib/logger";

// ---------------------------------------------------------------------------
// Resolve the migrations folder relative to this script's location
// ---------------------------------------------------------------------------

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const migrationsFolder = path.join(__dirname, "..", "lib", "db", "migrations");

// ---------------------------------------------------------------------------
// Run migrations
// ---------------------------------------------------------------------------

async function runMigrations(): Promise<void> {
  const databaseUrl = process.env["DATABASE_URL"];

  if (!databaseUrl) {
    throw new Error(
      "DATABASE_URL environment variable is required.\n" +
      "Set it in your .env.local file or shell environment.",
    );
  }

  logger.info({ migrationsFolder }, "Starting database migrations");

  // max:1 — single connection is safer for DDL migrations
  const client = postgres(databaseUrl, {
    max: 1,
    connect_timeout: 30,
    onnotice: (notice) => {
      logger.debug({ notice: String(notice) }, "Postgres notice");
    },
  });

  const db = drizzle(client);

  try {
    await migrate(db, { migrationsFolder });
    logger.info("Migrations applied successfully");
  } finally {
    await client.end();
  }
}

// Run and exit with appropriate code
runMigrations()
  .then(() => {
    process.exit(0);
  })
  .catch((error: unknown) => {
    logger.error({ error }, "Migration failed");
    process.exit(1);
  });
