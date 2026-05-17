/**
 * Zod schemas and TypeScript types for the n8n REST API client.
 *
 * Coverage: the endpoints needed for PoC (workflows, executions, credentials).
 * Workflow JSON body (`nodes`, `connections`, `settings`) is kept permissive
 * (`z.unknown()`) because template tasks (weeks 3–4) will tighten those schemas
 * per template.
 *
 * All types are inferred from Zod so runtime validation and static types stay
 * in sync automatically.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

/** n8n uses string IDs throughout (numeric strings or UUIDs depending on version). */
const IdSchema = z.string().min(1);

// ---------------------------------------------------------------------------
// Workflow schemas
// ---------------------------------------------------------------------------

/**
 * Minimal workflow node representation.
 * Template tasks will refine this further; we keep it loose for now.
 */
export const N8nNodeSchema = z.record(z.string(), z.unknown());

/**
 * Workflow connections map.
 * Shape: `{ [sourceNodeName]: { [outputType]: [Array<{ node, type, index }>] } }`
 * Kept as unknown for the same reason as nodes above.
 */
export const N8nConnectionsSchema = z.record(z.string(), z.unknown());

/**
 * Input schema for `createWorkflow`.
 * Matches the n8n POST /workflows request body.
 */
export const CreateWorkflowInputSchema = z.object({
  name: z.string().min(1, "Workflow name must not be empty"),
  nodes: z.array(N8nNodeSchema),
  connections: N8nConnectionsSchema,
  settings: z.record(z.string(), z.unknown()).optional(),
  staticData: z.unknown().optional(),
  tags: z.array(z.string()).optional(),
});

export type CreateWorkflowInput = z.infer<typeof CreateWorkflowInputSchema>;

/**
 * Output schema for workflow responses (GET /workflows/:id, POST /workflows, etc.).
 * `active` defaults to false — n8n returns it as boolean.
 */
export const WorkflowSchema = z.object({
  id: IdSchema,
  name: z.string(),
  active: z.boolean(),
  nodes: z.array(N8nNodeSchema),
  connections: N8nConnectionsSchema,
  settings: z.record(z.string(), z.unknown()).optional(),
  staticData: z.unknown().optional(),
  tags: z.array(z.string()).optional(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type Workflow = z.infer<typeof WorkflowSchema>;

// ---------------------------------------------------------------------------
// Execution schemas
// ---------------------------------------------------------------------------

export const ExecutionStatusSchema = z.enum([
  "error",
  "success",
  "waiting",
  "running",
  "canceled",
]);

export type ExecutionStatus = z.infer<typeof ExecutionStatusSchema>;

/**
 * Output schema for GET /executions/:id.
 */
export const ExecutionSchema = z.object({
  id: IdSchema,
  finished: z.boolean(),
  mode: z.string(),
  startedAt: z.string(),
  stoppedAt: z.string().optional().nullable(),
  workflowId: IdSchema,
  status: ExecutionStatusSchema.optional(),
  data: z.unknown().optional(),
});

export type Execution = z.infer<typeof ExecutionSchema>;

/**
 * Input options for `listExecutions`.
 */
export const ListExecutionsInputSchema = z.object({
  workflowId: IdSchema,
  limit: z.number().int().positive().max(250).optional(),
  cursor: z.string().optional(),
  includeData: z.boolean().optional(),
  status: ExecutionStatusSchema.optional(),
});

export type ListExecutionsInput = z.infer<typeof ListExecutionsInputSchema>;

/**
 * Output schema for GET /executions (paginated list).
 */
export const ExecutionListSchema = z.object({
  data: z.array(ExecutionSchema),
  nextCursor: z.string().optional().nullable(),
});

export type ExecutionList = z.infer<typeof ExecutionListSchema>;

// ---------------------------------------------------------------------------
// Credential schemas
// ---------------------------------------------------------------------------

/**
 * Input schema for `createCredential`.
 * Matches n8n POST /credentials request body.
 */
export const CreateCredentialInputSchema = z.object({
  name: z.string().min(1, "Credential name must not be empty"),
  type: z.string().min(1, "Credential type must not be empty"),
  data: z.record(z.string(), z.unknown()),
});

export type CreateCredentialInput = z.infer<typeof CreateCredentialInputSchema>;

/**
 * Output schema for credential responses.
 * n8n redacts the `data` field in responses — we keep it optional.
 */
export const CredentialSchema = z.object({
  id: IdSchema,
  name: z.string(),
  type: z.string(),
  createdAt: z.string().optional(),
  updatedAt: z.string().optional(),
});

export type Credential = z.infer<typeof CredentialSchema>;

// ---------------------------------------------------------------------------
// Client config schema (validated at factory time)
// ---------------------------------------------------------------------------

export const N8nClientConfigSchema = z.object({
  /** Base URL of the n8n instance WITHOUT `/api/v1` — e.g. `https://n8n.example.com`. */
  baseUrl: z.string().url("baseUrl must be a valid URL"),
  /** n8n API key, passed as `X-N8N-API-KEY`. */
  apiKey: z.string().min(1, "apiKey must not be empty"),
  /** Request timeout in milliseconds. Default: 30_000. */
  timeoutMs: z.number().int().positive().optional(),
  /** Number of retries on 5xx / network errors (exponential backoff). Default: 2. */
  retries: z.number().int().min(0).max(10).optional(),
});

export type N8nClientConfig = z.infer<typeof N8nClientConfigSchema>;
