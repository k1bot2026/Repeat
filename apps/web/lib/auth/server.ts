/**
 * Better Auth server instance.
 *
 * Configured with:
 * - Email/password authentication
 * - Google OAuth (openid email profile — NOT Gmail scopes; those are TASK-014)
 * - Drizzle adapter using our postgres-js pool
 * - UUID v4 IDs via `advanced.database.generateId: "uuid"`
 * - 30-day rolling sessions
 * - HttpOnly, SameSite=Lax cookies; Secure in production
 *
 * Import `auth` in Server Components and API routes.
 * Do NOT import this in client components — use `lib/auth/client.ts` instead.
 */

import { betterAuth } from "better-auth";
import { drizzleAdapter } from "@better-auth/drizzle-adapter";
import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";

// Read env vars directly (not via lib/env) so this module can be loaded
// in contexts where the full env validation hasn't run yet (e.g., test setup).
const secret =
  process.env["BETTER_AUTH_SECRET"] ??
  process.env["SESSION_SECRET"] ??
  // Fallback for development only — production will throw during env validation.
  "development-fallback-secret-change-me";

const appUrl =
  process.env["NEXT_PUBLIC_APP_URL"] ?? "http://localhost:3000";

const googleClientId = process.env["GOOGLE_CLIENT_ID"];
const googleClientSecret = process.env["GOOGLE_CLIENT_SECRET"];

// Social providers array — only include Google if both credentials are set.
// At runtime, env validation in lib/env.ts will have already confirmed they are present
// if GOOGLE_CLIENT_ID is defined. This pattern avoids runtime errors in dev when
// Google is not yet configured.
const socialProviders: Parameters<typeof betterAuth>[0]["socialProviders"] =
  googleClientId && googleClientSecret
    ? {
        google: {
          clientId: googleClientId,
          clientSecret: googleClientSecret,
          // Sign-in only: openid email profile. NOT Gmail read/write scopes (TASK-014).
          scope: ["openid", "email", "profile"],
        },
      }
    : {};

export const auth = betterAuth({
  appName: "Repeat",
  baseURL: appUrl,
  basePath: "/api/auth",
  secret,

  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
    // camelCase: false — our schema uses camelCase field names mapping to snake_case columns
    // which is the default Drizzle convention. The adapter handles the mapping.
    usePlural: false,
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    // Auto sign-in after registration
    autoSignIn: true,
    // Email verification is post-PoC (TASK-012 scope excludes it)
    requireEmailVerification: false,
  },

  socialProviders,

  session: {
    // 30-day rolling sessions
    expiresIn: 60 * 60 * 24 * 30,
    // Update session on each request (rolling) — reset timer every 24h of activity
    updateAge: 60 * 60 * 24,
  },

  advanced: {
    database: {
      // Force UUID v4 generation for all entity IDs — matches our schema's uuid convention
      generateId: "uuid",
    },
    // Secure cookies in production; HttpOnly + SameSite=Lax are Better Auth defaults
    useSecureCookies: process.env["NODE_ENV"] === "production",
  },
});

/**
 * Inferred auth type — used for typed session inference in Server Components.
 *
 * @example
 *   const session = await auth.api.getSession({ headers: req.headers });
 *   if (!session) redirect("/inloggen");
 */
export type Auth = typeof auth;
