/**
 * Dashboard — /
 *
 * Shows the signed-in user's automations. Empty state with CTA if none yet.
 * Server Component — fetches automations directly from the DB via lifecycle helper.
 *
 * Auth: guarded by the parent (app)/layout.tsx which calls auth.api.getSession()
 * and redirects to /inloggen if no session. We re-read the session here to get
 * the user ID without an additional redirect.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { listAutomationsForUser } from "@/lib/automations/lifecycle";
import { AutomationCard } from "@/components/automations/automation-card";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `${t.automations.pageTitle} — ${t.app.title}`,
};

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // Layout already handles the redirect, but this guard makes the type system happy.
  if (!session) {
    redirect("/inloggen");
  }

  const automations = await listAutomationsForUser(session.user.id);

  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold tracking-tight">
          {t.automations.pageTitle}
        </h1>
        <Button asChild>
          <Link href="/nieuw">{t.automations.addNew}</Link>
        </Button>
      </div>

      {/* Content */}
      {automations.length === 0 ? (
        /* Empty state */
        <div className="flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-border py-16 text-center">
          <div className="mb-4 text-4xl" aria-hidden="true">
            📋
          </div>
          <h2 className="text-lg font-semibold">{t.automations.empty.title}</h2>
          <p className="mt-2 max-w-sm text-sm text-muted-foreground">
            {t.automations.empty.description}
          </p>
          <Button asChild className="mt-6">
            <Link href="/nieuw">{t.automations.empty.cta}</Link>
          </Button>
        </div>
      ) : (
        /* Automation grid */
        <div className="grid gap-4 sm:grid-cols-1 md:grid-cols-2">
          {automations.map((automation) => (
            <AutomationCard key={automation.id} automation={automation} />
          ))}
        </div>
      )}

      {/* Bottom CTA — shown even when list is non-empty */}
      {automations.length > 0 && (
        <div className="pt-2">
          <Button variant="outline" asChild>
            <Link href="/nieuw">+ {t.automations.addNew}</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
