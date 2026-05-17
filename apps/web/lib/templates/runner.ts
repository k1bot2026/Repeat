/**
 * Template runner — the central abstraction for creating automations.
 *
 * createAutomation() orchestrates the full 7-step flow:
 *   1. Look up template in registry (throws TemplateNotFoundError if missing)
 *   2. Validate user config with template's Zod schema (throws TemplateConfigInvalidError)
 *   3. Generate n8n workflow JSON via template.generateWorkflow(parsedConfig)
 *   4. Create workflow in n8n via REST API
 *   5. Activate workflow in n8n
 *   6. Persist `automations` row in our database
 *   7. Return { automationId, n8nWorkflowId, status }
 *
 * Rollback:
 *   If step 5 or 6 fails after step 4 succeeded, we best-effort delete the
 *   n8n workflow to avoid orphaned workflows.  "Best-effort" means we log and
 *   swallow any deleteWorkflow error, then re-throw the original error.
 *   This is intentionally not a distributed transaction — acceptable for PoC.
 *
 * Logging:
 *   Every step is logged at info level with template_id + user_id (non-PII).
 *   Full config is NEVER logged (may contain user-sensitive data).
 */

import { db } from "@/lib/db";
import { automations } from "@/lib/db/schema";
import { createN8nClient } from "@/lib/n8n/client";
import { logger } from "@/lib/logger";
import { templates, type AnyTemplateDefinition } from "@/lib/templates/registry";
import { N8nWorkflowSchema } from "@/lib/templates/types";
import {
  TemplateNotFoundError,
  TemplateConfigInvalidError,
} from "@/lib/templates/errors";

// ---------------------------------------------------------------------------
// Input / output types
// ---------------------------------------------------------------------------

export interface CreateAutomationInput {
  /** UUID of the authenticated user who owns this automation. */
  userId: string;
  /** Template registry key (e.g. "email-triage"). */
  templateId: string;
  /** Raw (unvalidated) user-supplied configuration object. */
  config: unknown;
  /** Base URL of the n8n instance WITHOUT `/api/v1` (e.g. "https://n8n.example.com"). */
  n8nBaseUrl: string;
  /** n8n API key passed as `X-N8N-API-KEY`. */
  n8nApiKey: string;
  /**
   * Display name for this automation (stored in our DB and used as the n8n
   * workflow name).  Surfaced in the user's dashboard (in Dutch by the UI layer).
   */
  name: string;
}

export interface CreateAutomationResult {
  /** UUID of the newly inserted `automations` row. */
  automationId: string;
  /** n8n workflow ID returned by the n8n REST API. */
  n8nWorkflowId: string;
  /** Always "active" on success. */
  status: "active";
}

// ---------------------------------------------------------------------------
// createAutomation
// ---------------------------------------------------------------------------

/**
 * Create an automation from a template and user-supplied config.
 *
 * @throws {TemplateNotFoundError}   if `templateId` is not in the registry.
 * @throws {TemplateConfigInvalidError} if `config` fails the template's Zod schema.
 * @throws {N8nError subclass}       if n8n API calls fail (after best-effort rollback).
 */
