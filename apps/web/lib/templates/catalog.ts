/**
 * Static template catalog for the UI.
 *
 * This is the single source of truth for what templates are displayed in
 * the /nieuw catalog page. It is intentionally separate from the server-side
 * template registry (lib/templates/registry.ts), which handles execution.
 *
 * Rules:
 * - Only "email-triage" is "available" in the PoC pilot (roadmap week 3).
 * - All other templates are "coming-soon" — rendered as disabled cards.
 * - The `slug` must match the templateSlug used in POST /api/automations.
 *
 * Strings: imported from lib/i18n to stay consistent with Dutch-only UI policy.
 */

import { t } from "@/lib/i18n";

export type TemplateCatalogStatus = "available" | "coming-soon";

export type TemplateCatalogEntry = {
  /** Unique URL-safe identifier, matches templateSlug in the API. */
  slug: string;
  /** Display name (Dutch). */
  name: string;
  /** One-line description (Dutch). */
  description: string;
  /** Lucide icon name string — resolved in the UI component. */
  icon: string;
  /** "available" → clickable card; "coming-soon" → disabled placeholder. */
  status: TemplateCatalogStatus;
  /** Route to navigate to on click (only used when status === "available"). */
  href: string;
};

/**
 * All templates shown in the /nieuw catalog.
 * Order determines display order.
 */
export const templateCatalog: TemplateCatalogEntry[] = [
  {
    slug: "email-triage",
    name: t.templates.email_triage.name,
    description: t.templates.email_triage.description,
    icon: "Mail",
    status: "available",
    href: "/nieuw/email-triage",
  },
  {
    slug: "invoice-processing",
    name: t.templates.invoice_processing.name,
    description: t.templates.invoice_processing.description,
    icon: "FileText",
    status: "coming-soon",
    href: "/nieuw/invoice-processing",
  },
  {
    slug: "weekly-summary",
    name: t.templates.weekly_summary.name,
    description: t.templates.weekly_summary.description,
    icon: "CalendarDays",
    status: "coming-soon",
    href: "/nieuw/weekly-summary",
  },
  {
    slug: "faq-responder",
    name: t.templates.faq_responder.name,
    description: t.templates.faq_responder.description,
    icon: "MessageCircle",
    status: "coming-soon",
    href: "/nieuw/faq-responder",
  },
  {
    slug: "appointment-reminder",
    name: t.templates.appointment_reminder.name,
    description: t.templates.appointment_reminder.description,
    icon: "Bell",
    status: "coming-soon",
    href: "/nieuw/appointment-reminder",
  },
];

/**
 * Helper: get only the available (non-disabled) templates.
 */
export function getAvailableTemplates(): TemplateCatalogEntry[] {
  return templateCatalog.filter((entry) => entry.status === "available");
}
