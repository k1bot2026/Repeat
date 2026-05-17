/**
 * AutomationCard — displays a single automation in the dashboard list.
 *
 * Server Component (no interactivity needed here — links handle navigation).
 * Status badge colours match the design system palette.
 *
 * All user-facing strings via t.automations.*.
 */

import Link from "next/link";
import type { Automation } from "@/lib/db/schema";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

type AutomationCardProps = {
  automation: Automation;
};

/** Maps DB status values to Dutch display labels. */
function statusLabel(status: string): string {
  switch (status) {
    case "active":
      return t.automations.statusBadge.active;
    case "inactive":
      return t.automations.statusBadge.inactive;
    case "draft":
      return t.automations.statusBadge.draft;
    case "error":
      return t.automations.statusBadge.error;
    case "paused":
      return t.automations.statusBadge.paused;
    default:
      return status;
  }
}

/** Maps DB status values to Tailwind badge colour classes. */
function statusClass(status: string): string {
  switch (status) {
    case "active":
      return "bg-green-100 text-green-800";
    case "error":
      return "bg-orange-100 text-orange-800";
    case "inactive":
    case "draft":
      return "bg-gray-100 text-gray-600";
    case "paused":
      return "bg-yellow-100 text-yellow-800";
    default:
      return "bg-gray-100 text-gray-600";
  }
}

/** Maps template IDs to human-readable Dutch template names. */
function templateDisplayName(templateId: string): string {
  switch (templateId) {
    case "email-triage":
      return t.templates.email_triage.name;
    case "invoice-processing":
      return t.templates.invoice_processing.name;
    case "weekly-summary":
      return t.templates.weekly_summary.name;
    case "faq-responder":
      return t.templates.faq_responder.name;
    case "appointment-reminder":
      return t.templates.appointment_reminder.name;
    default:
      return templateId;
  }
}

/** Format a Date as a short Dutch date string. */
function formatDate(date: Date | null): string {
  if (!date) return t.automations.card.neverRun;
  return new Intl.DateTimeFormat("nl-NL", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export function AutomationCard({ automation }: AutomationCardProps) {
  return (
    <div className="rounded-lg border border-border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          {/* Template name */}
          <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground mb-1">
            {templateDisplayName(automation.templateId)}
          </p>
          {/* Automation name */}
          <h3 className="text-base font-semibold leading-tight truncate">
            {automation.name}
          </h3>
        </div>

        {/* Status badge */}
        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-medium",
            statusClass(automation.status),
          )}
        >
          {statusLabel(automation.status)}
        </span>
      </div>

      {/* Meta row */}
      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span>
          {t.automations.card.lastRun}:{" "}
          <span className="text-foreground">
            {formatDate(automation.lastRunAt)}
          </span>
        </span>
        <span>
          {t.automations.card.created}:{" "}
          <span className="text-foreground">
            {formatDate(automation.createdAt)}
          </span>
        </span>
      </div>

      {/* Detail link */}
      <div className="mt-4">
        <Link
          href={`/automatisering/${automation.id}`}
          className="text-sm font-medium text-primary hover:underline"
        >
          {t.automations.card.viewDetail} &rarr;
        </Link>
      </div>
    </div>
  );
}
