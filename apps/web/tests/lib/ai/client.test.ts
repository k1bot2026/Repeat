/**
 * Tests for apps/web/lib/ai/client.ts
 *
 * Strategy: mock the `ai` package's `generateObject` function so no real
 * Bedrock calls are made. Each test exercises one behaviour of the two
 * public helpers: generateStructured and classify.
 *
 * We also test the error-mapping layer (errors.ts) inline here so the full
 * call chain is covered end-to-end without needing a separate test file.
 */

import { describe, it, expect, vi, beforeEach } from "vitest";
import { z } from "zod";
import {
  APICallError,
  RetryError,
  NoObjectGeneratedError,
  TypeValidationError,
  JSONParseError,
} from "ai";
import type * as AiTypes from "ai";

// ---------------------------------------------------------------------------
// Mock the `ai` module BEFORE importing client so the mock is in place.
// ---------------------------------------------------------------------------

vi.mock("ai", async (importOriginal) => {
  const original = await importOriginal<typeof AiTypes>();
  return {
    ...original,
    // generateObject is replaced; all error classes are kept from the real module.
    generateObject: vi.fn(),
  };
});

// Mock the models module so no real Bedrock provider is constructed
// (that would fail without real AWS creds at test time).
vi.mock("@/lib/ai/models", () => ({
  sonnetModel: { modelId: "anthropic.claude-sonnet-4-5-20251022-v1:0", specificationVersion: "v1" },
  haikuModel: { modelId: "anthropic.claude-haiku-4-5-20251001-v1:0", specificationVersion: "v1" },
}));

// Silence the logger so test output stays clean.
vi.mock("@/lib/logger", () => ({
  logger: {
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  },
}));

// Import AFTER mocks are registered.
import { generateObject } from "ai";
import { generateStructured, classify } from "@/lib/ai/client";
import {
  AiRateLimitError,
  AiTimeoutError,
  AiInvalidResponseError,
  AiNetworkError,
} from "@/lib/ai/errors";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const mockGenerateObject = vi.mocked(generateObject);

function makeUsage() {
  return {
    inputTokens: 10,
    outputTokens: 20,
    totalTokens: 30,
    inputTokenDetails: {
      noCacheTokens: undefined,
      cacheReadTokens: undefined,
      cacheWriteTokens: undefined,
    },
    outputTokenDetails: {
      textTokens: undefined,
      reasoningTokens: undefined,
    },
  } as const;
}

// ---------------------------------------------------------------------------
// generateStructured — happy path
// ---------------------------------------------------------------------------

describe("generateStructured — happy path", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns parsed object matching the schema", async () => {
    const schema = z.object({ name: z.string(), count: z.number() });

    mockGenerateObject.mockResolvedValueOnce({
      object: { name: "test", count: 42 },
      usage: makeUsage(),
    } as Awaited<ReturnType<typeof generateObject>>);

    const result = await generateStructured(schema, "Prompt text");

    expect(result).toEqual({ name: "test", count: 42 });
  });

  it("passes temperature and maxOutputTokens overrides to generateObject", async () => {
    const schema = z.object({ value: z.string() });

    mockGenerateObject.mockResolvedValueOnce({
      object: { value: "ok" },
      usage: makeUsage(),
    } as Awaited<ReturnType<typeof generateObject>>);

    await generateStructured(schema, "Prompt", { temperature: 0.5, maxOutputTokens: 512 });

    expect(mockGenerateObject).toHaveBeenCalledWith(
      expect.objectContaining({ temperature: 0.5, maxOutputTokens: 512 }),
    );
  });

  it("uses haiku model when model option is 'haiku'", async () => {
    const schema = z.object({ ok: z.boolean() });

    mockGenerateObject.mockResolvedValueOnce({
      object: { ok: true },
      usage: makeUsage(),
    } as Awaited<ReturnType<typeof generateObject>>);

    await generateStructured(schema, "Prompt", { model: "haiku" });

    // The mock model object should be the haiku model
    expect(mockGenerateObject).toHaveBeenCalledWith(
      expect.objectContaining({
        model: expect.objectContaining({
          modelId: "anthropic.claude-haiku-4-5-20251001-v1:0",
        }),
      }),
    );
  });
});

// ---------------------------------------------------------------------------
// classify — happy path
// ---------------------------------------------------------------------------

