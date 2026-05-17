/**
 * Unit tests for the n8n REST API client.
 *
 * All tests mock `fetch` via vi.fn() — no real n8n instance required.
 * Coverage targets: happy path per method, each error class, retry behavior,
 * timeout, Zod validation rejection.
 */

import { describe, it, expect, vi, beforeEach, afterEach, type Mock } from "vitest";
import { createN8nClient } from "@/lib/n8n/client";
import {
  N8nAuthError,
  N8nNotFoundError,
  N8nValidationError,
  N8nServerError,
  N8nNetworkError,
  N8nError,
} from "@/lib/n8n/errors";
import type {
  Workflow,
  Execution,
  ExecutionList,
  Credential,
} from "@/lib/n8n/types";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const BASE_URL = "https://n8n.example.com";
const API_KEY = "test-api-key-abc123";

/** Build a mock fetch that returns a successful response with given JSON body. */
function okFetch(body: unknown): Mock {
  return vi.fn().mockResolvedValue({
    ok: true,
    status: 200,
    text: () => Promise.resolve(JSON.stringify(body)),
  } as unknown as Response);
}

/** Build a mock fetch that returns an error response. */
function errorFetch(status: number, bodyText = ""): Mock {
  return vi.fn().mockResolvedValue({
    ok: false,
    status,
    text: () => Promise.resolve(bodyText),
  } as unknown as Response);
}

/** Build a mock fetch that rejects (network failure). */
function networkErrorFetch(message = "ECONNREFUSED"): Mock {
  return vi.fn().mockRejectedValue(new Error(message));
}

/** Build a mock fetch that rejects with an AbortError (timeout simulation). */
function timeoutFetch(): Mock {
  return vi.fn().mockRejectedValue(
    Object.assign(new Error("The operation was aborted"), { name: "AbortError" }),
  );
}

const SAMPLE_WORKFLOW: Workflow = {
  id: "workflow-1",
  name: "Test Workflow",
  active: false,
  nodes: [],
  connections: {},
};

const SAMPLE_EXECUTION: Execution = {
  id: "exec-1",
  finished: true,
  mode: "trigger",
  startedAt: "2026-05-17T10:00:00.000Z",
  stoppedAt: "2026-05-17T10:00:01.000Z",
  workflowId: "workflow-1",
  status: "success",
};

const SAMPLE_EXECUTION_LIST: ExecutionList = {
  data: [SAMPLE_EXECUTION],
  nextCursor: null,
};

const SAMPLE_CREDENTIAL: Credential = {
  id: "cred-1",
  name: "Gmail Account",
  type: "gmailOAuth2",
  createdAt: "2026-05-17T10:00:00.000Z",
};

// ---------------------------------------------------------------------------
// Factory validation
// ---------------------------------------------------------------------------

describe("createN8nClient — config validation", () => {
  it("throws ZodError for an invalid baseUrl", () => {
    expect(() =>
      createN8nClient({ baseUrl: "not-a-url", apiKey: API_KEY }),
    ).toThrow();
  });

  it("throws ZodError for an empty apiKey", () => {
    expect(() =>
      createN8nClient({ baseUrl: BASE_URL, apiKey: "" }),
    ).toThrow();
  });

  it("creates a client with valid config", () => {
    const client = createN8nClient({ baseUrl: BASE_URL, apiKey: API_KEY });
    expect(client).toBeDefined();
    expect(typeof client.createWorkflow).toBe("function");
  });

  it("strips trailing slash from baseUrl", () => {
    const mockFetch = okFetch(SAMPLE_WORKFLOW);
    const client = createN8nClient({
      baseUrl: `${BASE_URL}/`,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    void client.getWorkflow("workflow-1");
    // URL must not double-slash
    const calledUrl = (mockFetch.mock.calls[0] as unknown[])[0] as string;
    expect(calledUrl).toMatch(/https:\/\/n8n\.example\.com\/api\/v1\/workflows\/workflow-1/);
    // Protocol `://` is expected; what we forbid is an extra slash between host and path
    expect(calledUrl).not.toMatch(/\.com\/\//);
    expect(calledUrl).not.toContain("//api/v1");
  });
});

// ---------------------------------------------------------------------------
// createWorkflow
// ---------------------------------------------------------------------------

describe("createWorkflow", () => {
  it("happy path: POST /workflows and returns validated Workflow", async () => {
    const mockFetch = okFetch(SAMPLE_WORKFLOW);
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    const result = await client.createWorkflow({
      name: "Test Workflow",
      nodes: [],
      connections: {},
    });

    expect(result).toEqual(SAMPLE_WORKFLOW);
    expect(mockFetch).toHaveBeenCalledOnce();
    const [calledUrl, calledInit] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe(`${BASE_URL}/api/v1/workflows`);
    expect(calledInit.method).toBe("POST");
    expect((calledInit.headers as Record<string, string>)["X-N8N-API-KEY"]).toBe(API_KEY);
  });

  it("throws N8nValidationError on 400", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(400, '{"message":"Invalid workflow"}'),
      retries: 0,
    });

    await expect(
      client.createWorkflow({ name: "Bad", nodes: [], connections: {} }),
    ).rejects.toThrow(N8nValidationError);
  });

  it("throws N8nNetworkError if response is not valid JSON", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve("not json {{{"),
    } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await expect(
      client.createWorkflow({ name: "W", nodes: [], connections: {} }),
    ).rejects.toThrow(N8nNetworkError);
  });

  it("throws N8nNetworkError if response fails Zod validation", async () => {
    // Response is valid JSON but missing required fields (id, name, etc.)
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch({ unexpected: "shape" }),
      retries: 0,
    });

    await expect(
      client.createWorkflow({ name: "W", nodes: [], connections: {} }),
    ).rejects.toThrow(N8nNetworkError);
  });

  it("rejects invalid input via Zod (empty name)", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch(SAMPLE_WORKFLOW),
      retries: 0,
    });

    await expect(
      client.createWorkflow({ name: "", nodes: [], connections: {} }),
    ).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// activateWorkflow
