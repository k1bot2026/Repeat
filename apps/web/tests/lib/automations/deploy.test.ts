/**
 * Tests for apps/web/lib/automations/deploy.ts
 *
 * Strategy:
 *   - Template registry: populated per-test with a minimal test template.
 *   - injectCredentialsAndLabels: mocked — returns the workflow unchanged.
 *   - n8n client: mocked via vi.mock("@/lib/n8n/client").
 *   - DB queries: mocked via vi.mock("@/lib/db/queries/automations").
 *   - env: mocked to provide stable N8N_API_URL + N8N_API_KEY.
 *
 * Test cases:
 *   1. Happy path — returns automation row with status "inactive"
 *   2. Template not found → TemplateNotFoundError, no n8n call, no DB call
 *   3. Config invalid → TemplateConfigInvalidError, no n8n call, no DB call
 *   4. Missing connection → MissingConnectionError, no n8n call, no DB call
 *   5. Unresolved placeholder → throws, no n8n call, no DB call
 *   6. n8n createWorkflow fails → N8nServerError thrown, no DB insert
 *   7. DB insert fails AFTER n8n create → DB error thrown, deleteWorkflow called
 *   8. DB insert fails AND rollback fails → original DB error thrown, rollback error logged
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { z } from "zod";

// ---------------------------------------------------------------------------
// vi.hoisted — define mocks before vi.mock factories
// ---------------------------------------------------------------------------

const {
  mockCreateWorkflow,
  mockDeleteWorkflow,
  mockInsertAutomation,
  mockInjectCredentialsAndLabels,
  mockLoggerInfo,
  mockLoggerWarn,
  mockLoggerError,
} = vi.hoisted(() => {
  return {
    mockCreateWorkflow: vi.fn(),
    mockDeleteWorkflow: vi.fn(),
    mockInsertAutomation: vi.fn(),
    mockInjectCredentialsAndLabels: vi.fn(),
    mockLoggerInfo: vi.fn(),
    mockLoggerWarn: vi.fn(),
    mockLoggerError: vi.fn(),
  };
});

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/n8n/client", () => ({
  createN8nClient: vi.fn(() => ({
    createWorkflow: mockCreateWorkflow,
    deleteWorkflow: mockDeleteWorkflow,
  })),
}));

vi.mock("@/lib/db/queries/automations", () => ({
  insertAutomation: mockInsertAutomation,
}));

vi.mock("@/lib/templates/credential-injection", () => ({
  injectCredentialsAndLabels: mockInjectCredentialsAndLabels,
}));

vi.mock("@/lib/env", () => ({
  env: {
    N8N_API_URL: "http://localhost:5678",
    N8N_API_KEY: "test-api-key",
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: mockLoggerInfo,
    warn: mockLoggerWarn,
    error: mockLoggerError,
    debug: vi.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { deployAutomation } from "@/lib/automations/deploy";
import { templates } from "@/lib/templates/registry";
import {
  TemplateNotFoundError,
  TemplateConfigInvalidError,
  MissingConnectionError,
  UnresolvedPlaceholderError,
} from "@/lib/templates/errors";
import { N8nServerError } from "@/lib/n8n/errors";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const TestConfigSchema = z.object({
  mailbox: z.enum(["gmail", "outlook"]),
  label: z.string().min(1),
});

type TestConfig = z.infer<typeof TestConfigSchema>;

function makeTestTemplate() {
  return {
    id: "test-tpl",
    name: "Test Template",
    configSchema: TestConfigSchema,
    generateWorkflow: (config: TestConfig) => ({
      name: `Workflow for ${config.label}`,
      nodes: [{ type: "n8n-nodes-base.start", name: "Start", parameters: {} }],
      connections: {},
    }),
  };
}

const VALID_INPUT = {
  userId: "user-uuid-abc",
  templateSlug: "test-tpl",
  name: "Mijn automatisering",
  config: { mailbox: "gmail", label: "My Label" },
};

const CREATED_WORKFLOW = {
  id: "n8n-wf-xyz",
  name: "Mijn automatisering",
  active: false,
  nodes: [],
  connections: {},
};

const INSERTED_AUTOMATION = {
  id: "automation-uuid-001",
  userId: "user-uuid-abc",
  name: "Mijn automatisering",
  templateId: "test-tpl",
  config: { mailbox: "gmail", label: "My Label" },
  n8nWorkflowId: "n8n-wf-xyz",
  status: "inactive",
  lastRunAt: null,
  nextRunAt: null,
  createdAt: new Date("2026-01-01T00:00:00Z"),
  updatedAt: new Date("2026-01-01T00:00:00Z"),
  deletedAt: null,
};

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  templates["test-tpl"] = makeTestTemplate();

  // Default happy-path mocks
  mockInjectCredentialsAndLabels.mockImplementation(
    (workflow: unknown) => Promise.resolve(workflow),
  );
  mockCreateWorkflow.mockResolvedValue(CREATED_WORKFLOW);
  mockDeleteWorkflow.mockResolvedValue(undefined);
  mockInsertAutomation.mockResolvedValue(INSERTED_AUTOMATION);
});

afterEach(() => {
  delete templates["test-tpl"];
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("deployAutomation", () => {
  // ── 1. Happy path ──────────────────────────────────────────────────────────
  it("returns the inserted automation row with status 'inactive' on happy path", async () => {
    const result = await deployAutomation(VALID_INPUT);

    expect(result).toEqual(INSERTED_AUTOMATION);
    expect(result.status).toBe("inactive");

    // n8n createWorkflow called, but NOT activateWorkflow
    expect(mockCreateWorkflow).toHaveBeenCalledOnce();
    expect(mockDeleteWorkflow).not.toHaveBeenCalled();

    // DB insert called with inactive status
    expect(mockInsertAutomation).toHaveBeenCalledOnce();
    const insertArgs = mockInsertAutomation.mock.calls[0]?.[0] as Record<string, unknown>;
    expect(insertArgs).toMatchObject({
      userId: "user-uuid-abc",
      templateId: "test-tpl",
      name: "Mijn automatisering",
      n8nWorkflowId: "n8n-wf-xyz",
      status: "inactive",
    });
  });

  it("logs success with userId, templateSlug, n8nWorkflowId, durationMs (no raw config)", async () => {
    await deployAutomation(VALID_INPUT);

    const infoCallArgs = mockLoggerInfo.mock.calls.flat();
    const successLog = infoCallArgs.find(
      (arg: unknown) =>
        typeof arg === "object" &&
        arg !== null &&
        "n8nWorkflowId" in (arg as Record<string, unknown>) &&
        "durationMs" in (arg as Record<string, unknown>),
    ) as Record<string, unknown> | undefined;

    expect(successLog).toBeDefined();
    expect(successLog?.["userId"]).toBe("user-uuid-abc");
    expect(successLog?.["templateSlug"]).toBe("test-tpl");
    expect(successLog?.["n8nWorkflowId"]).toBe("n8n-wf-xyz");
    expect(typeof successLog?.["durationMs"]).toBe("number");

    // Raw config must not appear in any log call
    const logStr = JSON.stringify(mockLoggerInfo.mock.calls.flat());
    expect(logStr).not.toContain("My Label");
  });

  // ── 2. Template not found ──────────────────────────────────────────────────
  it("throws TemplateNotFoundError when templateSlug is not registered", async () => {
    const input = { ...VALID_INPUT, templateSlug: "does-not-exist" };

    await expect(deployAutomation(input)).rejects.toBeInstanceOf(
      TemplateNotFoundError,
    );

    expect(mockCreateWorkflow).not.toHaveBeenCalled();
    expect(mockInsertAutomation).not.toHaveBeenCalled();
  });

  // ── 3. Invalid config ──────────────────────────────────────────────────────
  it("throws TemplateConfigInvalidError without calling n8n when config is invalid", async () => {
    const input = { ...VALID_INPUT, config: { mailbox: "gmail", label: "" } };

    await expect(deployAutomation(input)).rejects.toBeInstanceOf(
      TemplateConfigInvalidError,
    );

    expect(mockCreateWorkflow).not.toHaveBeenCalled();
    expect(mockInsertAutomation).not.toHaveBeenCalled();
  });

  // ── 4. Missing connection ──────────────────────────────────────────────────
  it("throws MissingConnectionError (from injection layer) without calling n8n or DB", async () => {
    mockInjectCredentialsAndLabels.mockRejectedValue(
      new MissingConnectionError("user-uuid-abc", "gmail"),
    );

    await expect(deployAutomation(VALID_INPUT)).rejects.toBeInstanceOf(
      MissingConnectionError,
    );

    // Injection failed before n8n call
    expect(mockCreateWorkflow).not.toHaveBeenCalled();
    expect(mockInsertAutomation).not.toHaveBeenCalled();
  });

  // ── 5. Unresolved placeholder ──────────────────────────────────────────────
  it("throws UnresolvedPlaceholderError without calling n8n or DB", async () => {
    mockInjectCredentialsAndLabels.mockRejectedValue(
      new UnresolvedPlaceholderError(["{{GMAIL_CREDENTIAL_ID}}"]),
    );

    await expect(deployAutomation(VALID_INPUT)).rejects.toBeInstanceOf(
      UnresolvedPlaceholderError,
    );

    expect(mockCreateWorkflow).not.toHaveBeenCalled();
    expect(mockInsertAutomation).not.toHaveBeenCalled();
  });

  // ── 6. n8n createWorkflow fails ────────────────────────────────────────────
  it("throws N8nServerError when createWorkflow fails, without calling DB insert", async () => {
    const n8nErr = new N8nServerError(500, "internal error");
    mockCreateWorkflow.mockRejectedValue(n8nErr);

    await expect(deployAutomation(VALID_INPUT)).rejects.toThrow(n8nErr);

    expect(mockInsertAutomation).not.toHaveBeenCalled();
    // No rollback needed — nothing was created
    expect(mockDeleteWorkflow).not.toHaveBeenCalled();
  });

  // ── 7. DB insert fails AFTER n8n create → rollback ─────────────────────────
  it("calls deleteWorkflow (rollback) and re-throws DB error when insert fails", async () => {
    const dbError = new Error("DB connection refused");
    mockInsertAutomation.mockRejectedValue(dbError);

    await expect(deployAutomation(VALID_INPUT)).rejects.toThrow(dbError);

    // n8n workflow was created
    expect(mockCreateWorkflow).toHaveBeenCalledOnce();

    // Rollback: deleteWorkflow called with the created workflow id
    expect(mockDeleteWorkflow).toHaveBeenCalledOnce();
    expect(mockDeleteWorkflow).toHaveBeenCalledWith("n8n-wf-xyz");
  });

  it("re-throws original DB error (not rollback error) when rollback also fails", async () => {
    const dbError = new Error("DB connection refused");
    const rollbackError = new Error("deleteWorkflow also failed");

    mockInsertAutomation.mockRejectedValue(dbError);
    mockDeleteWorkflow.mockRejectedValue(rollbackError);

    // Original DB error should be thrown
    await expect(deployAutomation(VALID_INPUT)).rejects.toThrow(dbError);
    await expect(deployAutomation(VALID_INPUT)).rejects.not.toThrow(rollbackError);
  });

  // ── 8. Rollback failure logged loudly ──────────────────────────────────────
  it("logs error with n8nWorkflowId when rollback fails (orphan workflow telemetry)", async () => {
    const dbError = new Error("DB down");
    const rollbackError = new Error("rollback also failed");

    mockInsertAutomation.mockRejectedValue(dbError);
    mockDeleteWorkflow.mockRejectedValue(rollbackError);

    try {
      await deployAutomation(VALID_INPUT);
    } catch {
      // expected
    }

    // logger.error should have been called with n8nWorkflowId in the payload
    const errorCallArgs = mockLoggerError.mock.calls;
    const orphanLog = errorCallArgs.find((call: unknown[]) =>
      call.some(
        (arg) =>
          typeof arg === "object" &&
          arg !== null &&
          "n8nWorkflowId" in (arg as Record<string, unknown>),
      ),
    );
    expect(orphanLog).toBeDefined();
  });
});
