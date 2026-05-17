/**
 * Core types for the Repeat template system.
 *
 * TemplateDefinition<TConfig> is the contract each template implements:
 *   - configSchema: Zod schema that validates user-supplied config
 *   - generateWorkflow: pure function that maps valid config → n8n workflow JSON
 *
 * N8nWorkflow is the minimal shape expected by the n8n REST API for
 * POST /workflows. Template tasks tighten individual node schemas; we keep
 * nodes/connections permissive here so the runner stays stable.
 */

import { type z } from "zod";
import { z as zod } from "zod";

// ---------------------------------------------------------------------------
// N8nWorkflow — minimal schema accepted by n8n POST /workflows
// ---------------------------------------------------------------------------

/**
 * Minimal n8n workflow shape accepted by the runner.
 * Deliberately loose: template-specific tasks own the inner node/connection schemas.
 */
export const N8nWorkflowSchema = zod.object({
  name: zod.string().min(1, "Workflow name must not be empty"),
  nodes: zod.array(zod.unknown()),
  connections: zod.unknown(),
  settings: zod.record(zod.string(), zod.unknown()).optional(),
  staticData: zod.unknown().optional(),
});

export type N8nWorkflow = z.infer<typeof N8nWorkflowSchema>;

// ---------------------------------------------------------------------------
// TemplateDefinition<TConfig>
// ---------------------------------------------------------------------------

/**
 * Contract that every Repeat template must satisfy.
 *
 * @template TConfig - The validated config type, inferred from configSchema.
 *
 * @example
 *   const emailTriageTemplate: TemplateDefinition<EmailTriageConfig> = {
 *     id: "email-triage",
 *     name: "E-mail triage",
 *     configSchema: EmailTriageConfigSchema,
 *     generateWorkflow: (config) => ({ ... }),
 *   };
 */
export interface TemplateDefinition<TConfig> {
  /** Unique identifier used as the registry key (e.g. "email-triage"). */
  id: string;

  /** Human-readable name for logging / debugging (never shown to users as-is). */
  name: string;

  /**
   * Zod schema for the user-supplied configuration.
   * The runner parses user input against this schema before calling generateWorkflow.
   */
  configSchema: z.ZodType<TConfig>;

  /**
   * Pure function: maps validated config → n8n workflow JSON.
   * Must not perform I/O or have side effects.
   *
   * @param config - Config that has already been validated by configSchema.
   * @returns      - A valid N8nWorkflow object ready for POST /api/v1/workflows.
   */
  generateWorkflow: (config: TConfig) => N8nWorkflow;
}