describe("classify — happy path", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the category string from the model output", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: { category: "urgent" },
      usage: makeUsage(),
    } as Awaited<ReturnType<typeof generateObject>>);

    const result = await classify("Spoedopdracht: defecte machine", [
      "urgent",
      "important",
      "routine",
      "noise",
      "spam",
    ]);

    expect(result).toBe("urgent");
  });

  it("uses haiku model by default", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: { category: "routine" },
      usage: makeUsage(),
    } as Awaited<ReturnType<typeof generateObject>>);

    await classify("Some text", ["routine", "urgent"]);

    expect(mockGenerateObject).toHaveBeenCalledWith(
      expect.objectContaining({
        model: expect.objectContaining({
          modelId: "anthropic.claude-haiku-4-5-20251001-v1:0",
        }),
      }),
    );
  });

  it("passes custom instructions into the prompt", async () => {
    mockGenerateObject.mockResolvedValueOnce({
      object: { category: "spam" },
      usage: makeUsage(),
    } as Awaited<ReturnType<typeof generateObject>>);

    await classify("Buy now!", ["spam", "ham"], {
      instructions: "You are an email classifier.",
    });

    expect(mockGenerateObject).toHaveBeenCalledWith(
      expect.objectContaining({
        prompt: expect.stringContaining("You are an email classifier."),
      }),
    );
  });

  it("throws Error when categories is empty", async () => {
    await expect(classify("text", [])).rejects.toThrow(
      "classify: categories must be a non-empty array",
    );
  });
});

// ---------------------------------------------------------------------------
// Error mapping — generateStructured throws typed AiError subclasses
// ---------------------------------------------------------------------------

describe("generateStructured — error mapping", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("maps HTTP 429 APICallError → AiRateLimitError", async () => {
    const sdkError = new APICallError({
      message: "Too Many Requests",
      url: "https://bedrock.eu-central-1.amazonaws.com",
      requestBodyValues: {},
      statusCode: 429,
      isRetryable: true,
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiRateLimitError,
    );
  });

  it("maps ThrottlingException message → AiRateLimitError", async () => {
    const sdkError = new APICallError({
      message: "ThrottlingException: Rate exceeded",
      url: "https://bedrock.eu-central-1.amazonaws.com",
      requestBodyValues: {},
      isRetryable: true,
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiRateLimitError,
    );
  });

  it("maps RetryError → AiTimeoutError", async () => {
    const sdkError = new RetryError({
      message: "Max retries exceeded",
      reason: "maxRetriesExceeded",
      errors: [],
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiTimeoutError,
    );
  });

  it("maps NoObjectGeneratedError → AiInvalidResponseError", async () => {
    const sdkError = new NoObjectGeneratedError({
      message: "No object generated",
      text: undefined,
      response: { id: "id-1", timestamp: new Date(), modelId: "model" },
      usage: makeUsage(),
      finishReason: "stop",
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiInvalidResponseError,
    );
  });

  it("maps TypeValidationError → AiInvalidResponseError", async () => {
    const sdkError = new TypeValidationError({
      value: { bad: true },
      cause: new Error("validation failed"),
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiInvalidResponseError,
    );
  });

  it("maps JSONParseError → AiInvalidResponseError", async () => {
    const sdkError = new JSONParseError({
      text: "not-json",
      cause: new Error("unexpected token"),
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiInvalidResponseError,
    );
  });

  it("maps non-429 APICallError → AiNetworkError", async () => {
    const sdkError = new APICallError({
      message: "Service Unavailable",
      url: "https://bedrock.eu-central-1.amazonaws.com",
      requestBodyValues: {},
      statusCode: 503,
      isRetryable: false,
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiNetworkError,
    );
  });

  it("maps plain Error with 'timeout' in message → AiTimeoutError", async () => {
    mockGenerateObject.mockRejectedValueOnce(new Error("ETIMEDOUT connecting to bedrock"));

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiTimeoutError,
    );
  });

  it("maps unrecognised plain Error → AiNetworkError", async () => {
    mockGenerateObject.mockRejectedValueOnce(new Error("something unexpected"));

    await expect(generateStructured(z.object({ x: z.string() }), "prompt")).rejects.toBeInstanceOf(
      AiNetworkError,
    );
  });
});

// ---------------------------------------------------------------------------
// Zod rejection on bad model output (generateStructured)
// ---------------------------------------------------------------------------

describe("generateStructured — Zod schema rejection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("throws AiInvalidResponseError when model output fails schema validation", async () => {
    // Simulate the SDK throwing NoObjectGeneratedError because the model
    // returned a response that does not match the schema after retries.
    const schema = z.object({ email: z.string().email() });

    const sdkError = new NoObjectGeneratedError({
      message: "No object generated",
      text: '{"email": "not-an-email"}',
      response: { id: "id-2", timestamp: new Date(), modelId: "model" },
      usage: makeUsage(),
      finishReason: "stop",
    });

    mockGenerateObject.mockRejectedValueOnce(sdkError);

    await expect(generateStructured(schema, "give me an email")).rejects.toBeInstanceOf(
      AiInvalidResponseError,
    );
  });
});
