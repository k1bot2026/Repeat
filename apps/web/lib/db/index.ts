/**
 * Drizzle ORM database client — singleton pattern.
 *
 * Uses the `postgres` (postgres-js) driver, which is the recommended driver
 * for Drizzle + PostgreSQL in serverless / Edge environments.
 *
 * Import `db` wherever you need to query the database.
 * Import schema tables from "@/lib/db/schema" for type-safe queries.
 *
 * Connection lifecycle:
 * - In Next.js dev mode, Next HMR recreates modules on every change.
 *   We store the client on `globalThis` to avoid leaking connections.
 * - In production (single process), the module is loaded once and the
 *   singleton lives for the process lifetime.
 */

import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { env } from "@/lib/env";
import * as schema from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Connection pool
// ---------------------------------------------------------------------------

/**
 * postgres-js client options.
 *
 * max: 10 connections — sufficient for PoC (revisit at scale).
 * idle_timeout: 30s — close idle connections; important for serverless.
 * connect_timeout: 10s — fail fast on misconfiguration.
 */
const connectionOptions: Parameters<typeof postgres>[1] = {
  max: 10,
  idle_timeout: 30,
  connect_timeout: 10,
  // Ensure all timestamps are returned as UTC Date objects (not shifted by local TZ)
  types: {
    // Override the default Date parsing so timestamptz columns stay in UTC
    // postgres-js returns Date objects by default; this is a no-op but documents intent.
  },
};

// ---------------------------------------------------------------------------
// Singleton — reuse across HMR hot reloads in development
// ---------------------------------------------------------------------------

// Extend globalThis with a typed slot for the DB client
// (no-var is not triggered on `declare global { var }` — proper TS augmentation pattern)
declare global {
  var __repeat_db: ReturnType<typeof drizzle<typeof schema>> | undefined;
}

function createDb() {
  const client = postgres(env.DATABASE_URL, connectionOptions);
  return drizzle(client, { schema, logger: false });
}

/**
 * Singleton Drizzle ORM instance.
 * Access all tables via the `schema` object on this instance,
 * or import individual tables from "@/lib/db/schema".
 *
 * @example
 *   import { db } from "@/lib/db";
 *   import { automations } from "@/lib/db/schema";
 *   const rows = await db.select().from(automations).limit(10);
 */
export const db: ReturnType<typeof drizzle<typeof schema>> =
  globalThis.__repeat_db ?? createDb();

if (process.env["NODE_ENV"] !== "production") {
  globalThis.__repeat_db = db;
}

// Re-export schema for convenience
export * from "@/lib/db/schema";
