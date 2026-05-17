/**
 * Unit tests for DB schema + query helpers.
 *
 * No real database connection is used. The tests verify:
 * 1. Schema table objects are exported with the expected column set.
 * 2. The getAutomationsByUserId query helper is a function that returns a
 *    value (the query builder chain) without throwing.
 */

import { describe, it, expect, vi } from "vitest";

// Mock @/lib/env BEFORE importing anything that transitively pulls in @/lib/db
// (queries/automations now imports db, which validates env at module load).
// vi.mock is hoisted to the top of the file, so it runs before the imports below.
vi.mock("@/lib/env", () => ({
  env: {
    NODE_ENV: "test",
    DATABASE_URL: "postgres://test:test@localhost:5432/test",
    SESSION_SECRET: "test-secret-32-bytes-min-padded-padding",
    ENCRYPTION_KEY: Buffer.alloc(32).toString("base64"),
  },
}));

vi.mock("@/lib/db", () => ({
  db: {},
}));

import { automations, runs, connections, auditLogs } from "@/lib/db/schema";
import { getAutomationsByUserId } from "@/lib/db/queries/automations";

// ---------------------------------------------------------------------------
// Schema shape tests — purely structural, no DB needed
// ---------------------------------------------------------------------------

describe("automations table", () => {
  it("is defined and has the expected column names", () => {
    const columnNames = Object.keys(automations);
    expect(columnNames).toContain("id");
    expect(columnNames).toContain("userId");
    expect(columnNames).toContain("name");
    expect(columnNames).toContain("templateId");
    expect(columnNames).toContain("config");
    expect(columnNames).toContain("status");
    expect(columnNames).toContain("createdAt");
    expect(columnNames).toContain("updatedAt");
    expect(columnNames).toContain("deletedAt");
  });
});

describe("runs table", () => {
  it("is defined and has the expected column names", () => {
    const columnNames = Object.keys(runs);
    expect(columnNames).toContain("id");
    expect(columnNames).toContain("automationId");
    expect(columnNames).toContain("status");
    expect(columnNames).toContain("startedAt");
    expect(columnNames).toContain("createdAt");
  });
});

describe("connections table", () => {
  it("is defined and has the expected column names", () => {
    const columnNames = Object.keys(connections);
    expect(columnNames).toContain("id");
    expect(columnNames).toContain("userId");
    expect(columnNames).toContain("provider");
    expect(columnNames).toContain("status");
  });
});

describe("auditLogs table", () => {
  it("is defined and has the expected column names", () => {
    const columnNames = Object.keys(auditLogs);
    expect(columnNames).toContain("id");
    expect(columnNames).toContain("action");
    expect(columnNames).toContain("createdAt");
  });
});

// ---------------------------------------------------------------------------
// getAutomationsByUserId — query helper unit test (no DB)
// ---------------------------------------------------------------------------

describe("getAutomationsByUserId", () => {
  it("is a function", () => {
    expect(typeof getAutomationsByUserId).toBe("function");
  });

  it("calls db.select().from().where() and returns the result", () => {
    // Minimal stub that mirrors the Drizzle query builder chain.
    const whereMock = vi.fn().mockReturnValue("query-result");
    const fromMock = vi.fn().mockReturnValue({ where: whereMock });
    const selectMock = vi.fn().mockReturnValue({ from: fromMock });

    const mockDb = { select: selectMock };

    const userId = "00000000-0000-0000-0000-000000000001";
    const result = getAutomationsByUserId(mockDb, userId);

    expect(selectMock).toHaveBeenCalledOnce();
    expect(fromMock).toHaveBeenCalledWith(automations);
    expect(whereMock).toHaveBeenCalledOnce();
    expect(result).toBe("query-result");
  });
});
