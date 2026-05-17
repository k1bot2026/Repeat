/**
 * On-demand run sync — fetch recent executions from n8n and upsert into the
 * local `runs` table.
 *
 * Design: called synchronously on each detail-page load (TASK-024).
 * No webhooks, no background poller — simplest viable mechanism for the PoC.
 * If n8n is unavailable the page still renders with stale local data.
 *
 * See docs/05-user-flows.md and TASK-024 spec for rationale.
 */

import { logger } from "@/lib/logger";
import { createN8nClient } from "@/lib/n8n/client";
import { env } from "@/lib/env";
import {
  upsertRunFromExecution,
  updateAutomationLastRunAt,
  type UpsertRunInput,
} from "@/lib/db/queries/runs";
import type { Automation } from "@/lib/db/schema";
import type { Execution } from "@/lib/n8n/types";
import { translateExecutionError } from "@/lib/errors/translate";

// ---------------------------------------------------------------------------
// Status mapping
// ---------------------------------------------------------------------------

/**
 * Map n8n Execution fields to our internal run status.
 *
 * n8n status logic:
 *   - finished === true && stoppedAt && data has error → "failed"
 *   - finished === true && stoppedAt                  → "success"
 *   - finished === false                              → "running"
 *   - n8n also exposes status = "canceled" for manual cancellation → "cancelled"
 */
function mapStatus(
  execution: Execution,
): "running" | "success" | "failed" | "cancelled" {
  // Explicit "canceled" status from n8n API
  if (execution.status === "canceled") {
    return "cancelled";
  }

  if (!execution.finished) {
    return "running";
  }

  // finished === true — check for error in resultData
  if (hasError(execution.data)) {
    return "failed";
  }

  return "success";
}

/**
 * Return true if the n8n execution data contains a resultData error.
 * We inspect the raw shape of execution.data without importing a tight schema;
 * n8n's data shape is complex and varies by version.
 */
function hasError(data: unknown): boolean {
  if (data === null || typeof data !== "object") return false;
  const d = data as Record<string, unknown>;
  const resultData = d["resultData"];
  if (resultData === null || typeof resultData !== "object") return false;
  const rd = resultData as Record<string, unknown>;
  return rd["error"] !== undefined && rd["error"] !== null;
}

// ---------------------------------------------------------------------------
// itemsProcessed heuristic
// ---------------------------------------------------------------------------

/**
 * Extract the number of items processed from the n8n execution data.
 *
 * HEURISTIC: We count the length of the first-node output array in runData.
 * This is a reasonable proxy for "how many things were handled" for email-triage
 * (Gmail trigger fans out per email), but may be inaccurate for templates where
 * the first node emits a single batch item. Per-template extractors can land
 * post-PoC if needed.
 *
 * Returns null if the shape doesn't match (any access fails gracefully).
 */