export async function createAutomation(
  input: CreateAutomationInput,
): Promise<CreateAutomationResult> {
  const { userId, templateId, config, n8nBaseUrl, n8nApiKey, name } = input;

  // ── Step 1: Lookup template ────────────────────────────────────────────────
  logger.info({ userId, templateId, step: "lookup" }, "runner: looking up template");

  const template: AnyTemplateDefinition | undefined = templates[templateId];
  if (!template) {
    logger.warn({ userId, templateId, step: "lookup" }, "runner: template not found");
    throw new TemplateNotFoundError(templateId);
  }

  // ── Step 2: Validate config with template's Zod schema ────────────────────
  logger.info({ userId, templateId, step: "validate-config" }, "runner: validating config");

  const parseResult = template.configSchema.safeParse(config);
  if (!parseResult.success) {
    logger.warn(
      { userId, templateId, step: "validate-config", issues: parseResult.error.issues },
      "runner: config validation failed",
    );
    throw new TemplateConfigInvalidError(templateId, parseResult.error);
  }

  const parsedConfig: unknown = parseResult.data;

  // ── Step 3: Generate n8n workflow JSON ─────────────────────────────────────
  logger.info({ userId, templateId, step: "generate-workflow" }, "runner: generating workflow");

  // parsedConfig has already been validated by configSchema.safeParse().
  // The any registry type means generateWorkflow accepts it without a cast.
  const rawWorkflow: unknown = template.generateWorkflow(parsedConfig);

  // Validate the generated workflow against our minimal N8nWorkflow schema.
  // This catches bugs in template implementations early.
  const workflowParseResult = N8nWorkflowSchema.safeParse(rawWorkflow);
  if (!workflowParseResult.success) {
    logger.error(
      { userId, templateId, step: "generate-workflow", issues: workflowParseResult.error.issues },
      "runner: generated workflow failed N8nWorkflow schema check — template bug",
    );
    // Propagate as an internal error; not a user config problem.
    throw new Error(
      `Template "${templateId}" generateWorkflow produced invalid workflow: ${workflowParseResult.error.message}`,
    );
  }

  const workflow = workflowParseResult.data;

  // Use the caller-supplied name as the workflow name (overrides template default if any).
  workflow.name = name;

  // ── Step 4: Create workflow in n8n ─────────────────────────────────────────
  logger.info({ userId, templateId, step: "n8n-create" }, "runner: creating n8n workflow");

  const client = createN8nClient({ baseUrl: n8nBaseUrl, apiKey: n8nApiKey });

  const created = await client.createWorkflow({
    name: workflow.name,
    nodes: workflow.nodes as Record<string, unknown>[],
    connections: workflow.connections as Record<string, unknown>,
    settings: workflow.settings,
    staticData: workflow.staticData,
  });

  const n8nWorkflowId = created.id;

  logger.info(
    { userId, templateId, n8nWorkflowId, step: "n8n-create" },
    "runner: n8n workflow created",
  );

  // ── Steps 5 + 6 with rollback on failure ──────────────────────────────────
  // Step 4 succeeded; if steps 5 or 6 fail we must delete the n8n workflow.

  try {
    // ── Step 5: Activate workflow ──────────────────────────────────────────
    logger.info(
      { userId, templateId, n8nWorkflowId, step: "n8n-activate" },
      "runner: activating n8n workflow",
    );

    await client.activateWorkflow(n8nWorkflowId);

    logger.info(
      { userId, templateId, n8nWorkflowId, step: "n8n-activate" },
      "runner: n8n workflow activated",
    );

    // ── Step 6: Persist automations row ────────────────────────────────────
    logger.info(
      { userId, templateId, n8nWorkflowId, step: "db-insert" },
      "runner: inserting automations row",
    );

    const inserted = await db
      .insert(automations)
      .values({
        userId,
        name,
        templateId,
        config: JSON.stringify(parsedConfig),
        n8nWorkflowId,
        status: "active",
      })
      .returning({ id: automations.id });

    const automationId = inserted[0]?.id;
    if (!automationId) {
      // Should never happen — returning() always returns the inserted row.
      throw new Error("DB insert returned no row id");
    }

    logger.info(
      { userId, templateId, n8nWorkflowId, automationId, step: "db-insert" },
      "runner: automations row inserted",
    );

    // ── Step 7: Return result ───────────────────────────────────────────────
    return {
      automationId,
      n8nWorkflowId,
      status: "active",
    };
  } catch (err: unknown) {
    // Best-effort rollback: delete the n8n workflow we just created.
    logger.warn(
      { userId, templateId, n8nWorkflowId, step: "rollback", error: String(err) },
      "runner: step 5/6 failed — attempting best-effort n8n workflow deletion",
    );

    try {
      await client.deleteWorkflow(n8nWorkflowId);
      logger.info(
        { userId, templateId, n8nWorkflowId, step: "rollback" },
        "runner: rollback succeeded — n8n workflow deleted",
      );
    } catch (rollbackErr: unknown) {
      // Log and swallow; the original error is more important.
      logger.error(
        {
          userId,
          templateId,
          n8nWorkflowId,
          step: "rollback",
          rollbackError: String(rollbackErr),
        },
        "runner: rollback failed — n8n workflow may be orphaned",
      );
    }

    // Re-throw the original error.
    throw err;
  }
}
