/**
 * Tests for runs-sync.ts — syncRunsForAutomation + mapExecutionToRun helpers.
 *
 * Strategy:
 *   - n8n client: mocked to avoid real HTTP calls.
 *   - DB helpers (upsertRunFromExecution, updateAutomationLastRunAt): mocked.
 *   - Tests cover: status mapping, duration calc, itemsProcessed heuristic,
 *     null-n8nWorkflowId skip, n8n failure graceful degradation.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ---------------------------------------------------------------------------
// vi.hoisted — must be top-level
// ---------------------------------------------------------------------------

const {
  mockListExecutions,
  mockUpsertRunFromExecution,
  mockUpdateAutomationLastRunAt,
} = vi.hoisted(() => ({
  mockListExecutions: vi.fn(),
  mockUpsertRunFromExecution: vi.fn(),
  mockUpdateAutomationLastRunAt: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/n8n/client", () => ({
  createN8nClient: () => ({
    listExecutions: mockListExecutions,
  }),
}));

vi.mock("@/lib/db/queries/runs", () => ({
  upsertRunFromExecution: mockUpsertRunFromExecution,
  updateAutomationLastRunAt: mockUpdateAutomationLastRunAt,
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

vi.mock("@/lib/env", () => ({
  env: {
    N8N_API_URL: "http://n8n.test",
    N8N_API_KEY: "test-key",
  },
}));

// ---------------------------------------------------------------------------
// Imports AFTER mocks
// ---------------------------------------------------------------------------

import {
  syncRunsForAutomation,
  mapExecutionToRun,
  extractItemsProcessed,
} from "@/lib/automations/runs-sync";
import type { Automation } from "@/lib/db/schema";
import type { Execution } from "@/lib/n8n/types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const BASE_AUTOMATION: Automation = {
  id: "auto-uuid-001",
  userId: "user-uuid-001",
  name: "Test Automation",
  templateId: "email-triage",
  config: {},
  n8nWorkflowId: "n8n-wf-001",
  status: "active",
  lastRunAt: null,
  nextRunAt: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  deletedAt: null,
};

const makeExecution = (overrides: Partial<Execution> = {}): Execution => ({
  id: "exec-001",
  finished: true,
  mode: "trigger",
  startedAt: "2026-05-01T08:00:00.000Z",
  stoppedAt: "2026-05-01T08:00:05.000Z",
  workflowId: "n8n-wf-001",
  status: "success",
  data: undefined,
  ...overrides,
});

// ---------------------------------------------------------------------------
// syncRunsForAutomation tests
// ---------------------------------------------------------------------------

describe("syncRunsForAutomation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUpsertRunFromExecution.mockResolvedValue({ id: "run-001" });
    mockUpdateAutomationLastRunAt.mockResolvedValue(undefined);
  });

  it("skips sync when n8nWorkflowId is null and returns { synced: 0 }", async () => {
    const automation = { ...BASE_AUTOMATION, n8nWorkflowId: null };
    const result = await syncRunsForAutomation(automation);
    expect(result).toEqual({ synced: 0 });
    expect(mockListExecutions).not.toHaveBeenCalled();
  });

  it("returns { synced: 0 } and does not call upsert when n8n returns empty list", async () => {
    mockListExecutions.mockResolvedValue({ data: [], nextCursor: null });
    const result = await syncRunsForAutomation(BASE_AUTOMATION);
    expect(result).toEqual({ synced: 0 });
    expect(mockUpsertRunFromExecution).not.toHaveBeenCalled();
  });

  it("calls upsertRunFromExecution once per execution", async () => {
    const executions = [makeExecution({ id: "exec-001" }), makeExecution({ id: "exec-002" })];
    mockListExecutions.mockResolvedValue({ data: executions, nextCursor: null });

    const result = await syncRunsForAutomation(BASE_AUTOMATION);

    expect(result).toEqual({ synced: 2 });
    expect(mockUpsertRunFromExecution).toHaveBeenCalledTimes(2);
  });

  it("updates automations.last_run_at when ≥1 execution was synced", async () => {
    const executions = [makeExecution({ startedAt: "2026-05-01T08:00:00.000Z" })];
    mockListExecutions.mockResolvedValue({ data: executions, nextCursor: null });

    await syncRunsForAutomation(BASE_AUTOMATION);

    expect(mockUpdateAutomationLastRunAt).toHaveBeenCalledWith(
      BASE_AUTOMATION.id,
      new Date("2026-05-01T08:00:00.000Z"),
    );
  });

  it("does NOT update last_run_at when sync returns 0 executions", async () => {
    mockListExecutions.mockResolvedValue({ data: [], nextCursor: null });

    await syncRunsForAutomation(BASE_AUTOMATION);

    expect(mockUpdateAutomationLastRunAt).not.toHaveBeenCalled();
  });

  it("returns { synced: 0 } and logs warn when n8n throws — does NOT rethrow", async () => {
    mockListExecutions.mockRejectedValue(new Error("n8n is down"));

    const result = await syncRunsForAutomation(BASE_AUTOMATION);

    expect(result).toEqual({ synced: 0 });
    // No exception thrown — verify the function resolved normally
  });

  it("passes workflowId and includeData to listExecutions", async () => {
    mockListExecutions.mockResolvedValue({ data: [], nextCursor: null });

    await syncRunsForAutomation(BASE_AUTOMATION);

    expect(mockListExecutions).toHaveBeenCalledWith(
      expect.objectContaining({
        workflowId: "n8n-wf-001",
        includeData: true,
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// mapExecutionToRun tests
// ---------------------------------------------------------------------------

describe("mapExecutionToRun", () => {
  it("maps finished=true, no error → status: success", () => {
    const exec = makeExecution({ finished: true, stoppedAt: "2026-05-01T08:00:05.000Z" });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.status).toBe("success");
  });

  it("maps finished=true with resultData.error → status: failed", () => {
    const exec = makeExecution({
      finished: true,
      stoppedAt: "2026-05-01T08:00:05.000Z",
      data: {
        resultData: {
          error: { message: "Node execution failed" },
        },
      },
    });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.status).toBe("failed");
  });

  it("maps finished=false → status: running", () => {
    const exec = makeExecution({ finished: false, stoppedAt: null });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.status).toBe("running");
  });

  it("maps n8n status=canceled → status: cancelled", () => {
    const exec = makeExecution({ finished: true, status: "canceled" });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.status).toBe("cancelled");
  });

  it("computes durationMs from startedAt and stoppedAt", () => {
    const exec = makeExecution({
      startedAt: "2026-05-01T08:00:00.000Z",
      stoppedAt: "2026-05-01T08:00:03.500Z",
    });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.durationMs).toBe(3500);
  });

  it("sets durationMs to null when stoppedAt is null", () => {
    const exec = makeExecution({ finished: false, stoppedAt: null });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.durationMs).toBeNull();
  });

  it("populates errorMessage with Dutch text for failed runs (TASK-025)", () => {
    const exec = makeExecution({
      finished: true,
      stoppedAt: "2026-05-01T08:00:05.000Z",
      data: { resultData: { error: { message: "boom" } } },
    });
    const result = mapExecutionToRun(exec, "auto-001");
    // TASK-025: errorMessage is now populated with a Dutch user-facing sentence.
    expect(result.errorMessage).not.toBeNull();
    expect(typeof result.errorMessage).toBe("string");
    // Must be Dutch (no raw English error text)
    expect(result.errorMessage?.toLowerCase()).not.toContain("error:");
  });

  it("errorMessage is null for successful runs", () => {
    const exec = makeExecution({
      finished: true,
      stoppedAt: "2026-05-01T08:00:05.000Z",
      data: { resultData: {} },
    });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.errorMessage).toBeNull();
  });

  it("puts raw error into errorDetails when failed", () => {
    const errorPayload = { message: "boom", code: 42 };
    const exec = makeExecution({
      finished: true,
      stoppedAt: "2026-05-01T08:00:05.000Z",
      data: { resultData: { error: errorPayload } },
    });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.errorDetails).toEqual(errorPayload);
  });

  it("sets errorDetails to null for successful runs", () => {
    const exec = makeExecution({ finished: true });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.errorDetails).toBeNull();
  });

  it("sets n8nExecutionId from execution.id", () => {
    const exec = makeExecution({ id: "exec-xyz-999" });
    const result = mapExecutionToRun(exec, "auto-001");
    expect(result.n8nExecutionId).toBe("exec-xyz-999");
  });

  it("sets automationId correctly", () => {
    const exec = makeExecution();
    const result = mapExecutionToRun(exec, "auto-test-id");
    expect(result.automationId).toBe("auto-test-id");
  });
});

// ---------------------------------------------------------------------------
// extractItemsProcessed tests
// ---------------------------------------------------------------------------

describe("extractItemsProcessed", () => {
  it("extracts item count from well-formed n8n runData structure", () => {
    const data = {
      resultData: {
        runData: {
          "Gmail Trigger": [
            [
              {
                data: {
                  main: [[{ json: { id: 1 } }, { json: { id: 2 } }, { json: { id: 3 } }]],
                },
              },
            ],
          ],
        },
      },
    };
    expect(extractItemsProcessed(data)).toBe(3);
  });

  it("returns null when data is null", () => {
    expect(extractItemsProcessed(null)).toBeNull();
  });

  it("returns null when data is a primitive", () => {
    expect(extractItemsProcessed(42)).toBeNull();
  });

  it("returns null when resultData is missing", () => {
    expect(extractItemsProcessed({})).toBeNull();
  });

  it("returns null when runData is empty", () => {
    expect(extractItemsProcessed({ resultData: { runData: {} } })).toBeNull();
  });

  it("returns null when shape doesn't match expected n8n structure", () => {
    const data = {
      resultData: {
        runData: {
          "Some Node": [{ notMainKey: true }],
        },
      },
    };
    expect(extractItemsProcessed(data)).toBeNull();
  });
});
