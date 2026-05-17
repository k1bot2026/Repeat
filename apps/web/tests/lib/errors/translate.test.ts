/**
 * Tests for lib/errors/translate.ts
 *
 * Validates all branches of translateError() and translateExecutionError().
 *
 * Coverage per spec (12+ tests):
 *   - MissingConnectionError (gmail) → MISSING_CONNECTION_GMAIL
 *   - MissingConnectionError (other provider) → MISSING_CONNECTION_OTHER
 *   - Each n8n error class → correct code
 *   - UnresolvedPlaceholderError → UNRESOLVED_PLACEHOLDER
 *   - TokenExpiredError → OAUTH_EXPIRED
 *   - Already-translated error → passthrough
 *   - Plain Error → UNKNOWN
 *   - Plain string → UNKNOWN
 *   - null / undefined → UNKNOWN (defensive)
 *   - httpStatus and severity set correctly per branch
 *   - cause stored for UNKNOWN
 *   - translateError never throws
 *   - translateExecutionError smoke tests
 */

import { describe, it, expect } from "vitest";
import { translateError, translateExecutionError } from "@/lib/errors/translate";
import type { TranslatedError } from "@/lib/errors/types";
import {
  MissingConnectionError,
  UnresolvedPlaceholderError,
} from "@/lib/templates/errors";
import { TokenExpiredError } from "@/lib/oauth/token-expired-error";
import {
  N8nAuthError,
  N8nNotFoundError,
  N8nValidationError,
  N8nServerError,
  N8nNetworkError,
} from "@/lib/n8n/errors";

// ---------------------------------------------------------------------------
// translateError
// ---------------------------------------------------------------------------

describe("translateError", () => {
  // -------------------------------------------------------------------------
  // MissingConnectionError
  // -------------------------------------------------------------------------

  it("MissingConnectionError (gmail) → MISSING_CONNECTION_GMAIL", () => {
    const err = new MissingConnectionError("user-1", "gmail");
    const result = translateError(err);
    expect(result.code).toBe("MISSING_CONNECTION_GMAIL");
    expect(result.httpStatus).toBe(400);
    expect(result.severity).toBe("warning");
    expect(result.logSeverity).toBe("warn");
    expect(result.userMessage).toBeTruthy();
    expect(result.action?.href).toBe("/api/oauth/gmail/start");
  });

  it("MissingConnectionError (twilio) → MISSING_CONNECTION_OTHER with provider interpolated", () => {
    const err = new MissingConnectionError("user-1", "twilio");
    const result = translateError(err);
    expect(result.code).toBe("MISSING_CONNECTION_OTHER");
    expect(result.httpStatus).toBe(400);
    expect(result.severity).toBe("warning");
    // Provider name should appear in the message
    expect(result.userMessage.toLowerCase()).toContain("twilio");
  });

  it("MissingConnectionError (sheets) → MISSING_CONNECTION_OTHER with provider interpolated", () => {
    const err = new MissingConnectionError("user-1", "sheets");
    const result = translateError(err);
    expect(result.code).toBe("MISSING_CONNECTION_OTHER");
    expect(result.userMessage.toLowerCase()).toContain("sheets");
  });

  // -------------------------------------------------------------------------
  // UnresolvedPlaceholderError
  // -------------------------------------------------------------------------

  it("UnresolvedPlaceholderError → UNRESOLVED_PLACEHOLDER", () => {
    const err = new UnresolvedPlaceholderError(["{{GMAIL_CREDENTIAL_ID}}"]);
    const result = translateError(err);
    expect(result.code).toBe("UNRESOLVED_PLACEHOLDER");
    expect(result.httpStatus).toBe(500);
    expect(result.logSeverity).toBe("error");
  });

  // -------------------------------------------------------------------------
  // TokenExpiredError
  // -------------------------------------------------------------------------

  it("TokenExpiredError → OAUTH_EXPIRED", () => {
    const err = new TokenExpiredError("gmail");
    const result = translateError(err);
    expect(result.code).toBe("OAUTH_EXPIRED");
    expect(result.httpStatus).toBe(401);
    expect(result.severity).toBe("warning");
    expect(result.action?.href).toBe("/api/oauth/gmail/start");
  });

  // -------------------------------------------------------------------------
  // n8n error classes
  // -------------------------------------------------------------------------

  it("N8nAuthError → N8N_AUTH with 500 and logSeverity error", () => {
    const err = new N8nAuthError("response body");
    const result = translateError(err);
    expect(result.code).toBe("N8N_AUTH");
    expect(result.httpStatus).toBe(500);
    expect(result.logSeverity).toBe("error");
  });

  it("N8nNotFoundError → N8N_NOT_FOUND with 404", () => {
    const err = new N8nNotFoundError("response body");
    const result = translateError(err);
    expect(result.code).toBe("N8N_NOT_FOUND");
    expect(result.httpStatus).toBe(404);
  });

  it("N8nValidationError → N8N_VALIDATION with 500", () => {
    const err = new N8nValidationError("bad json");
    const result = translateError(err);
    expect(result.code).toBe("N8N_VALIDATION");
    expect(result.httpStatus).toBe(500);
    expect(result.logSeverity).toBe("error");
  });

  it("N8nServerError → N8N_DOWN with 503", () => {
    const err = new N8nServerError(500, "server error");
    const result = translateError(err);
    expect(result.code).toBe("N8N_DOWN");
    expect(result.httpStatus).toBe(503);
    expect(result.logSeverity).toBe("error");
  });

  it("N8nNetworkError → N8N_NETWORK with 503", () => {
    const err = new N8nNetworkError("ECONNREFUSED", new Error("connect failed"));
    const result = translateError(err);
    expect(result.code).toBe("N8N_NETWORK");
    expect(result.httpStatus).toBe(503);
  });

  // -------------------------------------------------------------------------
  // Passthrough — already translated
  // -------------------------------------------------------------------------

  it("already-translated error is returned as-is (passthrough)", () => {
    const translated: TranslatedError = {
      code: "OAUTH_EXPIRED",
      userMessage: "Al vertaald.",
      severity: "warning",
      httpStatus: 401,
      logSeverity: "warn",
    };
    const result = translateError(translated);
    expect(result.code).toBe("OAUTH_EXPIRED");
    expect(result.userMessage).toBe("Al vertaald.");
  });

  // -------------------------------------------------------------------------
  // Catch-all / edge cases
  // -------------------------------------------------------------------------

  it("plain Error → UNKNOWN with cause stored", () => {
    const err = new Error("something unexpected");
    const result = translateError(err);
    expect(result.code).toBe("UNKNOWN");
    expect(result.httpStatus).toBe(500);
    expect(result.cause).toContain("something unexpected");
  });

  it("plain string → UNKNOWN", () => {
    const result = translateError("something went wrong");
    expect(result.code).toBe("UNKNOWN");
    expect(result.cause).toBe("something went wrong");
  });

  it("null → UNKNOWN", () => {
    const result = translateError(null);
    expect(result.code).toBe("UNKNOWN");
  });

  it("undefined → UNKNOWN", () => {
    const result = translateError(undefined);
    expect(result.code).toBe("UNKNOWN");
  });

  it("does not throw for any input type (number, object, array)", () => {
    expect(() => translateError(42)).not.toThrow();
    expect(() => translateError({ random: "object" })).not.toThrow();
    expect(() => translateError([])).not.toThrow();
  });

  // -------------------------------------------------------------------------
  // Dutch copy sanity
  // -------------------------------------------------------------------------

  it("all userMessages are non-empty Dutch sentences (no English error words)", () => {
    const errors = [
      new MissingConnectionError("u", "gmail"),
      new MissingConnectionError("u", "slack"),
      new UnresolvedPlaceholderError(["{{X}}"]),
      new TokenExpiredError("gmail"),
      new N8nAuthError(),
      new N8nNotFoundError(),
      new N8nValidationError(),
      new N8nServerError(500),
      new N8nNetworkError("timeout"),
      new Error("random"),
      null,
    ];
    const forbidden = ["error", "failed", "invalid", "missing", "not found"];
    for (const err of errors) {
      const result = translateError(err);
      expect(result.userMessage.trim().length).toBeGreaterThan(0);
      for (const word of forbidden) {
        expect(
          result.userMessage.toLowerCase(),
          `"${result.code}" userMessage contains English word "${word}"`,
        ).not.toContain(word);
      }
    }
  });
});

