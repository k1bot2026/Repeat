/**
 * Structured logger backed by Pino.
 *
 * Usage:
 *   import { logger, safe } from "@/lib/logger";
 *   logger.info({ userId }, "user signed in");
 *   logger.info(safe({ password: "secret", name: "Alice" }), "payload");
 *
 * Level is controlled by the LOG_LEVEL env var (default: "info").
 * Pretty-printing is enabled in development; JSON in production.
 *
 * NOTE: do not import `env` from "@/lib/env" here — that module does a full
 * parse + throw at load time and would break edge-runtime usage. Read env vars
 * directly so logger can be instantiated anywhere (including test setup).
 */

import pino from "pino";

// --- secret redaction -------------------------------------------------------

/** Keys whose values are always replaced with "[REDACTED]". Case-insensitive. */
const SENSITIVE_KEYS = new Set([
  "password",
  "token",
  "apikey",
  "api_key",
  "secret",
  "authorization",
  "cookie",
  "accesstoken",
  "refreshtoken",
  "clientsecret",
]);

/**
 * Recursively clone `value`, replacing the value of any sensitive key with
 * "[REDACTED]". Safe against circular references (returns "[CIRCULAR]" for
 * any node already in the ancestor stack).
 *
 * @param value - Any value to sanitize.
 * @param seen  - Set of object references seen in the current call stack
 *                (internal, for cycle detection).
 */
export function safe(value: unknown, seen: Set<object> = new Set()): unknown {
  // Primitives and null pass through unchanged.
  if (value === null || typeof value !== "object") {
    return value;
  }

  // Circular reference guard.
  if (seen.has(value)) {
    return "[CIRCULAR]";
  }

  // Clone the seen set for this branch so siblings are not affected.
  const branchSeen = new Set(seen);
  branchSeen.add(value);

  if (Array.isArray(value)) {
    return value.map((item) => safe(item, branchSeen));
  }

  const result: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
    if (SENSITIVE_KEYS.has(key.toLowerCase())) {
      result[key] = "[REDACTED]";
    } else {
      result[key] = safe(val, branchSeen);
    }
  }
  return result;
}

// --- logger configuration ---------------------------------------------------

const logLevel = (process.env["LOG_LEVEL"] ?? "info") as pino.Level;
const isProduction = process.env["NODE_ENV"] === "production";

/**
 * Pino logger instance.
 *
 * - Pretty transport in development (synchronous to stdout via pino-pretty).
 * - Plain JSON to stdout in production (parsed by log aggregator).
 * - Automatic redaction of common HTTP headers at the transport level.
 */
export const logger = pino({
  level: logLevel,

  // Redact common header paths that pino can handle path-based.
  // The `safe()` helper covers arbitrary nested objects.
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers['x-api-key']",
    ],
    censor: "[REDACTED]",
  },

  // Pretty-print in non-production environments.
  ...(isProduction
    ? {}
    : {
        transport: {
          target: "pino-pretty",
          options: {
            colorize: true,
            translateTime: "SYS:standard",
            ignore: "pid,hostname",
          },
        },
      }),
});
