/**
 * Deploy orchestrator — stitches template runner, credential injection, and
 * n8n workflow creation into a single atomic-ish pipeline.
 *
 * Pipeline (5 steps):
 *   1. Look up template in registry + validate config with template's Zod schema
 *   2. Generate n8n workflow JSON via template.generateWorkflow(validatedConfig)
 *   3. Inject real credential IDs + Gmail label IDs (second-pass substitution)
 *   4. POST workflow to n8n → returns n8nWorkflowId (workflow is INACTIVE)
 *   5. Insert `automations` row with status "inactive"
 *
 * Why "inactive" on creation:
 *   The user gets a review screen after deploy. They explicitly click "Activeren"
 *   to start the workflow running. This prevents the workflow from firing before
 *   the user has a chance to verify the config. See docs/05-user-flows.md.
 *
 * Rollback:
 *   If step 5 (DB insert) fails after step 4 (n8n create) succeeded, we
 *   attempt best-effort deleteWorkflow to avoid orphaned n8n workflows.
 *   Rollback failure is logged loudly (orphan telemetry) but the original
 *   DB error is still re-thrown — never swallow the caller's error.
 *
 * Logging:
 *   Success: { userId, templateSlug, n8nWorkflowId, durationMs } at info
 *   Failure: { userId, templateSlug, stage, error.code } at warn
 *   NEVER log raw config (may contain user PII).
 *
 * Error propagation:
 *   All errors from runner/injection/n8n bubble up as-is:
 *     TemplateNotFoundError, TemplateConfigInvalidError (runner)
 *     MissingConnectionError, UnresolvedPlaceholderError, NotImplementedError (injection)
 *     N8nError subclasses (n8n client)
 *   No new error classes are introduced here.
 */

import { logger } from "@/lib/logger";
import { createN8nClient } from "@/lib/n8n/client";
import { env } from "@/lib/env";
import { templates } from "@/lib/templates/registry";
import { N8nWorkflowSchema } from "@/lib/templates/types";
import {
  TemplateNotFoundError,
  TemplateConfigInvalidError,
} from "@/lib/templates/errors";
import { injectCredentialsAndLabels } from "@/lib/templates/credential-injection";
import { insertAutomation } from "@/lib/db/queries/automations";
import type { Automation } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Input type
// ---------------------------------------------------------------------------

export type DeployAutomationInput = {
  /** UUID of the authenticated user who owns this automation. */
  userId: string;
  /** Template registry key (e.g. "email-triage"). */
  templateSlug: string;
  /** Human-readable name for the automation (stored in DB + used as n8n workflow name). */
  name: string;
  /** Raw (unvalidated) user-supplied configuration object. */
  config: unknown;
};

// ---------------------------------------------------------------------------
// deployAutomation
// ---------------------------------------------------------------------------

/**
 * Deploy a new automation from a template + user-supplied config.
 *
 * Returns the newly inserted `automations` row with status = "inactive".
 *
 * @throws {TemplateNotFoundError}        if templateSlug is not registered
 * @throws {TemplateConfigInvalidError}   if config fails the template's Zod schema
 * @throws {MissingConnectionError}       if no active connection for user + provider
 * @throws {UnresolvedPlaceholderError}   if placeholders remain after injection
 * @throws {NotImplementedError}          if a deferred feature is required (e.g. Outlook)
 * @throws {N8nError} subclass            if n8n API calls fail
 * @throws {Error}                        if DB insert fails (after best-effort n8n rollback)
 */