// ---------------------------------------------------------------------------

describe("activateWorkflow", () => {
  it("happy path: POST /workflows/:id/activate returns void", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(""),
    } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await expect(client.activateWorkflow("workflow-1")).resolves.toBeUndefined();
    const [url] = mockFetch.mock.calls[0] as [string];
    expect(url).toBe(`${BASE_URL}/api/v1/workflows/workflow-1/activate`);
  });

  it("throws N8nNotFoundError on 404", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(404),
      retries: 0,
    });

    await expect(client.activateWorkflow("nonexistent")).rejects.toThrow(N8nNotFoundError);
  });
});

// ---------------------------------------------------------------------------
// deactivateWorkflow
// ---------------------------------------------------------------------------

describe("deactivateWorkflow", () => {
  it("happy path: POST /workflows/:id/deactivate returns void", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(""),
    } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await expect(client.deactivateWorkflow("workflow-1")).resolves.toBeUndefined();
    const [url] = mockFetch.mock.calls[0] as [string];
    expect(url).toBe(`${BASE_URL}/api/v1/workflows/workflow-1/deactivate`);
  });
});

// ---------------------------------------------------------------------------
// deleteWorkflow
// ---------------------------------------------------------------------------

describe("deleteWorkflow", () => {
  it("happy path: DELETE /workflows/:id returns void", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 204,
      text: () => Promise.resolve(""),
    } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await expect(client.deleteWorkflow("workflow-1")).resolves.toBeUndefined();
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe("DELETE");
  });
});

// ---------------------------------------------------------------------------
// getWorkflow
// ---------------------------------------------------------------------------

describe("getWorkflow", () => {
  it("happy path: GET /workflows/:id returns validated Workflow", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch(SAMPLE_WORKFLOW),
      retries: 0,
    });

    const result = await client.getWorkflow("workflow-1");
    expect(result).toEqual(SAMPLE_WORKFLOW);
  });

  it("throws N8nAuthError on 401", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(401, "Unauthorized"),
      retries: 0,
    });

    await expect(client.getWorkflow("workflow-1")).rejects.toThrow(N8nAuthError);
  });

  it("throws N8nAuthError on 403", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(403, "Forbidden"),
      retries: 0,
    });

    await expect(client.getWorkflow("workflow-1")).rejects.toThrow(N8nAuthError);
  });

  it("throws N8nNotFoundError on 404", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(404),
      retries: 0,
    });

    await expect(client.getWorkflow("missing")).rejects.toThrow(N8nNotFoundError);
  });
});

// ---------------------------------------------------------------------------
// getExecution
// ---------------------------------------------------------------------------

describe("getExecution", () => {
  it("happy path: GET /executions/:id returns validated Execution", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch(SAMPLE_EXECUTION),
      retries: 0,
    });

    const result = await client.getExecution("exec-1");
    expect(result).toEqual(SAMPLE_EXECUTION);
  });

  it("passes X-N8N-API-KEY header", async () => {
    const mockFetch = okFetch(SAMPLE_EXECUTION);
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await client.getExecution("exec-1");
    const [, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect((init.headers as Record<string, string>)["X-N8N-API-KEY"]).toBe(API_KEY);
  });
});

// ---------------------------------------------------------------------------
// listExecutions
// ---------------------------------------------------------------------------

