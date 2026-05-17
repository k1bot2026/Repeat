/**
 * Tests for apps/web/app/api/ai/classify-email/route.ts
 *
 * Strategy:
 *  - Mock `@/lib/ai/client` so no real Bedrock calls are made.
 *  - Mock `@/lib/env` to control INTERNAL_API_TOKEN without process.env surgery.
 *  - Mock `fs` to avoid filesystem dependency on the prompt file.
 *  - Mock `@/lib/logger` to keep test output clean and assert log calls.
 *
 * Test cases:
 *  1. Happy path — valid token + valid body → 200 with category/confidence/reasoning
 *  2. Missing X-Internal-Token → 401
 *  3. Wrong X-Internal-Token → 401
 *  4. Zod input rejection (invalid body) → 400 with structured error
 *  5. AI error (AiError subclass) → 502 with structured error
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

// ---------------------------------------------------------------------------
// vi.hoisted — define mock factories before vi.mock calls reference them
// ---------------------------------------------------------------------------

const { mockGenerateStructured, mockLoggerInfo } = vi.hoisted(() => {
  return {
    mockGenerateStructured: vi.fn(),
    mockLoggerInfo: vi.fn(),
  };
});

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

// Mock the AI client so no real Bedrock calls happen.
vi.mock("@/lib/ai/client", () => ({
  generateStructured: mockGenerateStructured,
}));

// Mock env to provide a stable INTERNAL_API_TOKEN without polluting process.env.
vi.mock("@/lib/env", () => ({
  env: {
    INTERNAL_API_TOKEN: "test-internal-token-32-chars-xxxxx",
  },
}));

// Mock the logger to silence output and allow assertions.
vi.mock("@/lib/logger", () => ({
  logger: {
    info: mockLoggerInfo,
    debug: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Mock fs so the prompt file doesn't need to exist on disk during tests.
vi.mock("fs", () => ({
  default: {
    readFileSync: vi.fn(
      () => `## System prompt
\`\`\`
Je bent een e-mailclassificatie-assistent.

Urgent voorbeelden:
{{USER_EXAMPLES_URGENT}}

Belangrijk voorbeelden:
{{USER_EXAMPLES_IMPORTANT}}

Ruis voorbeelden:
{{USER_EXAMPLES_NOISE}}

Van: {{EMAIL_FROM}}
Onderwerp: {{EMAIL_SUBJECT}}
Bericht: {{EMAIL_BODY_SNIPPET}}

Output JSON:
{"category": "...", "confidence": 0.0, "reasoning": "..."}
\`\`\`
`,
    ),
  },
}));

// ---------------------------------------------------------------------------
// Import the route handler AFTER mocks are registered.
// ---------------------------------------------------------------------------

import { POST } from "@/app/api/ai/classify-email/route";
import { AiNetworkError, AiRateLimitError } from "@/lib/ai/errors";

// ---------------------------------------------------------------------------
// Test fixtures
// ---------------------------------------------------------------------------

const VALID_TOKEN = "test-internal-token-32-chars-xxxxx";

const VALID_BODY = {
  userId: "550e8400-e29b-41d4-a716-446655440000",
  emailSubject: "Spoedopdracht: machine kapot",
  emailFrom: "klant@bakkerij.nl",
  emailBodyText: "Onze mixer is kapot en we kunnen niet produceren. Bel ons z.s.m.",
  userExamples: {
    urgent: ["Machine kapot", "Klacht van klant"],
    important: ["Nieuwe offerte aanvraag"],
    noise: ["Nieuwsbrief", "LinkedIn melding"],
  },
};

const HAPPY_PATH_AI_RESULT = {
  category: "urgent" as const,
  confidence: 0.95,
  reasoning: "Klant meldt kapotte machine met productiestop, directe actie vereist.",
};

// ---------------------------------------------------------------------------
// Helper: build a NextRequest
// ---------------------------------------------------------------------------

function makeRequest(
  body: unknown,
  headers: Record<string, string> = {},
): NextRequest {
  return new NextRequest("http://localhost/api/ai/classify-email", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      ...headers,
    },
    body: JSON.stringify(body),
  });
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("POST /api/ai/classify-email", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ── 1. Happy path ──────────────────────────────────────────────────────────
  describe("happy path", () => {
    it("returns 200 with category, confidence, and reasoning when AI succeeds", async () => {
      mockGenerateStructured.mockResolvedValueOnce(HAPPY_PATH_AI_RESULT);

      const request = makeRequest(VALID_BODY, { "x-internal-token": VALID_TOKEN });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(200);
      expect(json).toEqual({
        category: "urgent",
        confidence: 0.95,
        reasoning: "Klant meldt kapotte machine met productiestop, directe actie vereist.",
      });
    });

    it("logs userId, model, latencyMs, resultCategory, resultConfidence at info level", async () => {
      mockGenerateStructured.mockResolvedValueOnce(HAPPY_PATH_AI_RESULT);

      const request = makeRequest(VALID_BODY, { "x-internal-token": VALID_TOKEN });
      await POST(request);

      expect(mockLoggerInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: VALID_BODY.userId,
          model: "haiku",
          latencyMs: expect.any(Number),
          resultCategory: "urgent",
          resultConfidence: 0.95,
        }),
        "classify-email completed",
      );
    });

    it("never logs emailSubject, emailFrom, or emailBodyText", async () => {
      mockGenerateStructured.mockResolvedValueOnce(HAPPY_PATH_AI_RESULT);

      const request = makeRequest(VALID_BODY, { "x-internal-token": VALID_TOKEN });
      await POST(request);

      const allLogCalls = mockLoggerInfo.mock.calls.flat();
      const logStr = JSON.stringify(allLogCalls);

      expect(logStr).not.toContain(VALID_BODY.emailSubject);
      expect(logStr).not.toContain(VALID_BODY.emailFrom);
      expect(logStr).not.toContain(VALID_BODY.emailBodyText);
    });

    it("truncates emailBodyText to 500 chars before forwarding to AI", async () => {
      mockGenerateStructured.mockResolvedValueOnce(HAPPY_PATH_AI_RESULT);

      const longBody = "A".repeat(1000);
      const requestBody = { ...VALID_BODY, emailBodyText: longBody };
      const request = makeRequest(requestBody, { "x-internal-token": VALID_TOKEN });
      await POST(request);

      // The prompt passed to generateStructured should contain at most 500 "A"s
      const promptArg = mockGenerateStructured.mock.calls[0]?.[1] as string | undefined;
      expect(promptArg).toBeDefined();
      if (promptArg) {
        // Count occurrences of "A" — should be exactly 500
        const aCount = (promptArg.match(/A/g) ?? []).length;
        expect(aCount).toBe(500);
      }
    });
  });

  // ── 2. Missing X-Internal-Token → 401 ─────────────────────────────────────
  describe("auth — missing token", () => {
    it("returns 401 when X-Internal-Token header is absent", async () => {
      const request = makeRequest(VALID_BODY);
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(401);
      expect(json).toMatchObject({
        error: {
          code: "UNAUTHORIZED",
        },
      });
    });

    it("does not call generateStructured when token is missing", async () => {
      const request = makeRequest(VALID_BODY);
      await POST(request);

      expect(mockGenerateStructured).not.toHaveBeenCalled();
    });
  });

  // ── 3. Wrong X-Internal-Token → 401 ───────────────────────────────────────
  describe("auth — wrong token", () => {
    it("returns 401 when X-Internal-Token is incorrect", async () => {
      const request = makeRequest(VALID_BODY, { "x-internal-token": "wrong-token-value" });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(401);
      expect(json).toMatchObject({
        error: {
          code: "UNAUTHORIZED",
        },
      });
    });

    it("does not call generateStructured when token is wrong", async () => {
      const request = makeRequest(VALID_BODY, { "x-internal-token": "bad" });
      await POST(request);

      expect(mockGenerateStructured).not.toHaveBeenCalled();
    });
  });

  // ── 4. Zod input rejection → 400 ──────────────────────────────────────────
  describe("input validation", () => {
    it("returns 400 with VALIDATION_ERROR code when userId is not a UUID", async () => {
      const badBody = { ...VALID_BODY, userId: "not-a-uuid" };
      const request = makeRequest(badBody, { "x-internal-token": VALID_TOKEN });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(400);
      expect(json).toMatchObject({
        error: {
          code: "VALIDATION_ERROR",
          details: expect.any(Array),
        },
      });
    });

    it("returns 400 when userExamples.urgent is empty", async () => {
      const badBody = {
        ...VALID_BODY,
        userExamples: { ...VALID_BODY.userExamples, urgent: [] },
      };
      const request = makeRequest(badBody, { "x-internal-token": VALID_TOKEN });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it("returns 400 when body is not JSON", async () => {
      const request = new NextRequest("http://localhost/api/ai/classify-email", {
        method: "POST",
        headers: {
          "Content-Type": "text/plain",
          "x-internal-token": VALID_TOKEN,
        },
        body: "not json",
      });
      const response = await POST(request);

      expect(response.status).toBe(400);
    });

    it("does not call generateStructured when Zod validation fails", async () => {
      const badBody = { ...VALID_BODY, emailSubject: "" };
      const request = makeRequest(badBody, { "x-internal-token": VALID_TOKEN });
      await POST(request);

      expect(mockGenerateStructured).not.toHaveBeenCalled();
    });
  });

  // ── 5. AI error → 502 ─────────────────────────────────────────────────────
  describe("AI error handling", () => {
    it("returns 502 with AI_ERROR code when generateStructured throws AiNetworkError", async () => {
      mockGenerateStructured.mockRejectedValueOnce(new AiNetworkError(new Error("ECONNREFUSED")));

      const request = makeRequest(VALID_BODY, { "x-internal-token": VALID_TOKEN });
      const response = await POST(request);
      const json = await response.json() as unknown;

      expect(response.status).toBe(502);
      expect(json).toMatchObject({
        error: {
          code: "AI_ERROR",
        },
      });
    });

    it("returns 502 with AI_ERROR code when generateStructured throws AiRateLimitError", async () => {
      mockGenerateStructured.mockRejectedValueOnce(new AiRateLimitError(new Error("429")));

      const request = makeRequest(VALID_BODY, { "x-internal-token": VALID_TOKEN });
      const response = await POST(request);

      expect(response.status).toBe(502);
    });

    it("logs failure metadata (no email content) when AI call fails", async () => {
      const aiErr = new AiNetworkError(new Error("network down"));
      mockGenerateStructured.mockRejectedValueOnce(aiErr);

      const request = makeRequest(VALID_BODY, { "x-internal-token": VALID_TOKEN });
      await POST(request);

      expect(mockLoggerInfo).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: VALID_BODY.userId,
          model: "haiku",
          latencyMs: expect.any(Number),
          error: "AiNetworkError",
        }),
        "classify-email AI call failed",
      );

      // Still no email content in the error log
      const logStr = JSON.stringify(mockLoggerInfo.mock.calls.flat());
      expect(logStr).not.toContain(VALID_BODY.emailSubject);
    });
  });
});