export async function deployAutomation(
  input: DeployAutomationInput,
): Promise<Automation> {
  const { userId, templateSlug, name, config } = input;
  const startMs = Date.now();

  // ── Step 1: Look up template in registry ────────────────────────────────────
  logger.info(
    { userId, templateSlug, stage: "lookup" },
    "deploy: looking up template",
  );

  const template = templates[templateSlug];
  if (!template) {
    logger.warn(
      { userId, templateSlug, stage: "lookup", "error.code": "TEMPLATE_NOT_FOUND" },
      "deploy: template not found",
    );
    throw new TemplateNotFoundError(templateSlug);
  }

  // ── Step 2a: Validate config with template's Zod schema ─────────────────────
  logger.info(
    { userId, templateSlug, stage: "validate-config" },
    "deploy: validating config",
  );

  const parseResult = template.configSchema.safeParse(config);
  if (!parseResult.success) {
    logger.warn(
      {
        userId,
        templateSlug,
        stage: "validate-config",
        "error.code": "CONFIG_INVALID",
      },
      "deploy: config validation failed",
    );
    throw new TemplateConfigInvalidError(templateSlug, parseResult.error);
  }

  const validatedConfig: unknown = parseResult.data;

  // ── Step 2b: Generate n8n workflow JSON ──────────────────────────────────────
  logger.info(
    { userId, templateSlug, stage: "generate-workflow" },
    "deploy: generating workflow",
  );

  const rawWorkflow: unknown = template.generateWorkflow(validatedConfig);

  // Validate the generated workflow against the minimal N8nWorkflow schema.
  const workflowParseResult = N8nWorkflowSchema.safeParse(rawWorkflow);
  if (!workflowParseResult.success) {
    logger.error(
      {
        userId,
        templateSlug,
        stage: "generate-workflow",
        "error.code": "GENERATED_WORKFLOW_INVALID",
      },
      "deploy: generated workflow failed N8nWorkflow schema check — template bug",
    );
    throw new Error(
      `Template "${templateSlug}" generateWorkflow produced invalid workflow: ${workflowParseResult.error.message}`,
    );
  }

  const generatedWorkflow = workflowParseResult.data;
  generatedWorkflow.name = name;

  // ── Step 3: Inject credentials + labels ─────────────────────────────────────
  logger.info(
    { userId, templateSlug, stage: "inject-credentials" },
    "deploy: injecting credentials and labels",
  );

  // Determine mailbox from validated config.
  // The email-triage config schema has `mailbox` at the root level.
  // We cast via `unknown` after runtime check — config is already validated.
  const configWithMailbox = validatedConfig as Record<string, unknown>;
  const mailbox =
    typeof configWithMailbox["mailbox"] === "string" &&
    (configWithMailbox["mailbox"] === "gmail" ||
      configWithMailbox["mailbox"] === "outlook")
      ? (configWithMailbox["mailbox"] as "gmail" | "outlook")
      : "gmail";

  // May throw MissingConnectionError, NotImplementedError, UnresolvedPlaceholderError
  const readyWorkflow = await injectCredentialsAndLabels(generatedWorkflow, {
    userId,
    mailbox,
  });

  // ── Step 4: POST workflow to n8n ─────────────────────────────────────────────
  logger.info(
    { userId, templateSlug, stage: "n8n-create" },
    "deploy: creating workflow in n8n",
  );

  const n8nClient = createN8nClient({
    baseUrl: env.N8N_API_URL,
    apiKey: env.N8N_API_KEY,
  });

  const created = await n8nClient.createWorkflow({
    name: readyWorkflow.name,
    nodes: readyWorkflow.nodes as Record<string, unknown>[],
    connections: readyWorkflow.connections as Record<string, unknown>,
    settings: readyWorkflow.settings,
    staticData: readyWorkflow.staticData,
  });

  const n8nWorkflowId = created.id;

  logger.info(
    { userId, templateSlug, n8nWorkflowId, stage: "n8n-create" },
    "deploy: n8n workflow created (inactive)",
  );

  // ── Step 5: Insert automations row (with rollback on failure) ────────────────
  let automation: Automation;
  try {
    automation = await insertAutomation({
      userId,
      name,
      templateId: templateSlug,
      config: validatedConfig,
      n8nWorkflowId,
      status: "inactive",
    });
  } catch (dbErr: unknown) {
    // DB insert failed AFTER n8n workflow was created — must attempt rollback
    // to avoid orphaned n8n workflows.
    logger.warn(
      {
        userId,
        templateSlug,
        n8nWorkflowId,
        stage: "db-insert",
        "error.code":
          dbErr instanceof Error ? dbErr.name : "DB_INSERT_FAILED",
      },
      "deploy: DB insert failed after n8n create — attempting rollback",
    );

    try {
      await n8nClient.deleteWorkflow(n8nWorkflowId);
      logger.info(
        { userId, templateSlug, n8nWorkflowId, stage: "rollback" },
        "deploy: rollback succeeded — n8n workflow deleted",
      );
    } catch (rollbackErr: unknown) {
      // Log loudly (orphan-workflow telemetry) but do NOT swallow the original
      // DB error — the caller needs to know what actually failed.
      logger.error(
        {
          userId,
          templateSlug,
          n8nWorkflowId,
          stage: "rollback",
          rollbackError:
            rollbackErr instanceof Error
              ? rollbackErr.message
              : String(rollbackErr),
        },
        "deploy: rollback FAILED — n8n workflow may be orphaned",
      );
    }

    // Re-throw the original DB error (not the rollback error).
    throw dbErr;
  }

  const durationMs = Date.now() - startMs;
  logger.info(
    { userId, templateSlug, n8nWorkflowId, durationMs },
    "deploy: automation deployed successfully",
  );

  return automation;
}
