/**
 * Unit tests for apps/web/lib/templates/runner.ts
 *
 * Strategy:
 *   - n8n client: mocked via vi.mock("@/lib/n8n/client"). No real network calls.
 *   - Database: db module mocked entirely. No real DB.
 *   - Template registry: each test registers / clears templates directly.
 *
 * Test cases:
 *   1. Happy path — valid template + valid config → row inserted, workflow active
 *   2. Config Zod rejection — invalid config → TemplateConfigInvalidError, n8n never called
 *   3. Template not found — unknown templateId → TemplateNotFoundError, n8n never called
 *   4. n8n activate fails after create — rollback (deleteWorkflow) called, original error re-thrown
 *   5. DB insert fails after create+activate — rollback called, original error re-thrown
 *   6. n8n create fails — no rollback needed (nothing to clean up)
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { z } from "zod";

// ---------------------------------------------------------------------------
// vi.hoisted — hoist mock implementations so vi.mock factories can reference them
// ---------------------------------------------------------------------------

const {
  mockCreateWorkflow,
  mockActivateWorkflow,
  mockDeleteWorkflow,
  mockInsert,
  mockValues,
  mockReturning,
} = vi.hoisted(() => {
  const mockReturning = vi.fn();
  const mockValues = vi.fn(() => ({ returning: mockReturning }));
  const mockInsert = vi.fn(() => ({ values: mockValues }));
  const mockCreateWorkflow = vi.fn();
  const mockActivateWorkflow = vi.fn();
  const mockDeleteWorkflow = vi.fn();
  return {
    mockReturning,
    mockValues,
    mockInsert,
    mockCreateWorkflow,
    mockActivateWorkflow,
    mockDeleteWorkflow,
  };
});

// ---------------------------------------------------------------------------
// Module mocks (use hoisted variables — safe because vi.hoisted runs first)
// ---------------------------------------------------------------------------

vi.mock("@/lib/db", () => ({
  db: { insert: mockInsert },
  // automations table is used as the insert target; the symbolic value is enough
  automations: { id: "id" },
}));

vi.mock("@/lib/n8n/client", () => ({
  createN8nClient: vi.fn(() => ({
    createWorkflow: mockCreateWorkflow,
    activateWorkflow: mockActivateWorkflow,
    deleteWorkflow: mockDeleteWorkflow,
  })),
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { createAutomation } from "@/lib/templates/runner";
import { templates } from "@/lib/templates/registry";
import {
  TemplateNotFoundError,
  TemplateConfigInvalidError,
} from "@/lib/templates/errors";
import { N8nServerError } from "@/lib/n8n/errors";

// ---------------------------------------------------------------------------
// Shared fixtures
// ---------------------------------------------------------------------------

const TestConfigSchema = z.object({
  email: z.string().email(),
  label: z.string().min(1),
});
type TestConfig = z.infer<typeof TestConfigSchema>;

function makeTestTemplate() {
  return {
    id: "test-template",
    name: "Test Template",
    configSchema: TestConfigSchema,
    generateWorkflow: (config: TestConfig) => ({
      name: `Test workflow for ${config.label}`,
      nodes: [{ type: "n8n-nodes-base.start", name: "Start", parameters: {} }],
      connections: {},
    }),
  };
}

const VALID_INPUT = {
  userId: "user-uuid-123",
  templateId: "test-template",
  config: { email: "owner@example.com", label: "My Label" },
  n8nBaseUrl: "https://n8n.example.com",
  n8nApiKey: "key-abc",
  name: "Mijn automatisering",
};

const CREATED_WORKFLOW = {
  id: "n8n-wf-456",
  name: "Mijn automatisering",
  active: false,
  nodes: [],
  connections: {},
};

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  // Register test template fresh for every test.
  templates["test-template"] = makeTestTemplate();

  // Default happy-path mock implementations.
  mockCreateWorkflow.mockResolvedValue(CREATED_WORKFLOW);
  mockActivateWorkflow.mockResolvedValue(undefined);
  mockDeleteWorkflow.mockResolvedValue(undefined);
  mockReturning.mockResolvedValue([{ id: "automation-uuid-789" }]);
});

afterEach(() => {
  delete templates["test-template"];
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("createAutomation", () => {
  // ── 1. Happy path ──────────────────────────────────────────────────────────
  it("creates workflow, activates it, inserts DB row, and returns result on happy path", async () => {
    const result = await createAutomation(VALID_INPUT);

    // Correct result shape
    expect(result).toEqual({
      automationId: "automation-uuid-789",
      n8nWorkflowId: "n8n-wf-456",
      status: "active",
    });

    // n8n workflow was created with the caller-supplied name
    expect(mockCreateWorkflow).toHaveBeenCalledOnce();
    expect(mockCreateWorkflow).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Mijn automatisering" }),
    );

    // Workflow was activated with the correct id
    expect(mockActivateWorkflow).toHaveBeenCalledOnce();
    expect(mockActivateWorkflow).toHaveBeenCalledWith("n8n-wf-456");

    // No rollback
    expect(mockDeleteWorkflow).not.toHaveBeenCalled();

    // DB insert was called
    expect(mockInsert).toHaveBeenCalledOnce();
    expect(mockValues).toHaveBeenCalledOnce();

    // Inspect what was inserted
    const insertValues = (mockValues.mock.calls as unknown[][])[0]?.[0] as Record<string, unknown>;
    expect(insertValues).toBeDefined();
    expect(insertValues).toMatchObject({
      userId: "user-uuid-123",
      templateId: "test-template",
      name: "Mijn automatisering",
      n8nWorkflowId: "n8n-wf-456",
      status: "active",
    });
    // Config stored as JSON string (never logged raw)
    expect(typeof insertValues["config"]).toBe("string");
    expect(JSON.parse(insertValues["config"] as string)).toEqual({
      email: "owner@example.com",
      label: "My Label",
    });
  });

  // ── 2. Config Zod rejection ────────────────────────────────────────────────
  it("throws TemplateConfigInvalidError (and does not call n8n) when config is invalid", async () => {
    const badInput = {
      ...VALID_INPUT,
      config: { email: "not-an-email", label: "" },
    };

    await expect(createAutomation(badInput)).rejects.toBeInstanceOf(
      TemplateConfigInvalidError,
    );

    // n8n must not have been touched
    expect(mockCreateWorkflow).not.toHaveBeenCalled();
    expect(mockActivateWorkflow).not.toHaveBeenCalled();
    expect(mockDeleteWorkflow).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("TemplateConfigInvalidError carries the templateId and zodError", async () => {
    const badInput = {
      ...VALID_INPUT,
      config: { email: "bad", label: "" },
    };

    let caught: unknown;
    try {
      await createAutomation(badInput);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TemplateConfigInvalidError);
    const err = caught as TemplateConfigInvalidError;
    expect(err.templateId).toBe("test-template");
    expect(err.zodError.issues.length).toBeGreaterThan(0);
  });

  // ── 3. Template not found ──────────────────────────────────────────────────
  it("throws TemplateNotFoundError when templateId is not in registry", async () => {
    const missingInput = { ...VALID_INPUT, templateId: "does-not-exist" };

    await expect(createAutomation(missingInput)).rejects.toBeInstanceOf(
      TemplateNotFoundError,
    );

    expect(mockCreateWorkflow).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("TemplateNotFoundError carries the templateId", async () => {
    const missingInput = { ...VALID_INPUT, templateId: "ghost-template" };

    let caught: unknown;
    try {
      await createAutomation(missingInput);
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(TemplateNotFoundError);
    const err = caught as TemplateNotFoundError;
    expect(err.templateId).toBe("ghost-template");
  });

  // ── 4. n8n activate fails after create → rollback ─────────────────────────
  it("calls deleteWorkflow (rollback) and re-throws when activateWorkflow fails", async () => {
    const activateError = new N8nServerError(500, "internal server error");
    mockActivateWorkflow.mockRejectedValue(activateError);

    await expect(createAutomation(VALID_INPUT)).rejects.toThrow(activateError);

    // Workflow was created
    expect(mockCreateWorkflow).toHaveBeenCalledOnce();

    // Rollback: delete called with the created workflow id
    expect(mockDeleteWorkflow).toHaveBeenCalledOnce();
    expect(mockDeleteWorkflow).toHaveBeenCalledWith("n8n-wf-456");

    // DB insert was not reached (failed before step 6)
    expect(mockInsert).not.toHaveBeenCalled();
  });

  it("re-throws original activate error (not rollback error) when rollback also fails", async () => {
    const activateError = new N8nServerError(503, "service unavailable");
    const rollbackError = new Error("delete also failed");

    mockActivateWorkflow.mockRejectedValue(activateError);
    mockDeleteWorkflow.mockRejectedValue(rollbackError);

    await expect(createAutomation(VALID_INPUT)).rejects.toThrow(activateError);
    expect(mockDeleteWorkflow).toHaveBeenCalledOnce();
  });

  // ── 5. DB insert fails after create+activate → rollback ───────────────────
  it("calls deleteWorkflow (rollback) and re-throws when DB insert fails", async () => {
    const dbError = new Error("connection refused");
    mockReturning.mockRejectedValue(dbError);

    await expect(createAutomation(VALID_INPUT)).rejects.toThrow(dbError);

    // Both n8n steps succeeded before the failure
    expect(mockCreateWorkflow).toHaveBeenCalledOnce();
    expect(mockActivateWorkflow).toHaveBeenCalledOnce();

    // Rollback triggered
    expect(mockDeleteWorkflow).toHaveBeenCalledOnce();
    expect(mockDeleteWorkflow).toHaveBeenCalledWith("n8n-wf-456");
  });

  // ── 6. n8n create fails → no rollback needed ──────────────────────────────
  it("does not call deleteWorkflow when createWorkflow fails (nothing created to roll back)", async () => {
    const createError = new N8nServerError(500, "create failed");
    mockCreateWorkflow.mockRejectedValue(createError);

    await expect(createAutomation(VALID_INPUT)).rejects.toThrow(createError);

    // Activation and rollback must not be called
    expect(mockActivateWorkflow).not.toHaveBeenCalled();
    expect(mockDeleteWorkflow).not.toHaveBeenCalled();
    expect(mockInsert).not.toHaveBeenCalled();
  });
});
