/**
 * n8n REST API client factory.
 *
 * Design decisions:
 * - No global singleton — every call site provides `{ baseUrl, apiKey }`.
 *   This supports per-tenant n8n instances (see docs/02-architecture.md Decision 1).
 * - Native `fetch` only (Node 20+ built-in). No axios/node-fetch/got/ofetch.
 * - All inputs validated with Zod before the request is made.
 * - All outputs validated with Zod after parsing the response body.
 * - Retries (default 2) with exponential backoff on 5xx + network errors.
 * - Timeout (default 30 s) via AbortController.
 * - API key sent as `X-N8N-API-KEY` header per n8n docs.
 * - `baseUrl` must NOT include `/api/v1` — this module appends it.
 *
 * Usage:
 *   const n8n = createN8nClient({ baseUrl: env.N8N_API_URL, apiKey: env.N8N_API_KEY });
 *   const workflow = await n8n.createWorkflow({ name: "...", nodes: [], connections: {} });
 */

import { type ZodSchema } from "zod";
import { logger } from "@/lib/logger";
import {
  N8nNetworkError,
  mapHttpError,
  type N8nError,
} from "@/lib/n8n/errors";
import {
  N8nClientConfigSchema,
  CreateWorkflowInputSchema,
  WorkflowSchema,
  ExecutionSchema,
  ExecutionListSchema,
  CreateCredentialInputSchema,
  CredentialSchema,
  ListExecutionsInputSchema,
  type N8nClientConfig,
  type CreateWorkflowInput,
  type Workflow,
  type Execution,
  type ExecutionList,
  type CreateCredentialInput,
  type Credential,
  type ListExecutionsInput,
} from "@/lib/n8n/types";

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Base backoff delays in ms for retries (200ms, 600ms for default 2 retries). */
const BACKOFF_BASE_MS = 200;
const BACKOFF_MULTIPLIER = 3;

/** Wait `ms` milliseconds. */
function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/** Returns true for status codes that should trigger a retry. */
function isRetryableStatus(status: number): boolean {
  return status >= 500;
}

// ---------------------------------------------------------------------------
// Internal fetch wrapper
// ---------------------------------------------------------------------------

interface RequestOptions {
  method: "GET" | "POST" | "DELETE" | "PATCH" | "PUT";
  path: string;
  body?: unknown;
  params?: Record<string, string | number | boolean | undefined>;
}

interface ResolvedConfig {
  baseUrl: string;
  apiKey: string;
  timeoutMs: number;
  retries: number;
  fetchFn: typeof fetch;
}

/**
 * Execute an HTTP request with retry + timeout, returning the parsed JSON body.
 * Throws a typed `N8nError` subclass on any failure.
 */
async function executeRequest<T>(
  config: ResolvedConfig,
  options: RequestOptions,
  outputSchema: ZodSchema<T>,
): Promise<T> {
  const { baseUrl, apiKey, timeoutMs, retries, fetchFn } = config;
  const { method, path, body, params } = options;

  // Build URL
  const url = new URL(`/api/v1${path}`, baseUrl);
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined) {
        url.searchParams.set(key, String(value));
      }
    }
  }

  const headers: Record<string, string> = {
    "X-N8N-API-KEY": apiKey,
    Accept: "application/json",
  };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const bodyStr = body !== undefined ? JSON.stringify(body) : undefined;

  let lastError: N8nError | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const delayMs = BACKOFF_BASE_MS * Math.pow(BACKOFF_MULTIPLIER, attempt - 1);
      logger.debug({ attempt, delayMs, path }, "n8n request retry backoff");
      await sleep(delayMs);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    let response: Response;
    try {
      response = await fetchFn(url.toString(), {
        method,
        headers,
        body: bodyStr,
        signal: controller.signal,
      });
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      // AbortError is thrown when the AbortController fires (timeout).
      const isTimeout =
        err instanceof Error &&
        (err.name === "AbortError" || err.name === "TimeoutError");
      const message = isTimeout
        ? `n8n request timed out after ${timeoutMs}ms (${method} ${path})`
        : `n8n network error (${method} ${path}): ${err instanceof Error ? err.message : String(err)}`;
      lastError = new N8nNetworkError(message, err);
      // Network errors and timeouts are always retried.
      logger.warn({ attempt, retries, path, error: message }, "n8n network error, will retry");
      continue;
    } finally {
      clearTimeout(timeoutId);
    }

    // Read body regardless of status (needed for error messages).
    const responseBody = await response.text();

    if (!response.ok) {
      const httpErr = mapHttpError(response.status, responseBody);
      logger.warn(
        { statusCode: response.status, path, body: responseBody },
        "n8n HTTP error",
      );
      if (isRetryableStatus(response.status)) {
        lastError = httpErr;
        continue;
      }
      // Non-retryable HTTP errors thrown immediately.
      throw httpErr;
    }

    // Parse and validate with Zod.
    let parsed: unknown;
    try {
      parsed = responseBody.length > 0 ? (JSON.parse(responseBody) as unknown) : undefined;
    } catch {
      throw new N8nNetworkError(
        `n8n returned non-JSON response for ${method} ${path}`,
        responseBody,
      );
    }

    const result = outputSchema.safeParse(parsed);
    if (!result.success) {
      logger.error(
        { path, issues: result.error.issues },
        "n8n response failed Zod validation",
      );
      throw new N8nNetworkError(
        `n8n response schema validation failed for ${method} ${path}: ${result.error.message}`,
        result.error,
      );
    }

    return result.data;
  }

  // All retries exhausted.
  throw lastError ?? new N8nNetworkError(`n8n request failed after ${retries} retries (${method} ${path})`);
}

