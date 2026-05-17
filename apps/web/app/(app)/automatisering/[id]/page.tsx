/**
 * Automation detail page — /automatisering/[id]
 *
 * Server component. Fetches the automation row server-side, renders the
 * config summary and lifecycle action buttons.
 *
 * Auth: the (app) layout already validates the session, but this page repeats
 * the check as a defensive guarantee per spec (TASK-023).
 *
 * Not-found handling: null return from getAutomation (not found or wrong user)
 * → notFound() which triggers Next.js's built-in 404 page.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth/server";
import { getAutomation } from "@/lib/automations/lifecycle";
import { syncRunsForAutomation } from "@/lib/automations/runs-sync";
import { listRunsByAutomation } from "@/lib/db/queries/runs";
import { t, tDetail } from "@/lib/i18n";
import { StatusBadge } from "@/components/automations/status-badge";
import { ConfigSummary } from "@/components/automations/config-summary";
import { RunList } from "@/components/automations/run-list";
import { AutomationActions } from "./automation-actions";
import type { AutomationStatus } from "@/components/automations/status-badge";

// ---------------------------------------------------------------------------
// Metadata
// ---------------------------------------------------------------------------

export const metadata: Metadata = {
  title: `${t.app.title}`,
};

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

type AutomationDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AutomationDetailPage({
  params,
}: AutomationDetailPageProps) {
  // Next.js 15: params are a Promise, must be awaited.
  const { id } = await params;

  // Defensive auth check — layout already does this, but page-level guarantee.
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    redirect("/inloggen");
  }

  // Load the automation row (authz-gated to session.user.id).
  const automation = await getAutomation(id, session.user.id);
  if (!automation) {
    notFound();
  }

  // Sync + load run history. syncRunsForAutomation is best-effort (never throws).
  await syncRunsForAutomation(automation);
  const initialRuns = await listRunsByAutomation(automation.id, 20);
  const initialSyncedAt = new Date().toISOString();

  // Resolve a human-readable template name from i18n.
  // template_id in DB uses underscore (email_triage) but i18n key uses underscore too.
  // We use a safe accessor with fallback.
  const templateSlug = automation.templateId; // e.g. "email-triage"
  const i18nTemplateKey = templateSlug.replace(/-/g, "_") as keyof typeof t.templates;
  const templateName =
    i18nTemplateKey in t.templates &&
    typeof t.templates[i18nTemplateKey] === "object" &&
    "name" in (t.templates[i18nTemplateKey] as Record<string, unknown>)
      ? (t.templates[i18nTemplateKey] as { name: string }).name
      : templateSlug;

  // Format creation date in Dutch locale.
  const createdOnFormatted = automation.createdAt.toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const status = automation.status as AutomationStatus;

  return (
    <div className="space-y-8 max-w-2xl">
      {/* Back link */}
      <Link
        href="/"
        className="text-sm text-muted-foreground hover:text-foreground transition-colors"
      >
        {tDetail.backToDashboard}
      </Link>

      {/* Page header */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-2xl font-bold tracking-tight">{templateName}</h1>
          <StatusBadge status={status} />
        </div>
        <p className="text-sm text-muted-foreground">
          {tDetail.createdOn}{" "}
          <time dateTime={automation.createdAt.toISOString()}>
            {createdOnFormatted}
          </time>
        </p>
      </div>

      {/* Config summary card */}
      <section className="rounded-lg border border-border bg-card p-6 space-y-4">
        <h2 className="text-base font-semibold">{tDetail.configSection}</h2>
        <ConfigSummary templateSlug={templateSlug} config={automation.config} />
      </section>

      {/* Run history */}
      <RunList
        automationId={id}
        automationStatus={automation.status}
        initialRuns={initialRuns}
        initialSyncedAt={initialSyncedAt}
      />

      {/* Lifecycle action buttons */}
      <AutomationActions automationId={id} status={status} />
    </div>
  );
}
