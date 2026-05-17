/**
 * StatusBadge — displays an automation's lifecycle status as a coloured pill.
 *
 * Server component (no hooks). Uses the shadcn Badge primitive via custom
 * Tailwind classes since shadcn/ui Badge isn't yet scaffolded as a separate
 * file — we inline the minimal styling here.
 *
 * Status mapping:
 *   active   → green
 *   inactive → neutral grey (same as draft — both mean "not running")
 *   draft    → neutral grey
 *   paused   → amber / yellow
 *   error    → red
 */

import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

export type AutomationStatus = "draft" | "inactive" | "active" | "paused" | "error";

type StatusBadgeProps = {
  status: AutomationStatus;
  className?: string;
};

const STATUS_CONFIG: Record<
  AutomationStatus,
  { label: string; className: string }
> = {
  active: {
    label: t.automation.statusActive,
    className:
      "bg-green-100 text-green-800 border-green-200 dark:bg-green-900/30 dark:text-green-400 dark:border-green-800",
  },
  inactive: {
    label: t.automation.statusDraft,
    className:
      "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700",
  },
  draft: {
    label: t.automation.statusDraft,
    className:
      "bg-neutral-100 text-neutral-600 border-neutral-200 dark:bg-neutral-800 dark:text-neutral-400 dark:border-neutral-700",
  },
  paused: {
    label: t.automation.statusPaused,
    className:
      "bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-900/30 dark:text-amber-400 dark:border-amber-800",
  },
  error: {
    label: t.automation.statusError,
    className:
      "bg-red-100 text-red-800 border-red-200 dark:bg-red-900/30 dark:text-red-400 dark:border-red-800",
  },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = STATUS_CONFIG[status];

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        config.className,
        className,
      )}
    >
      {config.label}
    </span>
  );
}