// ---------------------------------------------------------------------------
// Void-response helper (activate/deactivate/delete return 200/204 with no body)
// ---------------------------------------------------------------------------

async function executeVoidRequest(
  config: ResolvedConfig,
  options: RequestOptions,
): Promise<void> {
  const { baseUrl, apiKey, timeoutMs, retries, fetchFn } = config;
  const { method, path } = options;

  const url = new URL(`/api/v1${path}`, baseUrl);

  const headers: Record<string, string> = {
    "X-N8N-API-KEY": apiKey,
    Accept: "application/json",
  };

  let lastError: N8nError | undefined;

  for (let attempt = 0; attempt <= retries; attempt++) {
    if (attempt > 0) {
      const delayMs = BACKOFF_BASE_MS * Math.pow(BACKOFF_MULTIPLIER, attempt - 1);
      await sleep(delayMs);
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => {
      controller.abort();
    }, timeoutMs);

    let response: Response;
    try {
      response = await fetchFn(url.toString(), {
        method,
        headers,
        signal: controller.signal,
      });
    } catch (err: unknown) {
      clearTimeout(timeoutId);
      const isTimeout =
        err instanceof Error &&
        (err.name === "AbortError" || err.name === "TimeoutError");
      const message = isTimeout
        ? `n8n request timed out after ${timeoutMs}ms (${method} ${path})`
        : `n8n network error (${method} ${path}): ${err instanceof Error ? err.message : String(err)}`;
      lastError = new N8nNetworkError(message, err);
      continue;
    } finally {
      clearTimeout(timeoutId);
    }

    const responseBody = await response.text();

    if (!response.ok) {
      const httpErr = mapHttpError(response.status, responseBody);
      if (isRetryableStatus(response.status)) {
        lastError = httpErr;
        continue;
      }
      throw httpErr;
    }

    return; // Success
  }

  throw lastError ?? new N8nNetworkError(`n8n request failed after ${retries} retries (${method} ${path})`);
}

// ---------------------------------------------------------------------------
// Public factory
// ---------------------------------------------------------------------------

/** The typed n8n client returned by `createN8nClient`. */
export interface N8nClient {
  /**
   * Create a new workflow.
   * POST /api/v1/workflows
   */
  createWorkflow(workflow: CreateWorkflowInput): Promise<Workflow>;

  /**
   * Activate a workflow (enable scheduled / trigger execution).
   * POST /api/v1/workflows/:id/activate
   */
  activateWorkflow(id: string): Promise<void>;

  /**
   * Deactivate a workflow (disable scheduling).
   * POST /api/v1/workflows/:id/deactivate
   */
  deactivateWorkflow(id: string): Promise<void>;

  /**
   * Delete a workflow.
   * DELETE /api/v1/workflows/:id
   */
  deleteWorkflow(id: string): Promise<void>;

