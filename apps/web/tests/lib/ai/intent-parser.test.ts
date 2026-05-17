/**
 * Unit tests for apps/web/lib/ai/intent-parser.ts
 *
 * Strategy: mock the `ai` package's `generateObject` function (no real Bedrock calls),
 * mock fs (no filesystem reads), mock models (no real AWS provider construction).
 * All tests exercise the public parseIntent() function.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  NoObjectGeneratedError,
  TypeValidationError,
  APICallError,
} from "ai";
import type * as AiTypes from "ai";

// ---------------------------------------------------------------------------
// Hoisted mock factories (must be defined before vi.mock calls)
// ---------------------------------------------------------------------------

const { mockGenerateObject, mockLoggerInfo, mockLoggerWarn } = vi.hoisted(() => ({
  mockGenerateObject: vi.fn(),
  mockLoggerInfo: vi.fn(),
  mockLoggerWarn: vi.fn(),
}));

// ---------------------------------------------------------------------------
// Module mocks (must be before any imports that trigger module evaluation)
// ---------------------------------------------------------------------------

vi.mock("ai", async (importOriginal) => {
  const original = await importOriginal<typeof AiTypes>();
  return {
    ...original,
    generateObject: mockGenerateObject,
  };
});

vi.mock("@/lib/ai/models", () => ({
  sonnetModel: {
    modelId: "anthropic.claude-sonnet-4-5-20251022-v1:0",
    specificationVersion: "v1",
  },
  haikuModel: {
    modelId: "anthropic.claude-haiku-4-5-20251001-v1:0",
    specificationVersion: "v1",
  },
}));

vi.mock("@/lib/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: mockLoggerInfo,
    warn: mockLoggerWarn,
    error: vi.fn(),
  },
}));

// Mock fs so the prompt file does not need to exist on disk during tests.
vi.mock("fs", () => ({
  default: {
    readFileSync: vi.fn(() => "# Intent Parsing System Prompt\n(mocked)"),
  },
}));

// ---------------------------------------------------------------------------
// Import SUT AFTER mocks
// ---------------------------------------------------------------------------

import { parseIntent } from "@/lib/ai/intent-parser";
import { IntentParseError } from "@/lib/ai/intent-parser.types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

function makeUsage(inputTokens = 120, outputTokens = 80) {
  return {
    inputTokens,
    outputTokens,
    totalTokens: inputTokens + outputTokens,
    inputTokenDetails: {
      noCacheTokens: undefined,
      cacheReadTokens: undefined,
      cacheWriteTokens: undefined,
    },
    outputTokenDetails: {
      textTokens: undefined,
      reasoningTokens: undefined,
    },
  };
}

const HAPPY_PATH_EMAIL_TRIAGE = {
  templateSlug: "email-triage" as const,
  confidence: 0.92,
  draftConfig: {
    classification_examples: {
      urgent: ["klacht van klant"],
      important: ["nieuwe bestelling"],
      noise: ["nieuwsbrief"],
    },
  },
  reasoning: "Clearly maps to email-triage: inbox sorting with urgency classification.",
};

// ---------------------------------------------------------------------------
// Happy path tests
// ---------------------------------------------------------------------------

describe("parseIntent — happy path", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns IntentResult with intent, tokensIn, tokensOut, latencyMs on success", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: HAPPY_PATH_EMAIL_TRIAGE,
      usage: makeUsage(120, 80),
    });

    const result = await parseIntent("Belangrijke mails apart van de ruis");

    expect(result.intent).toEqual(HAPPY_PATH_EMAIL_TRIAGE);
    expect(result.tokensIn).toBe(120);
    expect(result.tokensOut).toBe(80);
    expect(result.latencyMs).toBeTypeOf("number");
    expect(result.latencyMs).toBeGreaterThanOrEqual(0);
  });

  it("passes the system prompt and user input to generateObject", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: HAPPY_PATH_EMAIL_TRIAGE,
      usage: makeUsage(),
    });

    await parseIntent("Belangrijke mails apart van de ruis");

    expect(mockGenerateObject).toHaveBeenCalledWith(
      expect.objectContaining({
        system: expect.stringContaining("Intent Parsing"),
        prompt: "Belangrijke mails apart van de ruis",
        temperature: 0.2,
        maxOutputTokens: 800,
      }),
    );
  });

  it("passes userId to the logger at info level", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: HAPPY_PATH_EMAIL_TRIAGE,
      usage: makeUsage(),
    });

    await parseIntent("Inbox sorteren", { userId: "user-abc-123" });

    expect(mockLoggerInfo).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user-abc-123",
        templateSlug: "email-triage",
        confidence: 0.92,
        latencyMs: expect.any(Number),
        tokensIn: expect.any(Number),
        tokensOut: expect.any(Number),
      }),
      "intent-parser: completed",
    );
  });

  it("does NOT log the raw user input in any log call", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: HAPPY_PATH_EMAIL_TRIAGE,
      usage: makeUsage(),
    });

    const sensitiveInput = "Klachten van mijn klant Bakkerij Pieters";
    await parseIntent(sensitiveInput, { userId: "u-1" });

    const allLogArgs = [
      ...mockLoggerInfo.mock.calls.flat(),
      ...mockLoggerWarn.mock.calls.flat(),
    ];
    const logStr = JSON.stringify(allLogArgs);
    expect(logStr).not.toContain(sensitiveInput);
  });

  it("trims the input before passing to the AI", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: HAPPY_PATH_EMAIL_TRIAGE,
      usage: makeUsage(),
    });

    await parseIntent("  inbox sorteren  ");

    expect(mockGenerateObject).toHaveBeenCalledWith(
      expect.objectContaining({ prompt: "inbox sorteren" }),
    );
  });
});

// ---------------------------------------------------------------------------
// Input validation tests
// ---------------------------------------------------------------------------

describe("parseIntent — input validation", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws IntentParseError on empty string", async () => {
    await expect(parseIntent("")).rejects.toBeInstanceOf(IntentParseError);
    expect(mockGenerateObject).not.toHaveBeenCalled();
  });

  it("throws IntentParseError on whitespace-only string", async () => {
    await expect(parseIntent("   ")).rejects.toBeInstanceOf(IntentParseError);
    expect(mockGenerateObject).not.toHaveBeenCalled();
  });

  it("throws IntentParseError when input exceeds 1000 chars", async () => {
    const longInput = "a".repeat(1001);
    await expect(parseIntent(longInput)).rejects.toBeInstanceOf(IntentParseError);
    expect(mockGenerateObject).not.toHaveBeenCalled();
  });

  it("does not throw for input exactly at 1000 chars", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: HAPPY_PATH_EMAIL_TRIAGE,
      usage: makeUsage(),
    });

    const maxInput = "a".repeat(1000);
    await expect(parseIntent(maxInput)).resolves.toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Graceful null-match on non-conformant AI output
// ---------------------------------------------------------------------------

describe("parseIntent — graceful null-match on bad AI output", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null-match gracefully when AI returns non-conformant output (TypeValidationError)", async () => {
    const sdkError = new TypeValidationError({
      value: { templateSlug: "not-a-valid-slug", confidence: "high" },
      cause: new Error("validation failed"),
    });

    // When generateObject can't validate, the AI SDK wraps it in an error
    // after its internal retry. We simulate this by rejecting with AiInvalidResponseError.
    mockGenerateObject.mockRejectedValueOnce(sdkError);

    const result = await parseIntent("Vage beschrijving van iets");

    expect(result.intent.templateSlug).toBeNull();
    expect(result.intent.confidence).toBe(0);
    expect(result.intent.draftConfig).toBeNull();
    expect(result.intent.reasoning).toBe("Could not parse AI output");
  });

  it("returns null-match gracefully when AI returns NoObjectGeneratedError", async () => {
    const sdkError = new NoObjectGeneratedError({
      message: "No object generated",
      text: undefined,
      response: { id: "r-1", timestamp: new Date(), modelId: "model" },
      usage: makeUsage(),
      finishReason: "stop",
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    const result = await parseIntent("Iets wat de AI niet kon parsen");

    expect(result.intent.templateSlug).toBeNull();
    expect(result.intent.confidence).toBe(0);
  });

  it("logs a warn (not error) when returning null-match due to bad AI output", async () => {
    const sdkError = new NoObjectGeneratedError({
      message: "No object generated",
      text: undefined,
      response: { id: "r-2", timestamp: new Date(), modelId: "model" },
      usage: makeUsage(),
      finishReason: "stop",
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await parseIntent("Iets onparseerbaar");

    expect(mockLoggerWarn).toHaveBeenCalledWith(
      expect.objectContaining({ errorName: "AiInvalidResponseError" }),
      expect.stringContaining("null-match fallback"),
    );
  });
});

// ---------------------------------------------------------------------------
// AI infrastructure error → IntentParseError
// ---------------------------------------------------------------------------

describe("parseIntent — infrastructure errors throw IntentParseError", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws IntentParseError when generateObject throws a network error (AiNetworkError)", async () => {
    const sdkError = new APICallError({
      message: "Service Unavailable",
      url: "https://bedrock.eu-central-1.amazonaws.com",
      requestBodyValues: {},
      statusCode: 503,
      isRetryable: false,
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(parseIntent("Inbox sorteren")).rejects.toBeInstanceOf(IntentParseError);
  });

  it("throws IntentParseError when generateObject throws HTTP 429", async () => {
    const sdkError = new APICallError({
      message: "Too Many Requests",
      url: "https://bedrock.eu-central-1.amazonaws.com",
      requestBodyValues: {},
      statusCode: 429,
      isRetryable: true,
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(parseIntent("Inbox sorteren")).rejects.toBeInstanceOf(IntentParseError);
  });

  it("throws IntentParseError when generateObject throws a plain Error", async () => {
    mockGenerateObject.mockRejectedValueOnce(new Error("ECONNREFUSED"));

    await expect(parseIntent("Inbox sorteren")).rejects.toBeInstanceOf(IntentParseError);
  });

  it("wraps the original error as the cause", async () => {
    const originalError = new Error("ETIMEDOUT");
    mockGenerateObject.mockRejectedValueOnce(originalError);

    let thrownError: IntentParseError | null = null;
    try {
      await parseIntent("Inbox sorteren");
    } catch (err: unknown) {
      if (err instanceof IntentParseError) {
        thrownError = err;
      }
    }

    expect(thrownError).not.toBeNull();
    expect(thrownError?.cause).toBeDefined();
  });
});

// ---------------------------------------------------------------------------
// Result shape for null-slug AI response (model says "I don't know")
// ---------------------------------------------------------------------------

describe("parseIntent — null templateSlug from AI (out-of-scope intent)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns null templateSlug when AI returns it", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: {
        templateSlug: null,
        confidence: 0.1,
        draftConfig: null,
        reasoning: "No matching template for social media posting.",
      },
      usage: makeUsage(),
    });

    const result = await parseIntent("Automatisch posten op LinkedIn");

    expect(result.intent.templateSlug).toBeNull();
    expect(result.intent.confidence).toBe(0.1);
    expect(result.intent.draftConfig).toBeNull();
  });
});
