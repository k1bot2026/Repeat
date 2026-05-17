/**
 * Tests for apps/web/app/api/ai/parse-intent/route.ts
 *
 * Strategy:
 *  - Mock `@/lib/auth/server` to control session presence.
 *  - Mock `@/lib/ai/intent-parser` so no real AI calls are made.
 *  - Mock `next/headers` to avoid RSC context dependency.
 *  - Test: 401 unauthenticated, 400 bad body, 200 success, 429 rate-limit, 503 error.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// Hoisted mock factories
// ---------------------------------------------------------------------------

const {
  mockGetSession,
  mockParseIntent,
  mockLoggerInfo,
  mockLoggerWarn,
  mockLoggerError,
} = vi.hoisted(() => ({
  mockGetSession: vi.fn(),
  mockParseIntent: vi.fn(),
  mockLoggerInfo: vi.fn(),
  mockLoggerWarn: vi.fn(),
  mockLoggerError: vi.fn(),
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

vi.mock("@/lib/ai/intent-parser", () => ({
  parseIntent: mockParseIntent,
  IntentParseError: class IntentParseError extends Error {
    constructor(message: string, cause?: unknown) {
      super(message);
      this.name = "IntentParseError";
      this.cause = cause;
      Object.setPrototypeOf(this, new.target.prototype);
    }
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: mockLoggerInfo,
    warn: mockLoggerWarn,
    error: mockLoggerError,
  },
}));

// next/headers is a RSC API — mock it in tests so the route can be imported
vi.mock("next/headers", () => ({
  headers: vi.fn(() => new Headers()),
}));

// ---------------------------------------------------------------------------
// Import route handler AFTER mocks
// ---------------------------------------------------------------------------

import { POST } from "@/app/api/ai/parse-intent/route";
import { IntentParseError } from "@/lib/ai/intent-parser.types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

/**
 * Each describe block uses a unique userId to avoid cross-test rate-limit contamination.
 * The rate limiter is an in-memory singleton that persists across tests in a single process.
 */
let sessionCounter = 0;
function makeSession(group: string) {
  sessionCounter += 1;
  return {
    user: {
      id: `user-${group}-${sessionCounter}`,
      email: `${group}@test.com`,
      name: "Test User",
    },
    session: { id: `sess-${group}-${sessionCounter}` },
  };
}

// Keep one stable session for the main happy-path describe block — the tests there
// call parseIntent once each, well within the 5/min limit.
const AUTHED_SESSION = makeSession("default");

const HAPPY_INTENT = {
  templateSlug: "email-triage" as const,
  confidence: 0.92,
  draftConfig: { classification_examples: { urgent: ["klacht"], important: ["bestelling"], noise: ["nieuwsbrief"] } },
  reasoning: "Clearly matches email-triage.",
};

const HAPPY_INTENT_RESULT = {
  intent: HAPPY_INTENT,
  tokensIn: 120,
  tokensOut: 80,
  latencyMs: 1234,
};