describe("listExecutions", () => {
  it("happy path: GET /executions returns ExecutionList", async () => {
    const mockFetch = okFetch(SAMPLE_EXECUTION_LIST);
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    const result = await client.listExecutions({ workflowId: "workflow-1", limit: 10 });
    expect(result).toEqual(SAMPLE_EXECUTION_LIST);

    const [calledUrl] = mockFetch.mock.calls[0] as [string];
    expect(calledUrl).toContain("workflowId=workflow-1");
    expect(calledUrl).toContain("limit=10");
  });

  it("passes optional filters as query params", async () => {
    const mockFetch = okFetch(SAMPLE_EXECUTION_LIST);
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await client.listExecutions({
      workflowId: "wf-1",
      status: "success",
      includeData: true,
      cursor: "abc",
    });

    const [calledUrl] = mockFetch.mock.calls[0] as [string];
    expect(calledUrl).toContain("status=success");
    expect(calledUrl).toContain("includeData=true");
    expect(calledUrl).toContain("cursor=abc");
  });

  it("throws ZodError for invalid limit (too high)", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch(SAMPLE_EXECUTION_LIST),
      retries: 0,
    });

    await expect(
      client.listExecutions({ workflowId: "wf-1", limit: 999 }),
    ).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// createCredential
// ---------------------------------------------------------------------------

describe("createCredential", () => {
  it("happy path: POST /credentials returns validated Credential", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch(SAMPLE_CREDENTIAL),
      retries: 0,
    });

    const result = await client.createCredential({
      name: "Gmail Account",
      type: "gmailOAuth2",
      data: { accessToken: "tok", refreshToken: "ref" },
    });

    expect(result).toEqual(SAMPLE_CREDENTIAL);
  });

  it("throws N8nValidationError on 400", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(400),
      retries: 0,
    });

    await expect(
      client.createCredential({ name: "X", type: "gmailOAuth2", data: {} }),
    ).rejects.toThrow(N8nValidationError);
  });

  it("rejects empty name via Zod", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: okFetch(SAMPLE_CREDENTIAL),
      retries: 0,
    });

    await expect(
      client.createCredential({ name: "", type: "gmailOAuth2", data: {} }),
    ).rejects.toThrow();
  });
});

// ---------------------------------------------------------------------------
// deleteCredential
// ---------------------------------------------------------------------------

describe("deleteCredential", () => {
  it("happy path: DELETE /credentials/:id returns void", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      text: () => Promise.resolve(""),
    } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 0,
    });

    await expect(client.deleteCredential("cred-1")).resolves.toBeUndefined();
    const [url, init] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(`${BASE_URL}/api/v1/credentials/cred-1`);
    expect(init.method).toBe("DELETE");
  });
});

// ---------------------------------------------------------------------------
// Error classes — standalone shape tests
// ---------------------------------------------------------------------------

describe("Error classes", () => {
  it("N8nAuthError has correct name and statusCode", () => {
    const err = new N8nAuthError("body text");
    expect(err.name).toBe("N8nAuthError");
    expect(err.statusCode).toBe(401);
    expect(err.body).toBe("body text");
    expect(err).toBeInstanceOf(N8nError);
    expect(err).toBeInstanceOf(Error);
  });

  it("N8nNotFoundError has correct name and statusCode 404", () => {
    const err = new N8nNotFoundError();
    expect(err.name).toBe("N8nNotFoundError");
    expect(err.statusCode).toBe(404);
    expect(err).toBeInstanceOf(N8nError);
  });

  it("N8nValidationError has correct name and statusCode 400", () => {
    const err = new N8nValidationError("bad input");
    expect(err.name).toBe("N8nValidationError");
    expect(err.statusCode).toBe(400);
    expect(err).toBeInstanceOf(N8nError);
  });

  it("N8nServerError has correct name and preserves statusCode", () => {
    const err = new N8nServerError(503, "Service unavailable");
    expect(err.name).toBe("N8nServerError");
    expect(err.statusCode).toBe(503);
    expect(err).toBeInstanceOf(N8nError);
  });

  it("N8nNetworkError has correct name, no statusCode, preserves cause", () => {
    const cause = new Error("ECONNREFUSED");
    const err = new N8nNetworkError("network failure", cause);
    expect(err.name).toBe("N8nNetworkError");
    expect(err.statusCode).toBeUndefined();
    expect(err.cause).toBe(cause);
    expect(err).toBeInstanceOf(N8nError);
  });
});

// ---------------------------------------------------------------------------
// N8nServerError — thrown correctly via mapHttpError
// ---------------------------------------------------------------------------

