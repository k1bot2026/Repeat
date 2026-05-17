/**
 * Protected app layout — wraps all authenticated routes under (app)/.
 *
 * Responsibilities:
 * 1. Validate the session via auth.api.getSession(). If absent, redirect to /inloggen.
 * 2. Render the top navigation shell (wordmark + nav links + user email + sign-out).
 *
 * This is a Server Component — do NOT add "use client".
 *
 * The middleware (middleware.ts) performs a lightweight cookie-presence check for
 * fast redirects. This layout performs the real session validation with a DB lookup.
 */

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import Link from "next/link";
import { auth } from "@/lib/auth/server";
import { t } from "@/lib/i18n";
import { SignOutButton } from "@/components/shared/sign-out-button";

export const metadata: Metadata = {
  title: t.app.title,
};

type AppLayoutProps = {
  children: React.ReactNode;
};

// Next.js requires default export for layout files
export default async function AppLayout({ children }: AppLayoutProps) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    // The middleware cookie-check handles most redirect cases, but this layout
    // is the authoritative authz gate. Middleware may miss expired sessions.
    redirect("/inloggen");
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      {/* Top navigation */}
      <header className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
          {/* Wordmark */}
          <Link
            href="/"
            className="text-lg font-semibold tracking-tight hover:opacity-80 transition-opacity"
          >
            {t.app.title}
          </Link>

          {/* Nav links */}
          <nav className="hidden sm:flex items-center gap-6 text-sm">
            <Link
              href="/"
              className="text-foreground/70 hover:text-foreground transition-colors"
            >
              {t.nav.automations}
            </Link>
            <Link
              href="/instellingen"
              className="text-foreground/70 hover:text-foreground transition-colors"
            >
              {t.nav.settings}
            </Link>
          </nav>

          {/* User area */}
          <div className="flex items-center gap-3">
            <span className="hidden sm:block text-sm text-muted-foreground truncate max-w-48">
              {session.user.email}
            </span>
            <SignOutButton />
          </div>
        </div>
      </header>

      {/* Page content */}
      <main className="flex-1">
        <div className="mx-auto max-w-5xl px-4 py-8">{children}</div>
      </main>
    </div>
  );
}