function makeRequest(body: unknown): NextRequest {
  return new NextRequest("http://localhost/api/ai/parse-intent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("POST /api/ai/parse-intent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    // Reset the parseIntent mock queue so unconsumed "once" values from rate-limit
    // tests or skipped calls don't leak into subsequent tests.
    mockParseIntent.mockReset();
    // Default: authenticated session — reset per test
    mockGetSession.mockResolvedValue(AUTHED_SESSION);
  });

  // ── 1. 401 when unauthenticated ────────────────────────────────────────────
  // Auth tests use mockResolvedValueOnce(null) so no rate-limit slot is consumed.

  describe("authentication", () => {
    it("returns 401 when session is null", async () => {
      mockGetSession.mockResolvedValueOnce(null);

      const request = makeRequest({ input: "Inbox sorteren" });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(401);
      expect(json).toMatchObject({ error: { code: "UNAUTHORIZED" } });
    });

    it("does not call parseIntent when unauthenticated", async () => {
      mockGetSession.mockResolvedValueOnce(null);

      const request = makeRequest({ input: "Inbox sorteren" });
      await POST(request);

      expect(mockParseIntent).not.toHaveBeenCalled();
    });
  });

  // ── 2. 400 when body is invalid ────────────────────────────────────────────
  // Validation tests use unique userIds to avoid rate-limit interactions.

  describe("input validation", () => {
    // Use a unique session for this block — validation tests do consume rate-limit slots
    const validationSession = makeSession("validation");
    beforeEach(() => {
      mockGetSession.mockResolvedValue(validationSession);
    });

    it("returns 400 when body is not valid JSON", async () => {
      const request = new NextRequest("http://localhost/api/ai/parse-intent", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: "not json",
      });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it("returns 400 when input field is missing", async () => {
      const request = makeRequest({});
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(400);
      expect(json).toMatchObject({ error: { code: "VALIDATION_ERROR" } });
    });

    it("returns 400 when input is empty string", async () => {
      const request = makeRequest({ input: "" });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it("does not call parseIntent on invalid body", async () => {
      const request = makeRequest({ input: "" });
      await POST(request);

      expect(mockParseIntent).not.toHaveBeenCalled();
    });
  });

  // ── 3. 200 on success ─────────────────────────────────────────────────────
  // Happy path tests use a unique session to avoid rate-limit interactions.

  describe("happy path", () => {
    const happySession = makeSession("happy");
    beforeEach(() => {
      mockGetSession.mockResolvedValue(happySession);
    });

    it("returns 200 with { intent } on success", async () => {
      mockParseIntent.mockResolvedValueOnce(HAPPY_INTENT_RESULT);

      const request = makeRequest({ input: "Inbox sorteren" });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(200);
      expect(json).toEqual({ intent: HAPPY_INTENT });
    });

    it("does not expose tokensIn, tokensOut, or latencyMs to the client", async () => {
      mockParseIntent.mockResolvedValueOnce(HAPPY_INTENT_RESULT);

      const request = makeRequest({ input: "Inbox sorteren" });
      const response = await POST(request);
      const json = await response.json() as Record<string, unknown>;

      expect(json).not.toHaveProperty("tokensIn");
      expect(json).not.toHaveProperty("tokensOut");
      expect(json).not.toHaveProperty("latencyMs");
    });

    it("calls parseIntent with the input and userId", async () => {
      mockParseIntent.mockResolvedValueOnce(HAPPY_INTENT_RESULT);

      const request = makeRequest({ input: "Facturen in Excel" });
      await POST(request);

      expect(mockParseIntent).toHaveBeenCalledWith("Facturen in Excel", {
        userId: happySession.user.id,
      });
    });
  });

  // ── 4. 429 on rate-limit ───────────────────────────────────────────────────

  describe("rate limiting", () => {
    it("returns 429 after 5 calls from the same user within 1 minute", async () => {
      // Mock 6 successful AI calls
      for (let i = 0; i < 6; i++) {
        mockParseIntent.mockResolvedValueOnce(HAPPY_INTENT_RESULT);
      }

      // Use a unique userId to avoid cross-test contamination with the in-memory store
      const uniqueSession = {
        user: { id: `rate-limit-test-${Date.now()}`, email: "rl@test.com" },
        session: { id: "sess-rl" },
      };
      mockGetSession.mockResolvedValue(uniqueSession);

      const responses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const req = makeRequest({ input: `Verzoek ${i}` });
        const res = await POST(req);
        responses.push(res.status);
      }

      // First 5 should succeed, 6th should be rate-limited
      expect(responses.slice(0, 5).every((s) => s === 200)).toBe(true);
      expect(responses[5]).toBe(429);
    });
  });

  // ── 5. 503 on IntentParseError ─────────────────────────────────────────────

  describe("AI error handling", () => {
    // Use a unique session per test to avoid rate-limit interactions.
    // makeSession() uses a counter so each call yields a unique userId.
    beforeEach(() => {
      mockGetSession.mockResolvedValue(makeSession("err"));
    });

    it("returns 503 when parseIntent throws IntentParseError", async () => {
      mockParseIntent.mockRejectedValueOnce(
        new IntentParseError("AI infrastructure failure."),
      );

      const request = makeRequest({ input: "Inbox sorteren" });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(503);
      expect(json).toMatchObject({ error: { code: "SERVICE_UNAVAILABLE" } });
    });

    it("returns 500 on unexpected error", async () => {
      mockParseIntent.mockRejectedValueOnce(new Error("Something unexpected"));

      const request = makeRequest({ input: "Inbox sorteren" });
      const response = await POST(request);

      expect(response.status).toBe(500);
    });

    it("does not expose raw error messages to the client on 503", async () => {
      mockParseIntent.mockRejectedValueOnce(
        new IntentParseError("Bedrock connection failed — internal details"),
      );

      const request = makeRequest({ input: "Inbox sorteren" });
      const response = await POST(request);
      const json = await response.json() as Record<string, unknown>;

      const jsonStr = JSON.stringify(json);
      expect(jsonStr).not.toContain("Bedrock");
      expect(jsonStr).not.toContain("internal details");
    });
  });
});
