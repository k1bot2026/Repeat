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
 */

import { auth } from "@/lib/auth/server";
import type { NextRequest } from "next/server";

export const runtime = "nodejs";

export async function GET(request: NextRequest): Promise<Response> {
  return auth.handler(request);
}

export async function POST(request: NextRequest): Promise<Response> {
  return auth.handler(request);
}
