/**
 * Better Auth React client helpers.
 *
 * Import these in Client Components (`"use client"`) for:
 * - `signIn` / `signUp` / `signOut` actions
 * - `useSession` hook to access the current session reactively
 *
 * Server Components should use `auth.api.getSession(...)` from `lib/auth/server.ts` instead.
 */

"use client";

import { createAuthClient } from "better-auth/client";

export const authClient = createAuthClient({
  baseURL:
    typeof window !== "undefined"
      ? window.location.origin
      : (process.env["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000"),
});

// Re-export named helpers for ergonomic imports
export const {
  signIn,
  signUp,
  signOut,
  useSession,
  getSession,
} = authClient;
