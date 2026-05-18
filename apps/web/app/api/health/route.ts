import { NextResponse } from "next/server";

/**
 * Health check endpoint — used by Docker HEALTHCHECK and Uptime Kuma.
 *
 * Intentionally does NOT hit the database or any external service.
 * This is a liveness probe only: if the Node process is up and serving
 * requests, it returns 200. Readiness (DB connectivity) is checked
 * separately via the deploy script.
 *
 * Returns:
 *   200 { ok: true, version: string, commit: string }
 *
 * No auth required — this endpoint is public by design.
 */
export function GET(): NextResponse {
  return NextResponse.json(
    {
      ok: true,
      version: process.env["APP_VERSION"] ?? "dev",
      commit: process.env["APP_COMMIT"] ?? "unknown",
    },
    { status: 200 },
  );
}
