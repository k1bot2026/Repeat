/**
 * Email-triage config form page — /nieuw/email-triage
 *
 * Server Component: fetches the user's active Gmail connection from DB,
 * then renders the <EmailTriageForm> client component with connection data.
 *
 * Auth is already validated by the parent (app)/layout.tsx.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/server";
import { getActiveConnectionsByProvider } from "@/lib/db/queries/connections";
import { EmailTriageForm } from "@/components/automations/email-triage-form";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `${t.emailTriageForm.pageTitle} — ${t.app.title}`,
};

export default async function EmailTriagePage() {
  const session = await auth.api.getSession({ headers: await headers() });

  // Guard (layout handles it, but keeps TS happy and acts as double-check)
  if (!session) {
    redirect("/inloggen");
  }

  // Fetch the user's active Gmail connections
  const gmailConnections = await getActiveConnectionsByProvider(
    session.user.id,
    "gmail",
  );

  // Use the most recently created active Gmail connection (first = most recent from DB)
  const gmailConnection = gmailConnections[0] ?? null;

  return (
    <div className="space-y-8">
      {/* Breadcrumb navigation */}
      <nav className="text-sm text-muted-foreground" aria-label="Broodkruimelpad">
        <Link href="/" className="hover:text-foreground transition-colors">
          {t.nav.automations}
        </Link>
        {" / "}
        <Link href="/nieuw" className="hover:text-foreground transition-colors">
          {t.templates.catalogTitle}
        </Link>
        {" / "}
        <span aria-current="page">{t.templates.email_triage.name}</span>
      </nav>

      {/* Page header */}
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          {t.emailTriageForm.pageTitle}
        </h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          {t.emailTriageForm.pageDescription}
        </p>
      </div>

      {/* Form */}
      <div className="max-w-2xl">
        <EmailTriageForm gmailConnection={gmailConnection} />
      </div>
    </div>
  );
}
