/**
 * Integration-style tests for the 6 /api/automations routes.
 *
 * Strategy:
 *   - better-auth: mocked to return a session or null.
 *   - deploy / lifecycle functions: mocked entirely.
 *   - next/headers: mocked to satisfy the `headers()` call inside route handlers.
 *   - No real DB or n8n calls.
 *
 * Routes tested:
 *   GET    /api/automations            → list
 *   POST   /api/automations            → create
 *   GET    /api/automations/[id]       → get single
 *   DELETE /api/automations/[id]       → delete
 *   POST   /api/automations/[id]/activate
 *   POST   /api/automations/[id]/deactivate
 *
 * Coverage: happy path + 401 (unauthenticated) + 404 + validation errors
 *
 * TASK-025 additions:
 *   - Error response shape now includes `action` field.
 *   - Error codes reflect the dictionary (N8N_DOWN instead of N8N_ERROR,
 *     MISSING_CONNECTION_GMAIL instead of MISSING_CONNECTION, etc.)
 *   - Dutch userMessages are returned directly in error.message.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted
// ---------------------------------------------------------------------------

const {
  mockGetSession,
  mockDeployAutomation,
  mockListAutomationsForUser,
  mockGetAutomation,
  mockDeleteAutomation,
  mockActivateAutomation,
  mockDeactivateAutomation,
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockDeployAutomation: vi.fn(),
  mockListAutomationsForUser: vi.fn(),
  mockGetAutomation: vi.fn(),
  mockDeleteAutomation: vi.fn(),
  mockActivateAutomation: vi.fn(),
  mockDeactivateAutomation: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/auth/server", () => ({
  auth: {
    api: {
      getSession: mockGetSession,
    },
  },
}));

vi.mock("@/lib/automations/deploy", () => ({
  deployAutomation: mockDeployAutomation,
}));

vi.mock("@/lib/automations/lifecycle", () => ({
  listAutomationsForUser: mockListAutomationsForUser,
  getAutomation: mockGetAutomation,
  deleteAutomation: mockDeleteAutomation,
  activateAutomation: mockActivateAutomation,
  deactivateAutomation: mockDeactivateAutomation,
  AutomationNotFoundError: class AutomationNotFoundError extends Error {
    constructor(id: string) {
      super(`Automation not found: "${id}"`);
      this.name = "AutomationNotFoundError";
    }
  },
}));

vi.mock("next/headers", () => ({
  headers: vi.fn().mockResolvedValue(new Headers()),
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Import route handlers AFTER mocks
// ---------------------------------------------------------------------------

import { GET as listRoute, POST as createRoute } from "@/app/api/automations/route";
import { GET as getRoute, DELETE as deleteRoute } from "@/app/api/automations/[id]/route";
import { POST as activateRoute } from "@/app/api/automations/[id]/activate/route";
import { POST as deactivateRoute } from "@/app/api/automations/[id]/deactivate/route";

import {
  TemplateNotFoundError,
  TemplateConfigInvalidError,
  MissingConnectionError,
} from "@/lib/templates/errors";
import { N8nServerError, N8nNetworkError } from "@/lib/n8n/errors";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MOCK_SESSION = {
  user: { id: "user-uuid-123", email: "user@example.com", name: "Test User" },
  session: { id: "session-id", userId: "user-uuid-123" },
};

const MOCK_AUTOMATION = {
  id: "automation-uuid-001",
  userId: "user-uuid-123",
  name: "Mijn automatisering",
  templateId: "email-triage",
  config: { mailbox: "gmail" },
  n8nWorkflowId: "n8n-wf-001",
  status: "inactive",
  lastRunAt: null,
  nextRunAt: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  deletedAt: null,
};

const VALID_CREATE_BODY = {
  templateSlug: "email-triage",
  name: "Mijn automatisering",
  config: { mailbox: "gmail", account: "test@example.com" },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function makeRequest(
  url: string,
  method: string,
  body?: unknown,
): NextRequest {
  if (body !== undefined) {
    return new NextRequest(url, {
      method,
      body: JSON.stringify(body),
      headers: { "Content-Type": "application/json" },
    });
  }
  return new NextRequest(url, { method });
}

const FAKE_PARAMS = (id: string) =>
  ({ params: Promise.resolve({ id }) }) as { params: Promise<{ id: string }> };

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GET /api/automations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when no session", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest("http://localhost/api/automations", "GET");
    const res = await listRoute(req);
    expect(res.status).toBe(401);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 200 with automations array on happy path", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockListAutomationsForUser.mockResolvedValue([MOCK_AUTOMATION]);

    const req = makeRequest("http://localhost/api/automations", "GET");
    const res = await listRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json() as { automations: unknown[] };
    expect(json.automations).toHaveLength(1);
    expect(mockListAutomationsForUser).toHaveBeenCalledWith("user-uuid-123");
  });

  it("returns empty array when user has no automations", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockListAutomationsForUser.mockResolvedValue([]);

    const req = makeRequest("http://localhost/api/automations", "GET");
    const res = await listRoute(req);
    expect(res.status).toBe(200);
    const json = await res.json() as { automations: unknown[] };
    expect(json.automations).toEqual([]);
  });
});

// ---------------------------------------------------------------------------

describe("POST /api/automations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when no session", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    expect(res.status).toBe(401);
  });

  it("returns 201 with automation on happy path", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockResolvedValue(MOCK_AUTOMATION);

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    expect(res.status).toBe(201);
    const json = await res.json() as { automation: typeof MOCK_AUTOMATION };
    expect(json.automation.id).toBe("automation-uuid-001");
    expect(mockDeployAutomation).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-uuid-123",
        templateSlug: "email-triage",
        name: "Mijn automatisering",
      }),
    );
  });

  it("returns 400 with VALIDATION_ERROR when body is missing templateSlug", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);

    const req = makeRequest("http://localhost/api/automations", "POST", {
      config: { mailbox: "gmail" },
    });
    const res = await createRoute(req);
    expect(res.status).toBe(400);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("VALIDATION_ERROR");
  });

  it("returns 400 when templateSlug body is not JSON", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);

    const req = new NextRequest("http://localhost/api/automations", {
      method: "POST",
      headers: { "Content-Type": "text/plain" },
      body: "not json",
    });
    const res = await createRoute(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 with TEMPLATE_NOT_FOUND when template is missing", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(new TemplateNotFoundError("unknown-tpl"));

    const req = makeRequest("http://localhost/api/automations", "POST", {
      ...VALID_CREATE_BODY,
      templateSlug: "unknown-tpl",
    });
    const res = await createRoute(req);
    expect(res.status).toBe(400);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("TEMPLATE_NOT_FOUND");
  });

  it("returns 400 with TEMPLATE_CONFIG_INVALID when config fails validation", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    const zodError = new z.ZodError([
      { code: "too_small", minimum: 1, type: "string", inclusive: true, path: ["label"], message: "Required" },
    ]);
    mockDeployAutomation.mockRejectedValue(
      new TemplateConfigInvalidError("email-triage", zodError),
    );

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    expect(res.status).toBe(400);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("TEMPLATE_CONFIG_INVALID");
  });

  it("returns 400 with MISSING_CONNECTION_GMAIL when gmail not connected (TASK-025)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(
      new MissingConnectionError("user-uuid-123", "gmail"),
    );

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    // TASK-025: was 404/MISSING_CONNECTION; now 400/MISSING_CONNECTION_GMAIL
    expect(res.status).toBe(400);
    const json = await res.json() as { error: { code: string; message: string; action: unknown } };
    expect(json.error.code).toBe("MISSING_CONNECTION_GMAIL");
    // message is Dutch (not English)
    expect(json.error.message).toBeTruthy();
    expect(json.error.message.toLowerCase()).not.toContain("connection not found");
    // action CTA should be present for Gmail connection
    expect(json.error.action).not.toBeNull();
  });

  it("returns 503 with N8N_DOWN when n8n server fails (TASK-025)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(new N8nServerError(500, "n8n down"));

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    // TASK-025: was 500/N8N_ERROR; now 503/N8N_DOWN
    expect(res.status).toBe(503);
    const json = await res.json() as { error: { code: string; message: string } };
    expect(json.error.code).toBe("N8N_DOWN");
    // message is Dutch
    expect(json.error.message).toBeTruthy();
  });

  it("returns 503 with N8N_NETWORK when n8n is unreachable (TASK-025)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(
      new N8nNetworkError("ECONNREFUSED"),
    );

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    expect(res.status).toBe(503);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("N8N_NETWORK");
  });
});

// ---------------------------------------------------------------------------

describe("GET /api/automations/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when no session", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest("http://localhost/api/automations/automation-uuid-001", "GET");
    const res = await getRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(401);
  });

  it("returns 200 with automation on happy path", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);

    const req = makeRequest("http://localhost/api/automations/automation-uuid-001", "GET");
    const res = await getRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(200);
    const json = await res.json() as { automation: typeof MOCK_AUTOMATION };
    expect(json.automation.id).toBe("automation-uuid-001");
    expect(mockGetAutomation).toHaveBeenCalledWith("automation-uuid-001", "user-uuid-123");
  });

  it("returns 404 when automation not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(null);

    const req = makeRequest("http://localhost/api/automations/unknown-id", "GET");
    const res = await getRoute(req, FAKE_PARAMS("unknown-id"));
    expect(res.status).toBe(404);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("NOT_FOUND");
  });
});

// ---------------------------------------------------------------------------

describe("DELETE /api/automations/[id]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when no session", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest("http://localhost/api/automations/automation-uuid-001", "DELETE");
    const res = await deleteRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(401);
  });

  it("returns 204 on successful deletion", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeleteAutomation.mockResolvedValue(undefined);

    const req = makeRequest("http://localhost/api/automations/automation-uuid-001", "DELETE");
    const res = await deleteRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(204);
    expect(mockDeleteAutomation).toHaveBeenCalledWith(
      "automation-uuid-001",
      "user-uuid-123",
    );
  });

  it("returns 404 when automation not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);

    // We need to import AutomationNotFoundError directly from the mock
    const { AutomationNotFoundError } = await import("@/lib/automations/lifecycle");
    mockDeleteAutomation.mockRejectedValue(new AutomationNotFoundError("not-found-id"));

    const req = makeRequest("http://localhost/api/automations/not-found-id", "DELETE");
    const res = await deleteRoute(req, FAKE_PARAMS("not-found-id"));
    expect(res.status).toBe(404);
  });
});

// ---------------------------------------------------------------------------

describe("POST /api/automations/[id]/activate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when no session", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/activate",
      "POST",
    );
    const res = await activateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(401);
  });

  it("returns 200 with updated automation on happy path", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    const activeAutomation = { ...MOCK_AUTOMATION, status: "active" };
    mockActivateAutomation.mockResolvedValue(activeAutomation);

    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/activate",
      "POST",
    );
    const res = await activateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(200);
    const json = await res.json() as { automation: typeof activeAutomation };
    expect(json.automation.status).toBe("active");
    expect(mockActivateAutomation).toHaveBeenCalledWith(
      "automation-uuid-001",
      "user-uuid-123",
    );
  });

  it("returns 404 when automation not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    const { AutomationNotFoundError } = await import("@/lib/automations/lifecycle");
    mockActivateAutomation.mockRejectedValue(
      new AutomationNotFoundError("automation-uuid-001"),
    );

    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/activate",
      "POST",
    );
    const res = await activateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(404);
  });

  it("returns 503 with N8N_DOWN when n8n fails (TASK-025)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockActivateAutomation.mockRejectedValue(new N8nServerError(500, "n8n down"));

    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/activate",
      "POST",
    );
    const res = await activateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    // TASK-025: was 500/N8N_ERROR; now 503/N8N_DOWN
    expect(res.status).toBe(503);
    const json = await res.json() as { error: { code: string; message: string } };
    expect(json.error.code).toBe("N8N_DOWN");
    // Dutch message, not English
    expect(json.error.message).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------

describe("POST /api/automations/[id]/deactivate", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns 401 when no session", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/deactivate",
      "POST",
    );
    const res = await deactivateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(401);
  });

  it("returns 200 with updated automation on happy path", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    const inactiveAutomation = { ...MOCK_AUTOMATION, status: "inactive" };
    mockDeactivateAutomation.mockResolvedValue(inactiveAutomation);

    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/deactivate",
      "POST",
    );
    const res = await deactivateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(200);
    const json = await res.json() as { automation: typeof inactiveAutomation };
    expect(json.automation.status).toBe("inactive");
    expect(mockDeactivateAutomation).toHaveBeenCalledWith(
      "automation-uuid-001",
      "user-uuid-123",
    );
  });

  it("returns 404 when automation not found", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    const { AutomationNotFoundError } = await import("@/lib/automations/lifecycle");
    mockDeactivateAutomation.mockRejectedValue(
      new AutomationNotFoundError("automation-uuid-001"),
    );

    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/deactivate",
      "POST",
    );
    const res = await deactivateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    expect(res.status).toBe(404);
  });

  it("returns 503 with N8N_DOWN when n8n fails (TASK-025)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeactivateAutomation.mockRejectedValue(new N8nServerError(503, "n8n unavailable"));

    const req = makeRequest(
      "http://localhost/api/automations/automation-uuid-001/deactivate",
      "POST",
    );
    const res = await deactivateRoute(req, FAKE_PARAMS("automation-uuid-001"));
    // TASK-025: was 500/N8N_ERROR; now 503/N8N_DOWN
    expect(res.status).toBe(503);
    const json = await res.json() as { error: { code: string; message: string } };
    expect(json.error.code).toBe("N8N_DOWN");
    expect(json.error.message).toBeTruthy();
  });
});

// ---------------------------------------------------------------------------
// TASK-025: Error response shape validation
// ---------------------------------------------------------------------------

describe("TASK-025 error response shape", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("error response always has code + message + action fields", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(new N8nServerError(500, "down"));

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    const json = await res.json() as { error: Record<string, unknown> };
    expect(json.error).toHaveProperty("code");
    expect(json.error).toHaveProperty("message");
    expect(json.error).toHaveProperty("action");
  });

  it("N8N_DOWN error response has action with Dutch retry label", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(new N8nServerError(503));

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    const json = await res.json() as {
      error: { code: string; message: string; action: { label: string } | null };
    };
    expect(json.error.code).toBe("N8N_DOWN");
    expect(json.error.action).not.toBeNull();
    expect(json.error.action?.label).toBeTruthy();
  });

  it("MISSING_CONNECTION_GMAIL error has action with Gmail connect href", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(
      new MissingConnectionError("user-uuid-123", "gmail"),
    );

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    const json = await res.json() as {
      error: {
        code: string;
        action: { label: string; href: string } | null;
      };
    };
    expect(json.error.code).toBe("MISSING_CONNECTION_GMAIL");
    expect(json.error.action?.href).toBe("/api/oauth/gmail/start");
  });

  it("error.message is Dutch (does not contain raw English error text)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockDeployAutomation.mockRejectedValue(new N8nNetworkError("ECONNREFUSED"));

    const req = makeRequest("http://localhost/api/automations", "POST", VALID_CREATE_BODY);
    const res = await createRoute(req);
    const json = await res.json() as { error: { message: string } };
    // Must not leak raw English internal error text
    expect(json.error.message.toLowerCase()).not.toContain("econnrefused");
    expect(json.error.message.toLowerCase()).not.toContain("error:");
    expect(json.error.message.trim().length).toBeGreaterThan(0);
  });
});
