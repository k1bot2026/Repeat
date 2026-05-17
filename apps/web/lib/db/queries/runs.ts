/**
 * Query helpers for the `runs` table.
 *
 * All helpers are intentionally simple — one concern per function.
 *
 * TASK-024: initial implementation.
 *
 * Unique constraint: (automation_id, n8n_execution_id)
 * The `upsertRunFromExecution` helper relies on this constraint for safe
 * idempotent upserts. See migration 0004.
 */

import { eq, desc } from "drizzle-orm";
import { db } from "@/lib/db";
import { runs, automations, type Run } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Input type for upserts
// ---------------------------------------------------------------------------

export type UpsertRunInput = {
  automationId: string;
  n8nExecutionId: string;
  status: "running" | "success" | "failed" | "cancelled";
  startedAt: Date;
  finishedAt: Date | null;
  durationMs: number | null;
  errorMessage: string | null;
  errorDetails: unknown | null;
  itemsProcessed: number | null;
};

// ---------------------------------------------------------------------------
// upsertRunFromExecution
// ---------------------------------------------------------------------------

/**
 * Insert a run row, or update it if a row with the same
 * (automation_id, n8n_execution_id) already exists.
 *
 * This is idempotent: calling it multiple times with the same execution
 * produces exactly one row (the last write wins for mutable fields).
 *
 * Relies on the unique index `runs_automation_n8n_execution_unique`
 * (migration 0004).
 */
export async function upsertRunFromExecution(
  input: UpsertRunInput,
): Promise<Run> {
  const {
    automationId,
    n8nExecutionId,
    status,
    startedAt,
    finishedAt,
    durationMs,
    errorMessage,
    errorDetails,
    itemsProcessed,
  } = input;

  const result = await db
    .insert(runs)
    .values({
      automationId,
      n8nExecutionId,
      status,
      startedAt,
      finishedAt: finishedAt ?? undefined,
      durationMs: durationMs ?? undefined,
      errorMessage: errorMessage ?? undefined,
      errorDetails: errorDetails ?? undefined,
      itemsProcessed: itemsProcessed ?? undefined,
    })
    .onConflictDoUpdate({
      target: [runs.automationId, runs.n8nExecutionId],
      set: {
        status,
        finishedAt: finishedAt ?? undefined,
        durationMs: durationMs ?? undefined,
        errorMessage: errorMessage ?? undefined,
        errorDetails: errorDetails ?? undefined,
        itemsProcessed: itemsProcessed ?? undefined,
      },
    })
    .returning();

  const row = result[0];
  if (!row) {
    throw new Error(
      `upsertRunFromExecution: DB returned no row for execution "${n8nExecutionId}"`,
    );
  }
  return row;
}

// ---------------------------------------------------------------------------
// listRunsByAutomation
// ---------------------------------------------------------------------------

/**
 * List runs for an automation, newest first.
 *
 * @param automationId - The automation's UUID.
 * @param limit        - Maximum rows to return (default: 20).
 */
export async function listRunsByAutomation(
  automationId: string,
  limit = 20,
): Promise<Run[]> {
  return db
    .select()
    .from(runs)
    .where(eq(runs.automationId, automationId))
    .orderBy(desc(runs.startedAt))
    .limit(limit);
}

// ---------------------------------------------------------------------------
// getMostRecentRun
// ---------------------------------------------------------------------------

/**
 * Return the most recent run for an automation, or undefined if none exist.
 * Useful for "Laatste keer gedraaid" display on the detail sidebar.
 */
export async function getMostRecentRun(
  automationId: string,
): Promise<Run | undefined> {
  const result = await db
    .select()
    .from(runs)
    .where(eq(runs.automationId, automationId))
    .orderBy(desc(runs.startedAt))
    .limit(1);

  return result[0];
}

// ---------------------------------------------------------------------------
// updateAutomationLastRunAt (side-effect helper used by sync)
// ---------------------------------------------------------------------------

/**
 * Update `automations.last_run_at` to the given timestamp.
 *
 * Called by syncRunsForAutomation after a successful sync that yielded ≥1 run.
 */
export async function updateAutomationLastRunAt(
  automationId: string,
  lastRunAt: Date,
): Promise<void> {
  await db
    .update(automations)
    .set({ lastRunAt, updatedAt: new Date() })
    .where(eq(automations.id, automationId));
}
