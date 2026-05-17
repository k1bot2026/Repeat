/**
 * Query helpers for the `automations` table.
 *
 * These functions accept a Drizzle `db` instance and return typed query builders
 * or result sets. Accepting `db` as a parameter keeps them testable without
 * a real database connection (pass a mock/stub in tests).
 */

import { eq } from "drizzle-orm";
import { automations } from "@/lib/db/schema";

// The minimal shape of a Drizzle db instance we rely on here.
// Using a structural type so callers can pass the real db or a test double.
type DrizzleDb = {
  select: () => {
    from: (table: typeof automations) => {
      where: (condition: ReturnType<typeof eq>) => unknown;
    };
  };
};

/**
 * Returns a Drizzle select query builder filtered to a single user's automations.
 *
 * Callers must `await` the returned builder to execute the query.
 *
 * @example
 *   const rows = await getAutomationsByUserId(db, userId);
 */
export function getAutomationsByUserId(db: DrizzleDb, userId: string) {
  return db.select().from(automations).where(eq(automations.userId, userId));
}