  /**
   * Retrieve a workflow by ID.
   * GET /api/v1/workflows/:id
   */
  getWorkflow(id: string): Promise<Workflow>;

  /**
   * Get a single execution by ID.
   * GET /api/v1/executions/:id
   */
  getExecution(id: string): Promise<Execution>;

  /**
   * List executions for a workflow, with optional filtering.
   * GET /api/v1/executions
   */
  listExecutions(input: ListExecutionsInput): Promise<ExecutionList>;

  /**
   * Create a new credential.
   * POST /api/v1/credentials
   */
  createCredential(credential: CreateCredentialInput): Promise<Credential>;

  /**
   * Delete a credential by ID.
   * DELETE /api/v1/credentials/:id
   */
  deleteCredential(id: string): Promise<void>;
}

/**
 * Create a typed n8n REST API client.
 *
 * @param config.baseUrl   - n8n instance URL WITHOUT `/api/v1` (e.g. `https://n8n.example.com`)
 * @param config.apiKey    - n8n API key (passed as `X-N8N-API-KEY`)
 * @param config.fetch     - Override fetch implementation (useful for tests)
 * @param config.timeoutMs - Request timeout in ms (default: 30_000)
 * @param config.retries   - Retry count on 5xx + network errors (default: 2)
 *
 * @throws {ZodError} if config is invalid at construction time
 */
export function createN8nClient(
  rawConfig: Omit<N8nClientConfig, never> & { fetch?: typeof fetch },
): N8nClient {
  // Validate config at construction time — catch bad config early.
  const { fetch: fetchOverride, ...rest } = rawConfig;
  const parsed = N8nClientConfigSchema.parse(rest);

  const config: ResolvedConfig = {
    baseUrl: parsed.baseUrl.replace(/\/+$/, ""), // strip trailing slash
    apiKey: parsed.apiKey,
    timeoutMs: parsed.timeoutMs ?? 30_000,
    retries: parsed.retries ?? 2,
    fetchFn: fetchOverride ?? fetch,
  };

  return {
    async createWorkflow(workflow: CreateWorkflowInput): Promise<Workflow> {
      const input = CreateWorkflowInputSchema.parse(workflow);
      return executeRequest(
        config,
        { method: "POST", path: "/workflows", body: input },
        WorkflowSchema,
      );
    },

    async activateWorkflow(id: string): Promise<void> {
      return executeVoidRequest(config, {
        method: "POST",
        path: `/workflows/${id}/activate`,
      });
    },

    async deactivateWorkflow(id: string): Promise<void> {
      return executeVoidRequest(config, {
        method: "POST",
        path: `/workflows/${id}/deactivate`,
      });
    },

    async deleteWorkflow(id: string): Promise<void> {
      return executeVoidRequest(config, {
        method: "DELETE",
        path: `/workflows/${id}`,
      });
    },

    async getWorkflow(id: string): Promise<Workflow> {
      return executeRequest(
        config,
        { method: "GET", path: `/workflows/${id}` },
        WorkflowSchema,
      );
    },

    async getExecution(id: string): Promise<Execution> {
      return executeRequest(
        config,
        { method: "GET", path: `/executions/${id}` },
        ExecutionSchema,
      );
    },

    async listExecutions(input: ListExecutionsInput): Promise<ExecutionList> {
      const validated = ListExecutionsInputSchema.parse(input);
      const params: Record<string, string | number | boolean | undefined> = {
        workflowId: validated.workflowId,
      };
      if (validated.limit !== undefined) params["limit"] = validated.limit;
      if (validated.cursor !== undefined) params["cursor"] = validated.cursor;
      if (validated.includeData !== undefined) params["includeData"] = validated.includeData;
      if (validated.status !== undefined) params["status"] = validated.status;

      return executeRequest(
        config,
        { method: "GET", path: "/executions", params },
        ExecutionListSchema,
      );
    },

    async createCredential(credential: CreateCredentialInput): Promise<Credential> {
      const input = CreateCredentialInputSchema.parse(credential);
      return executeRequest(
        config,
        { method: "POST", path: "/credentials", body: input },
        CredentialSchema,
      );
    },

    async deleteCredential(id: string): Promise<void> {
      return executeVoidRequest(config, {
        method: "DELETE",
        path: `/credentials/${id}`,
      });
    },
  };
}
