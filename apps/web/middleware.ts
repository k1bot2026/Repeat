/**
 * Next.js middleware — authentication guard.
 *
 * Rules:
 * - Unauthenticated users hitting protected routes → redirect to /inloggen?next=<path>
 * - Authenticated users hitting /inloggen or /registreren → redirect to /
 *
 * Protected routes (all routes under the (app) route group):
 *   /                — dashboard
 *   /nieuw           — template catalog + sub-pages
 *   /automatisering  — automation detail pages
 *   /instellingen    — settings
 *
 * Session detection: reads the "better-auth.session_token" cookie set by Better Auth.
 * This is a lightweight check (no DB call) — the actual session validation happens
 * in server components and API routes via auth.api.getSession().
 *
 * NOTE: We do NOT import lib/auth/server.ts here because it loads postgres-js
 * which is incompatible with the Edge runtime that Next.js middleware runs in.
 * The cookie-based presence check is sufficient for redirect routing.
 */

import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export const config = {
  matcher: [
    /*
     * Match all request paths EXCEPT:
     *   - _next/static (static files)
     *   - _next/image (image optimization)
     *   - favicon.ico, robots.txt, sitemap.xml
     *   - /api/* (API routes validated by route handlers themselves)
     */
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|api/).*)",
  ],
};

/**
 * Prefixes for routes that require authentication.
 * These all live under the (app) route group in Next.js App Router.
 * The route group name is NOT part of the URL — these are the actual URL paths.
 */
const PROTECTED_PREFIXES = [
  "/nieuw",
  "/automatisering",
  "/instellingen",
];

/**
 * The root path "/" is also protected (it's the dashboard).
 * We handle this separately because prefix-matching "/" would match everything.
 */
const PROTECTED_EXACT = ["/"];

/** Auth pages that authenticated users should be redirected away from. */
const AUTH_PAGES = ["/inloggen", "/registreren"];

/**
 * Cookie names used by Better Auth (default prefix "better-auth").
 * Better Auth sets a session token cookie on sign-in.
 */
const SESSION_COOKIE_NAMES = [
  "better-auth.session_token",
  "__Secure-better-auth.session_token",
];

function hasSessionCookie(request: NextRequest): boolean {
  return SESSION_COOKIE_NAMES.some(
    (name) => request.cookies.get(name) !== undefined,
  );
}

function isProtectedRoute(pathname: string): boolean {
  if (PROTECTED_EXACT.includes(pathname)) return true;
  return PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function middleware(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;
  const isAuthenticated = hasSessionCookie(request);

  // Redirect authenticated users away from auth pages
  if (isAuthenticated && AUTH_PAGES.some((p) => pathname.startsWith(p))) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  // Redirect unauthenticated users away from protected routes
  if (!isAuthenticated && isProtectedRoute(pathname)) {
    const loginUrl = new URL("/inloggen", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}
