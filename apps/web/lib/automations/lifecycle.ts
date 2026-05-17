/**
 * Automation lifecycle functions — activate, deactivate, delete, get, list.
 *
 * Authorization:
 *   Every function accepts a `userId` parameter and verifies that
 *   `automation.userId === userId` before performing any action.
 *   This keeps authz co-located with data access rather than in middleware.
 *
 * n8n status mirror:
 *   `automations.status` is our DB truth, updated at activate/deactivate time.
 *   We don't poll n8n — we trust our DB because we control the writes.
 *   Out-of-band deactivation in n8n will result in stale status; that's a
 *   known PoC limitation. Sync is post-PoC.
 *
 * Delete idempotency:
 *   404 from n8n on deleteWorkflow = "already gone, continue".
 *   We still delete the DB row in that case.
 *
 * Logging:
 *   Info on success. Warn on failure (without config).
 */

import { logger } from "@/lib/logger";
import { createN8nClient } from "@/lib/n8n/client";
import { env } from "@/lib/env";
import { N8nNotFoundError } from "@/lib/n8n/errors";
import {
  getAutomationById,
  updateAutomationStatus,
  deleteAutomationById,
  listAutomationsByUser,
} from "@/lib/db/queries/automations";
import type { Automation } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/**
 * Load and authorize an automation row.
 * Throws a typed error if not found or if userId doesn't match.
 */
async function loadAndAuthorize(
  automationId: string,
  userId: string,
): Promise<Automation> {
  const automation = await getAutomationById(automationId);

  if (!automation) {
    throw new AutomationNotFoundError(automationId);
  }

  if (automation.userId !== userId) {
    // Do not reveal existence of other users' automations.
    throw new AutomationNotFoundError(automationId);
  }

  return automation;
}

function n8nClient() {
  return createN8nClient({
    baseUrl: env.N8N_API_URL,
    apiKey: env.N8N_API_KEY,
  });
}

// ---------------------------------------------------------------------------
// Error types
// ---------------------------------------------------------------------------

/**
 * Thrown when an automation is not found or the requesting user does not own it.
 * We unify both cases to avoid leaking existence of other users' automations.
 */
export class AutomationNotFoundError extends Error {
  readonly automationId: string;

  constructor(automationId: string) {
    super(`Automation not found: "${automationId}"`);
    this.name = "AutomationNotFoundError";
    this.automationId = automationId;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// activateAutomation
// ---------------------------------------------------------------------------

/**
 * Activate an automation:
 *   1. Load automation row; verify ownership
 *   2. Call n8nClient.activateWorkflow
 *   3. Update automations.status = "active"
 *   4. Return updated row
 *
 * @throws {AutomationNotFoundError}   if not found or not owned by userId
 * @throws {N8nError} subclass         if n8n activation fails
 */
export async function activateAutomation(
  automationId: string,
  userId: string,
): Promise<Automation> {
  const automation = await loadAndAuthorize(automationId, userId);

  const n8nWorkflowId = automation.n8nWorkflowId;
  if (!n8nWorkflowId) {
    throw new Error(
      `Automation "${automationId}" has no n8nWorkflowId — cannot activate`,
    );
  }

  logger.info(
    { userId, automationId, n8nWorkflowId, stage: "activate" },
    "lifecycle: activating workflow",
  );

  await n8nClient().activateWorkflow(n8nWorkflowId);

  const updated = await updateAutomationStatus(automationId, "active");

  logger.info(
    { userId, automationId, n8nWorkflowId, stage: "activate" },
    "lifecycle: automation activated",
  );

  return updated;
}

// ---------------------------------------------------------------------------
// deactivateAutomation
// ---------------------------------------------------------------------------

/**
 * Deactivate an automation:
 *   1. Load automation row; verify ownership
 *   2. Call n8nClient.deactivateWorkflow
 *   3. Update automations.status = "inactive"
 *   4. Return updated row
 *
 * @throws {AutomationNotFoundError}   if not found or not owned by userId
 * @throws {N8nError} subclass         if n8n deactivation fails
 */
export async function deactivateAutomation(
  automationId: string,
  userId: string,
): Promise<Automation> {
  const automation = await loadAndAuthorize(automationId, userId);

  const n8nWorkflowId = automation.n8nWorkflowId;
  if (!n8nWorkflowId) {
    throw new Error(
      `Automation "${automationId}" has no n8nWorkflowId — cannot deactivate`,
    );
  }

  logger.info(
    { userId, automationId, n8nWorkflowId, stage: "deactivate" },
    "lifecycle: deactivating workflow",
  );

  await n8nClient().deactivateWorkflow(n8nWorkflowId);

  const updated = await updateAutomationStatus(automationId, "inactive");

  logger.info(
    { userId, automationId, n8nWorkflowId, stage: "deactivate" },
    "lifecycle: automation deactivated",
  );

  return updated;
}

// ---------------------------------------------------------------------------
// deleteAutomation
// ---------------------------------------------------------------------------

/**
 * Delete an automation:
 *   1. Load automation row; verify ownership
 *   2. Call n8nClient.deleteWorkflow (404 = already gone, continue)
 *   3. Hard-delete the automations row
 *
 * @throws {AutomationNotFoundError}   if not found or not owned by userId
 * @throws {N8nError} subclass         if n8n deletion fails (non-404)
 */
export async function deleteAutomation(
  automationId: string,
  userId: string,
): Promise<void> {
  const automation = await loadAndAuthorize(automationId, userId);

  const n8nWorkflowId = automation.n8nWorkflowId;

  if (n8nWorkflowId) {
    logger.info(
      { userId, automationId, n8nWorkflowId, stage: "delete" },
      "lifecycle: deleting workflow from n8n",
    );

    try {
      await n8nClient().deleteWorkflow(n8nWorkflowId);
    } catch (err: unknown) {
      // 404 = workflow already gone in n8n — treat as success (idempotent).
      if (err instanceof N8nNotFoundError) {
        logger.info(
          { userId, automationId, n8nWorkflowId, stage: "delete" },
          "lifecycle: n8n workflow already gone (404) — continuing with DB delete",
        );
      } else {
        // Non-404 error — propagate.
        logger.warn(
          {
            userId,
            automationId,
            n8nWorkflowId,
            stage: "delete",
            "error.code":
              err instanceof Error ? err.name : "N8N_DELETE_FAILED",
          },
          "lifecycle: n8n workflow deletion failed",
        );
        throw err;
      }
    }
  }

  await deleteAutomationById(automationId);

  logger.info(
    { userId, automationId, n8nWorkflowId: n8nWorkflowId ?? "(none)", stage: "delete" },
    "lifecycle: automation deleted",
  );
}

// ---------------------------------------------------------------------------
// getAutomation
// ---------------------------------------------------------------------------

/**
 * Get a single automation by id, authz-gated to the requesting user.
 * Returns null if not found or not owned by userId.
 */
export async function getAutomation(
  automationId: string,
  userId: string,
): Promise<Automation | null> {
  const automation = await getAutomationById(automationId);

  if (!automation) return null;
  if (automation.userId !== userId) return null;

  return automation;
}

// ---------------------------------------------------------------------------
// listAutomationsForUser
// ---------------------------------------------------------------------------

/**
 * List all automations for a user, ordered by created_at DESC.
 */
export async function listAutomationsForUser(
  userId: string,
): Promise<Automation[]> {
  return listAutomationsByUser(userId);
}
