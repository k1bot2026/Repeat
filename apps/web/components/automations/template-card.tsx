/**
 * TemplateCard — displays a single template in the /nieuw catalog.
 *
 * Available templates render as a clickable link card.
 * Coming-soon templates render as a disabled card with a badge.
 *
 * Server Component (all interactivity handled via Link navigation).
 * All strings via t.templates.*.
 */

import Link from "next/link";
import type { TemplateCatalogEntry } from "@/lib/templates/catalog";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type TemplateCardProps = {
  template: TemplateCatalogEntry;
};

/**
 * Simple icon renderer — renders a named emoji or text-based icon.
 * We use emoji here to keep the bundle light (no icon library needed for catalog).
 * Accessibility: aria-hidden so screen readers skip the decoration.
 */
function TemplateIcon({ icon }: { icon: string }) {
  const iconMap: Record<string, string> = {
    Mail: "✉️",
    FileText: "📄",
    CalendarDays: "📅",
    MessageCircle: "💬",
    Bell: "🔔",
  };

  return (
    <span className="text-3xl" aria-hidden="true">
      {iconMap[icon] ?? "⚙️"}
    </span>
  );
}

export function TemplateCard({ template }: TemplateCardProps) {
  const isAvailable = template.status === "available";

  const cardContent = (
    <div
      className={cn(
        "group relative rounded-xl border p-6 transition-all",
        isAvailable
          ? "border-border bg-card shadow-sm hover:shadow-md hover:border-primary/40 cursor-pointer"
          : "border-border/50 bg-muted/30 cursor-not-allowed opacity-60",
      )}
    >
      {/* Coming-soon badge */}
      {!isAvailable && (
        <span className="absolute right-4 top-4 rounded-full bg-secondary px-2.5 py-0.5 text-xs font-medium text-secondary-foreground">
          {t.templates.comingSoon}
        </span>
      )}

      {/* Icon */}
      <div className="mb-4">
        <TemplateIcon icon={template.icon} />
      </div>

      {/* Name */}
      <h3
        className={cn(
          "text-base font-semibold",
          isAvailable && "group-hover:text-primary transition-colors",
        )}
      >
        {template.name}
      </h3>

      {/* Description */}
      <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>

      {/* CTA arrow for available templates */}
      {isAvailable && (
        <p className="mt-4 text-sm font-medium text-primary">
          {t.templates.available} &rarr;
        </p>
      )}
    </div>
  );

  if (!isAvailable) {
    return cardContent;
  }

  return (
    <Link href={template.href} className="block outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-xl">
      {cardContent}
    </Link>
  );
}