// ---------------------------------------------------------------------------
// translateExecutionError
// ---------------------------------------------------------------------------

describe("translateExecutionError", () => {
  it("null input → generic fallback Dutch message", () => {
    const result = translateExecutionError(null);
    expect(result.code).toBe("UNKNOWN");
    expect(result.userMessage).toBeTruthy();
    // Must be Dutch, not an English error string
    expect(result.userMessage.toLowerCase()).not.toContain("error");
  });

  it("undefined input → generic fallback", () => {
    const result = translateExecutionError(undefined);
    expect(result.code).toBe("UNKNOWN");
  });

  it("error object with 401 in message → OAUTH_EXPIRED", () => {
    const result = translateExecutionError({ message: "Request failed with status 401 Unauthorized" });
    expect(result.code).toBe("OAUTH_EXPIRED");
    expect(result.userMessage).toBeTruthy();
  });

  it("error object with 'authentication' in message → OAUTH_EXPIRED", () => {
    const result = translateExecutionError({ message: "authentication failed for Gmail credential" });
    expect(result.code).toBe("OAUTH_EXPIRED");
  });

  it("error object with 'ECONNREFUSED' → N8N_NETWORK", () => {
    const result = translateExecutionError({ message: "connect ECONNREFUSED 127.0.0.1:5678" });
    expect(result.code).toBe("N8N_NETWORK");
  });

  it("unrecognised error → UNKNOWN with Dutch fallback message", () => {
    const result = translateExecutionError({ message: "Something completely unknown happened" });
    expect(result.code).toBe("UNKNOWN");
    expect(result.userMessage.toLowerCase()).not.toContain("unknown");
    expect(result.userMessage.trim().length).toBeGreaterThan(0);
  });
});
