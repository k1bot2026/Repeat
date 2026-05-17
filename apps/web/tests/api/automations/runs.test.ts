/**
 * Tests for GET /api/automations/[id]/runs
 *
 * Strategy:
 *   - auth.api.getSession: mocked
 *   - getAutomation (lifecycle): mocked
 *   - syncRunsForAutomation: mocked
 *   - listRunsByAutomation: mocked
 *   - No real DB or n8n calls
 *
 * Covers:
 *   - 401 when unauthenticated
 *   - 404 when automation belongs to another user (getAutomation returns null)
 *   - 200 with empty list when no runs
 *   - 200 with runs list when present
 *   - syncedAt is a valid ISO-8601 string
 *   - n8n is down → sync gracefully returns 0, still 200 with stale local data
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted
// ---------------------------------------------------------------------------

const {
  mockGetSession,
  mockGetAutomation,
  mockSyncRunsForAutomation,
  mockListRunsByAutomation,
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockGetAutomation: vi.fn(),
  mockSyncRunsForAutomation: vi.fn(),
  mockListRunsByAutomation: vi.fn(),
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

vi.mock("@/lib/automations/lifecycle", () => ({
  getAutomation: mockGetAutomation,
}));

vi.mock("@/lib/automations/runs-sync", () => ({
  syncRunsForAutomation: mockSyncRunsForAutomation,
}));

vi.mock("@/lib/db/queries/runs", () => ({
  listRunsByAutomation: mockListRunsByAutomation,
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
// Import route AFTER mocks
// ---------------------------------------------------------------------------

import { GET } from "@/app/api/automations/[id]/runs/route";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MOCK_SESSION = {
  user: { id: "user-uuid-123", email: "user@example.com", name: "Test User" },
  session: { id: "session-id", userId: "user-uuid-123" },
};

const MOCK_AUTOMATION = {
  id: "auto-uuid-001",
  userId: "user-uuid-123",
  name: "Test Automation",
  templateId: "email-triage",
  config: {},
  n8nWorkflowId: "n8n-wf-001",
  status: "active",
  lastRunAt: null,
  nextRunAt: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
  deletedAt: null,
};

const MOCK_RUN = {
  id: "run-uuid-001",
  automationId: "auto-uuid-001",
  n8nExecutionId: "exec-001",
  status: "success",
  startedAt: new Date("2026-05-01T08:00:00Z"),
  finishedAt: new Date("2026-05-01T08:00:05Z"),
  durationMs: 5000,
  errorMessage: null,
  errorDetails: null,
  itemsProcessed: 3,
  createdAt: new Date("2026-05-01T08:00:05Z"),
};

const FAKE_PARAMS = (id: string) =>
  ({ params: Promise.resolve({ id }) }) as { params: Promise<{ id: string }> };

function makeRequest(url: string): NextRequest {
  return new NextRequest(url, { method: "GET" });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("GET /api/automations/[id]/runs", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSyncRunsForAutomation.mockResolvedValue({ synced: 0 });
    mockListRunsByAutomation.mockResolvedValue([]);
  });

  it("returns 401 when unauthenticated", async () => {
    mockGetSession.mockResolvedValue(null);
    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    const res = await GET(req, FAKE_PARAMS("auto-uuid-001"));
    expect(res.status).toBe(401);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("UNAUTHORIZED");
  });

  it("returns 404 when automation belongs to another user (getAutomation returns null)", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(null);

    const req = makeRequest("http://localhost/api/automations/other-auto/runs");
    const res = await GET(req, FAKE_PARAMS("other-auto"));
    expect(res.status).toBe(404);
    const json = await res.json() as { error: { code: string } };
    expect(json.error.code).toBe("NOT_FOUND");
  });

  it("returns 200 with empty runs array when no runs exist", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);
    mockListRunsByAutomation.mockResolvedValue([]);

    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    const res = await GET(req, FAKE_PARAMS("auto-uuid-001"));
    expect(res.status).toBe(200);
    const json = await res.json() as { runs: unknown[]; syncedAt: string };
    expect(json.runs).toEqual([]);
  });

  it("returns 200 with runs list when runs are present", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);
    mockSyncRunsForAutomation.mockResolvedValue({ synced: 1 });
    mockListRunsByAutomation.mockResolvedValue([MOCK_RUN]);

    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    const res = await GET(req, FAKE_PARAMS("auto-uuid-001"));
    expect(res.status).toBe(200);
    const json = await res.json() as { runs: unknown[]; syncedAt: string };
    expect(json.runs).toHaveLength(1);
  });

  it("returns syncedAt as a valid ISO-8601 timestamp", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);
    mockListRunsByAutomation.mockResolvedValue([]);

    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    const res = await GET(req, FAKE_PARAMS("auto-uuid-001"));
    const json = await res.json() as { syncedAt: string };
    expect(json.syncedAt).toBeDefined();
    const parsed = new Date(json.syncedAt);
    expect(isNaN(parsed.getTime())).toBe(false);
    expect(json.syncedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
  });

  it("returns 200 with stale local data when n8n sync fails (sync returns { synced: 0 })", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);
    // sync is best-effort — never throws, just returns 0
    mockSyncRunsForAutomation.mockResolvedValue({ synced: 0 });
    // But we already have stale data in DB
    mockListRunsByAutomation.mockResolvedValue([MOCK_RUN]);

    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    const res = await GET(req, FAKE_PARAMS("auto-uuid-001"));
    expect(res.status).toBe(200);
    const json = await res.json() as { runs: unknown[] };
    expect(json.runs).toHaveLength(1);
  });

  it("calls syncRunsForAutomation with the loaded automation object", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);
    mockListRunsByAutomation.mockResolvedValue([]);

    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    await GET(req, FAKE_PARAMS("auto-uuid-001"));

    expect(mockSyncRunsForAutomation).toHaveBeenCalledWith(MOCK_AUTOMATION);
  });

  it("calls listRunsByAutomation with automationId and limit 20", async () => {
    mockGetSession.mockResolvedValue(MOCK_SESSION);
    mockGetAutomation.mockResolvedValue(MOCK_AUTOMATION);
    mockListRunsByAutomation.mockResolvedValue([]);

    const req = makeRequest("http://localhost/api/automations/auto-uuid-001/runs");
    await GET(req, FAKE_PARAMS("auto-uuid-001"));

    expect(mockListRunsByAutomation).toHaveBeenCalledWith("auto-uuid-001", 20);
  });
});
