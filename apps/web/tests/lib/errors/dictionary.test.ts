/**
 * Tests for lib/errors/dictionary.ts
 *
 * Validates:
 *   1. Dictionary has an entry for every ErrorCode (type + runtime completeness)
 *   2. No entry has an empty userMessage
 *   3. No userMessage contains common English error words (Dutch-only check)
 *   4. httpStatus values are in expected ranges
 *   5. All severity + logSeverity values are valid
 */

import { describe, it, expect } from "vitest";
import { ERROR_DICTIONARY } from "@/lib/errors/dictionary";
import type { ErrorCode } from "@/lib/errors/types";

// All codes that must exist in the dictionary.
// This list must stay in sync with the ErrorCode type in types.ts.
const ALL_CODES: ErrorCode[] = [
  "N8N_AUTH",
  "N8N_NOT_FOUND",
  "N8N_VALIDATION",
  "N8N_DOWN",
  "N8N_NETWORK",
  "MISSING_CONNECTION_GMAIL",
  "MISSING_CONNECTION_OTHER",
  "OAUTH_EXPIRED",
  "UNRESOLVED_PLACEHOLDER",
  "UNKNOWN",
];

// English words that must NOT appear in user-facing Dutch messages.
const FORBIDDEN_ENGLISH_WORDS = [
  "error",
  "failed",
  "invalid",
  "missing",
  "not found",
];

describe("ERROR_DICTIONARY", () => {
  it("has an entry for every known ErrorCode", () => {
    for (const code of ALL_CODES) {
      expect(
        ERROR_DICTIONARY,
        `Dictionary is missing entry for code: ${code}`,
      ).toHaveProperty(code);
    }
  });

  it("covers exactly the expected set of codes — no extras, no missing", () => {
    const dictionaryCodes = Object.keys(ERROR_DICTIONARY).sort();
    const expectedCodes = [...ALL_CODES].sort();
    expect(dictionaryCodes).toEqual(expectedCodes);
  });

  it("has a non-empty userMessage for every entry", () => {
    for (const [code, entry] of Object.entries(ERROR_DICTIONARY)) {
      expect(
        entry.userMessage,
        `userMessage is empty for code: ${code}`,
      ).toBeTruthy();
      expect(
        entry.userMessage.trim().length,
        `userMessage is whitespace-only for code: ${code}`,
      ).toBeGreaterThan(0);
    }
  });

  it("userMessages do not contain common English error words", () => {
    for (const [code, entry] of Object.entries(ERROR_DICTIONARY)) {
      const lc = entry.userMessage.toLowerCase();
      for (const word of FORBIDDEN_ENGLISH_WORDS) {
        expect(
          lc,
          `userMessage for "${code}" contains English word "${word}": "${entry.userMessage}"`,
        ).not.toContain(word);
      }
    }
  });

  it("every httpStatus is a valid HTTP status code", () => {
    for (const [code, entry] of Object.entries(ERROR_DICTIONARY)) {
      expect(
        entry.httpStatus,
        `httpStatus out of range for code: ${code}`,
      ).toBeGreaterThanOrEqual(400);
      expect(
        entry.httpStatus,
        `httpStatus out of range for code: ${code}`,
      ).toBeLessThanOrEqual(599);
    }
  });

  it("uses 400 for MISSING_CONNECTION_* (user-caused)", () => {
    expect(ERROR_DICTIONARY["MISSING_CONNECTION_GMAIL"].httpStatus).toBe(400);
    expect(ERROR_DICTIONARY["MISSING_CONNECTION_OTHER"].httpStatus).toBe(400);
  });

  it("uses 404 for N8N_NOT_FOUND", () => {
    expect(ERROR_DICTIONARY["N8N_NOT_FOUND"].httpStatus).toBe(404);
  });

  it("uses 401 for OAUTH_EXPIRED", () => {
    expect(ERROR_DICTIONARY["OAUTH_EXPIRED"].httpStatus).toBe(401);
  });

  it("uses 503 for N8N_DOWN and N8N_NETWORK", () => {
    expect(ERROR_DICTIONARY["N8N_DOWN"].httpStatus).toBe(503);
    expect(ERROR_DICTIONARY["N8N_NETWORK"].httpStatus).toBe(503);
  });

  it("uses 500 for internal errors", () => {
    expect(ERROR_DICTIONARY["N8N_AUTH"].httpStatus).toBe(500);
    expect(ERROR_DICTIONARY["N8N_VALIDATION"].httpStatus).toBe(500);
    expect(ERROR_DICTIONARY["UNRESOLVED_PLACEHOLDER"].httpStatus).toBe(500);
    expect(ERROR_DICTIONARY["UNKNOWN"].httpStatus).toBe(500);
  });

  it("uses logSeverity 'warn' for user-caused errors", () => {
    expect(ERROR_DICTIONARY["MISSING_CONNECTION_GMAIL"].logSeverity).toBe("warn");
    expect(ERROR_DICTIONARY["MISSING_CONNECTION_OTHER"].logSeverity).toBe("warn");
    expect(ERROR_DICTIONARY["OAUTH_EXPIRED"].logSeverity).toBe("warn");
    expect(ERROR_DICTIONARY["N8N_NOT_FOUND"].logSeverity).toBe("warn");
  });

  it("uses logSeverity 'error' for internal/infra errors", () => {
    expect(ERROR_DICTIONARY["N8N_AUTH"].logSeverity).toBe("error");
    expect(ERROR_DICTIONARY["N8N_VALIDATION"].logSeverity).toBe("error");
    expect(ERROR_DICTIONARY["N8N_DOWN"].logSeverity).toBe("error");
    expect(ERROR_DICTIONARY["N8N_NETWORK"].logSeverity).toBe("error");
    expect(ERROR_DICTIONARY["UNRESOLVED_PLACEHOLDER"].logSeverity).toBe("error");
    expect(ERROR_DICTIONARY["UNKNOWN"].logSeverity).toBe("error");
  });

  it("every severity value is one of 'info' | 'warning' | 'error'", () => {
    const validSeverities = ["info", "warning", "error"];
    for (const [code, entry] of Object.entries(ERROR_DICTIONARY)) {
      expect(
        validSeverities,
        `Invalid severity for code: ${code}`,
      ).toContain(entry.severity);
    }
  });

  it("every logSeverity value is one of 'warn' | 'error'", () => {
    const validLogSeverities = ["warn", "error"];
    for (const [code, entry] of Object.entries(ERROR_DICTIONARY)) {
      expect(
        validLogSeverities,
        `Invalid logSeverity for code: ${code}`,
      ).toContain(entry.logSeverity);
    }
  });

  it("action labels (when present) are non-empty Dutch strings", () => {
    for (const [code, entry] of Object.entries(ERROR_DICTIONARY)) {
      if (entry.action) {
        expect(
          entry.action.label.trim().length,
          `action.label is empty for code: ${code}`,
        ).toBeGreaterThan(0);
      }
    }
  });
});