export function extractItemsProcessed(data: unknown): number | null {
  try {
    if (data === null || typeof data !== "object") return null;
    const d = data as Record<string, unknown>;

    const resultData = d["resultData"];
    if (resultData === null || typeof resultData !== "object") return null;

    const rd = resultData as Record<string, unknown>;
    const runData = rd["runData"];
    if (runData === null || typeof runData !== "object") return null;

    const run = runData as Record<string, unknown>;
    // Take the first node name (key order is insertion order in n8n's output)
    const firstNodeKey = Object.keys(run)[0];
    if (!firstNodeKey) return null;

    const nodeRuns = run[firstNodeKey];
    if (!Array.isArray(nodeRuns) || nodeRuns.length === 0) return null;

    // Each nodeRun is an array of output arrays: nodeRun[0][outputIndex] = items[]
    const firstRun = nodeRuns[0] as unknown;
    if (!Array.isArray(firstRun)) return null;

    const firstOutput = firstRun[0] as unknown;
    if (
      firstOutput !== null &&
      typeof firstOutput === "object" &&
      "data" in (firstOutput as Record<string, unknown>)
    ) {
      const outputData = (firstOutput as Record<string, unknown>)["data"];
      if (
        outputData !== null &&
        typeof outputData === "object" &&
        "main" in (outputData as Record<string, unknown>)
      ) {
        const main = (outputData as Record<string, unknown>)["main"];
        if (Array.isArray(main) && Array.isArray(main[0])) {
          return (main[0] as unknown[]).length;
        }
      }
    }

    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// extractErrorDetails
// ---------------------------------------------------------------------------

function extractErrorDetails(execution: Execution): unknown | null {
  if (!hasError(execution.data)) return null;
  try {
    const d = execution.data as Record<string, unknown>;
    const rd = d["resultData"] as Record<string, unknown>;
    return rd["error"] ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// mapExecutionToRun
// ---------------------------------------------------------------------------

/**
 * Map a single n8n Execution to a UpsertRunInput.
 *
 * Pure function — exported for unit testing.
 */
export function mapExecutionToRun(
  execution: Execution,
  automationId: string,
): UpsertRunInput {
  const startedAt = new Date(execution.startedAt);
  const finishedAt =
    execution.stoppedAt != null ? new Date(execution.stoppedAt) : null;

  const durationMs =
    finishedAt !== null
      ? finishedAt.getTime() - startedAt.getTime()
      : null;

  const status = mapStatus(execution);

  const errorDetails = extractErrorDetails(execution);

  // Populate errorMessage with a Dutch user-facing message via TASK-025
  // error translation layer. Falls back to the generic execution-failure
  // message when the payload doesn't match a specific error pattern.
  const errorMessage =
    status === "failed"
      ? translateExecutionError(errorDetails).userMessage
      : null;

  return {
    automationId,
    n8nExecutionId: execution.id,
    status,
    startedAt,
    finishedAt,
    durationMs,
    errorMessage,
    errorDetails,
    itemsProcessed: extractItemsProcessed(execution.data),
  };
}

// ---------------------------------------------------------------------------
// syncRunsForAutomation
// ---------------------------------------------------------------------------

export type SyncResult = {
  synced: number;
};

/**
 * Fetch up to 20 recent executions from n8n for the given automation and
 * upsert them into the local `runs` table.
 *
 * - Skips work when automation.n8nWorkflowId is null (draft state).
 * - Catches ALL errors from n8n and DB — sync MUST NOT throw to the API route.
 *   If n8n is down the page shows stale data; the user can click "Ververs" later.
 * - Updates `automations.last_run_at` when ≥1 row was synced.
 */
export async function syncRunsForAutomation(
  automation: Automation,
): Promise<SyncResult> {
  const { id: automationId, n8nWorkflowId } = automation;

  // Draft automations have no n8n workflow yet — nothing to sync.
  if (!n8nWorkflowId) {
    logger.debug(
      { automationId },
      "syncRuns: skipping — automation has no n8nWorkflowId",
    );
    return { synced: 0 };
  }

  try {
    const n8nClient = createN8nClient({
      baseUrl: env.N8N_API_URL,
      apiKey: env.N8N_API_KEY,
    });

    const execList = await n8nClient.listExecutions({
      workflowId: n8nWorkflowId,
      limit: 20,
      includeData: true,
    });

    const executions = execList.data;

    if (executions.length === 0) {
      return { synced: 0 };
    }

    // Upsert all executions concurrently.
    await Promise.all(
      executions.map((execution) =>
        upsertRunFromExecution(mapExecutionToRun(execution, automationId)),
      ),
    );

    // Update last_run_at to the most recent startedAt.
    const mostRecentStartedAt = executions.reduce<Date | null>((latest, ex) => {
      const d = new Date(ex.startedAt);
      return latest === null || d > latest ? d : latest;
    }, null);

    if (mostRecentStartedAt !== null) {
      await updateAutomationLastRunAt(automationId, mostRecentStartedAt);
    }

    logger.info(
      { automationId, synced: executions.length },
      "syncRuns: synced executions",
    );

    return { synced: executions.length };
  } catch (error: unknown) {
    // Log but never throw — sync failure is graceful degradation, not a fatal error.
    logger.warn(
      {
        automationId,
        error:
          error instanceof Error
            ? { name: error.name, message: error.message }
            : String(error),
      },
      "syncRuns: failed — page will show stale data",
    );
    return { synced: 0 };
  }
}
