-- Migration 0004: Add unique index on runs(automation_id, n8n_execution_id)
-- Added in TASK-024 (run history sync + display).
--
-- This constraint is load-bearing: syncRunsForAutomation is called on every detail
-- page load and uses onConflictDoUpdate keyed on this pair. Without the constraint,
-- Drizzle's onConflictDoUpdate has nothing to conflict on, and the same execution
-- would be inserted as a duplicate row on every page load.
--
-- Using a UNIQUE INDEX (rather than a table-level constraint) so that rows where
-- n8n_execution_id IS NULL (pre-n8n-ack runs) do NOT conflict with each other
-- (NULL != NULL in SQL unique constraints — nulls are always distinct).

CREATE UNIQUE INDEX "runs_automation_n8n_execution_unique"
  ON "runs" ("automation_id", "n8n_execution_id");
