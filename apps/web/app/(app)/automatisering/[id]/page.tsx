/**
 * Automation detail page — /automatisering/[id]
 *
 * PLACEHOLDER — full detail + test-run preview is a separate task (post TASK-022).
 * This page exists only so that the POST /api/automations redirect doesn't 404.
 *
 * Displays a simple "created" confirmation with a link back to the dashboard.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `${t.automationDetail.placeholderTitle} — ${t.app.title}`,
};

type AutomationDetailPageProps = {
  params: Promise<{ id: string }>;
};

export default async function AutomationDetailPage({
  params,
}: AutomationDetailPageProps) {
  // Awaited per Next.js 15 dynamic params convention.
  const { id } = await params;

  return (
    <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
      <div className="text-5xl" aria-hidden="true">
        ✅
      </div>
      <h1 className="text-2xl font-bold tracking-tight">
        {t.automationDetail.placeholderTitle}
      </h1>
      <p className="text-sm text-muted-foreground max-w-sm">
        {t.automationDetail.placeholderDescription}
      </p>
      <p className="text-xs text-muted-foreground font-mono">
        ID: {id}
      </p>
      <Button asChild>
        <Link href="/">{t.automationDetail.backToDashboard}</Link>
      </Button>
    </div>
  );
}
