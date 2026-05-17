/**
 * Better Auth catch-all route handler.
 *
 * Handles all auth-related HTTP requests:
 *   POST /api/auth/sign-in/email
 *   POST /api/auth/sign-up/email
 *   POST /api/auth/sign-out
 *   GET  /api/auth/callback/google
 *   GET  /api/auth/session
 *   ... (all Better Auth endpoints)
 *
 * Uses Node.js runtime (not Edge) because postgres-js requires Node.
 * Handlers are sync-returning-Promise (not `async`) to satisfy
 * type-aware lint's require-await rule — auth.handler() already returns
 * a Promise<Response>, so wrapping in async is a no-op.
 */

import { auth } from "@/lib/auth/server";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

export function GET(request: NextRequest): Promise<Response> {
  return auth.handler(request);
}

export function POST(request: NextRequest): Promise<Response> {
  return auth.handler(request);
}
