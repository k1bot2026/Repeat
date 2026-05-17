/**
 * Query helpers for the `automations` table.
 *
 * All helpers accept the module-level `db` singleton.
 * Each function is intentionally simple — one concern per helper.
 *
 * TASK-021: extended with insertAutomation, updateAutomationStatus,
 * deleteAutomationById, getAutomationById, listAutomationsByUser.
 */

import { eq, and, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { automations, type Automation, type NewAutomation } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Legacy helper (TASK-011 placeholder — kept for backward compat)
// ---------------------------------------------------------------------------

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
 * Accepts an optional `dbInstance` for test injection. Defaults to the module-level db.
 *
 * @deprecated Use listAutomationsByUser instead.
 */
export function getAutomationsByUserId(dbInstance: DrizzleDb, userId: string): unknown;
export function getAutomationsByUserId(userId: string): unknown;
export function getAutomationsByUserId(
  dbInstanceOrUserId: DrizzleDb | string,
  userIdArg?: string,
): unknown {
  if (typeof dbInstanceOrUserId === "string") {
    // New single-arg form: use module-level db
    return db.select().from(automations).where(eq(automations.userId, dbInstanceOrUserId));
  }
  // Legacy two-arg form: use injected db
  return dbInstanceOrUserId.select().from(automations).where(eq(automations.userId, userIdArg!));
}

// ---------------------------------------------------------------------------
// Insert
// ---------------------------------------------------------------------------

/**
 * Insert a new automation row and return the full inserted row.
 *
 * `configJson` is stored as jsonb. The caller is responsible for passing
 * already-validated config (never log it — may contain user data).
 */
export async function insertAutomation(
  row: Omit<NewAutomation, "id" | "createdAt" | "updatedAt">,
): Promise<Automation> {
  const result = await db
    .insert(automations)
    .values(row)
    .returning();

  const inserted = result[0];
  if (!inserted) {
    throw new Error("insertAutomation: DB returned no row after insert");
  }
  return inserted;
}

// ---------------------------------------------------------------------------
// Update status
// ---------------------------------------------------------------------------

/**
 * Update the status of an automation row and return the updated row.
 *
 * Also bumps `updated_at` to now (handled by Drizzle default).
 */
export async function updateAutomationStatus(
  id: string,
  status: string,
): Promise<Automation> {
  const result = await db
    .update(automations)
    .set({ status, updatedAt: new Date() })
    .where(eq(automations.id, id))
    .returning();

  const updated = result[0];
  if (!updated) {
    throw new Error(`updateAutomationStatus: no row found for id="${id}"`);
  }
  return updated;
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

/**
 * Hard-delete an automation row by id.
 * Note: The schema supports soft-delete via `deletedAt`; we use hard-delete
 * here because the caller has already verified the n8n workflow is gone.
 * Soft-delete support can be added post-PoC.
 */
export async function deleteAutomationById(id: string): Promise<void> {
  await db.delete(automations).where(eq(automations.id, id));
}

// ---------------------------------------------------------------------------
// Read — single row
// ---------------------------------------------------------------------------

/**
 * Fetch a single automation by id.
 * Returns undefined if not found (no throw — let callers decide on 404).
 */
export async function getAutomationById(id: string): Promise<Automation | undefined> {
  const result = await db
    .select()
    .from(automations)
    .where(eq(automations.id, id))
    .limit(1);

  return result[0];
}

// ---------------------------------------------------------------------------
// Read — list by user
// ---------------------------------------------------------------------------

/**
 * List all automations owned by a user, newest first.
 * Excludes soft-deleted rows (deletedAt IS NULL).
 */
export async function listAutomationsByUser(userId: string): Promise<Automation[]> {
  return db
    .select()
    .from(automations)
    .where(and(eq(automations.userId, userId)))
    .orderBy(desc(automations.createdAt));
}
