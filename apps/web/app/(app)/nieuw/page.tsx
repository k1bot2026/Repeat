/**
 * Template catalog page — /nieuw
 *
 * Displays the available automation templates. Users pick one to configure.
 * Only "email-triage" is enabled in the PoC; others are "coming-soon".
 *
 * Server Component — reads the static catalog, no session needed beyond what
 * the parent layout already checked.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { templateCatalog } from "@/lib/templates/catalog";
import { TemplateCard } from "@/components/automations/template-card";
import { t } from "@/lib/i18n";

export const metadata: Metadata = {
  title: `${t.templates.catalogTitle} — ${t.app.title}`,
};

export default function NieuwPage() {
  return (
    <div className="space-y-8">
      {/* Page header */}
      <div className="space-y-2">
        <nav className="text-sm text-muted-foreground">
          <Link href="/" className="hover:text-foreground transition-colors">
            {t.nav.automations}
          </Link>
          {" / "}
          <span>{t.templates.catalogTitle}</span>
        </nav>
        <h1 className="text-2xl font-bold tracking-tight">
          {t.templates.catalogTitle}
        </h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          {t.templates.catalogDescription}
        </p>
      </div>

      {/* Template grid */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {templateCatalog.map((template) => (
          <TemplateCard key={template.slug} template={template} />
        ))}
      </div>
    </div>
  );
}