describe("N8nServerError — thrown on 5xx responses", () => {
  it("throws N8nServerError on 500", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(500, "Internal Server Error"),
      retries: 0,
    });

    await expect(client.getWorkflow("wf-1")).rejects.toThrow(N8nServerError);
  });

  it("throws N8nServerError on 503", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: errorFetch(503),
      retries: 0,
    });

    await expect(client.getWorkflow("wf-1")).rejects.toThrow(N8nServerError);
  });
});

// ---------------------------------------------------------------------------
// Retry behavior
// ---------------------------------------------------------------------------

describe("Retry behavior", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("retries on 5xx and succeeds on second attempt", async () => {
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce({
        ok: false,
        status: 503,
        text: () => Promise.resolve("temporarily unavailable"),
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(JSON.stringify(SAMPLE_WORKFLOW)),
      } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 2,
      timeoutMs: 5000,
    });

    const promise = client.getWorkflow("workflow-1");
    // Advance past the backoff delay (200ms for first retry)
    await vi.advanceTimersByTimeAsync(250);
    const result = await promise;

    expect(result).toEqual(SAMPLE_WORKFLOW);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("retries on network error and succeeds on second attempt", async () => {
    const mockFetch = vi
      .fn()
      .mockRejectedValueOnce(new Error("ECONNREFUSED"))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: () => Promise.resolve(JSON.stringify(SAMPLE_WORKFLOW)),
      } as unknown as Response);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 2,
      timeoutMs: 5000,
    });

    const promise = client.getWorkflow("workflow-1");
    await vi.advanceTimersByTimeAsync(250);
    const result = await promise;

    expect(result).toEqual(SAMPLE_WORKFLOW);
    expect(mockFetch).toHaveBeenCalledTimes(2);
  });

  it("exhausts all retries and throws N8nServerError after 3 attempts (1 + 2 retries)", async () => {
    const mockFetch = errorFetch(502);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 2,
      timeoutMs: 5000,
    });

    // Attach the rejection handler BEFORE advancing timers to prevent
    // unhandled rejection warnings when the promise settles during timer flush.
    const rejectPromise = expect(client.getWorkflow("workflow-1")).rejects.toThrow(N8nServerError);
    // Advance past both backoff delays (200ms for retry 1, 600ms for retry 2)
    await vi.advanceTimersByTimeAsync(1000);
    await rejectPromise;

    // 1 initial + 2 retries = 3 total calls
    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("exhausts all retries and throws N8nNetworkError after repeated network failures", async () => {
    const mockFetch = networkErrorFetch("ECONNREFUSED");

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 2,
      timeoutMs: 5000,
    });

    const rejectPromise = expect(client.getWorkflow("workflow-1")).rejects.toThrow(N8nNetworkError);
    await vi.advanceTimersByTimeAsync(1000);
    await rejectPromise;

    expect(mockFetch).toHaveBeenCalledTimes(3);
  });

  it("does NOT retry on 404 (non-retryable)", async () => {
    const mockFetch = errorFetch(404);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 2,
      timeoutMs: 5000,
    });

    const promise = client.getWorkflow("missing");
    // No timer advancement needed — should reject immediately
    await expect(promise).rejects.toThrow(N8nNotFoundError);
    // Only 1 call — no retry
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });

  it("does NOT retry on 401 (non-retryable)", async () => {
    const mockFetch = errorFetch(401);

    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: mockFetch,
      retries: 2,
      timeoutMs: 5000,
    });

    await expect(client.getWorkflow("wf-1")).rejects.toThrow(N8nAuthError);
    expect(mockFetch).toHaveBeenCalledTimes(1);
  });
});

// ---------------------------------------------------------------------------
// Timeout behavior
// ---------------------------------------------------------------------------

describe("Timeout behavior", () => {
  // timeoutFetch() rejects immediately with an AbortError — this simulates what
  // happens when the AbortController fires and fetch throws. No fake timers
  // needed: the mock rejects before any real timer fires, so the client sees
  // an AbortError synchronously inside executeRequest and wraps it as
  // N8nNetworkError. We assert on that error class and message.

  it("throws N8nNetworkError when request times out", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: timeoutFetch(),
      timeoutMs: 100,
      retries: 0,
    });

    await expect(client.getWorkflow("wf-1")).rejects.toThrow(N8nNetworkError);
  });

  it("timeout error message mentions the timeout duration", async () => {
    const client = createN8nClient({
      baseUrl: BASE_URL,
      apiKey: API_KEY,
      fetch: timeoutFetch(),
      timeoutMs: 5000,
      retries: 0,
    });

    let caughtError: N8nNetworkError | undefined;
    try {
      await client.getWorkflow("wf-1");
    } catch (e) {
      if (e instanceof N8nNetworkError) {
        caughtError = e;
      }
    }

    expect(caughtError).toBeDefined();
    expect(caughtError?.message).toContain("5000ms");
  });
});
