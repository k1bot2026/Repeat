/**
 * RunRow — renders a single run entry in the history list.
 *
 * Server component — all formatting is pure (no hooks needed).
 *
 * Layout:
 *   [status-icon]  [status-label]   [started_at_relative] · [duration] · [items_processed]
 *   (if failed + errorMessage set)
 *   [muted error text]
 */

import { RunStatusIcon } from "@/components/automations/run-status-icon";
import { t } from "@/lib/i18n";
import type { Run } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// formatRelativeDutch
// ---------------------------------------------------------------------------

/**
 * Format a date relative to now, using Dutch locale strings.
 *
 * Examples:
 *   < 1 min  → "zojuist"
 *   < 1 hr   → "2 minuten geleden"
 *   today    → "vandaag om 14:30"
 *   yesterday→ "gisteren om 09:15"
 *   older    → "12 mei om 09:15"   (same year)
 *              "12 mei 2025 om 09:15" (different year)
 *
 * No new dependencies — uses Intl built-ins only.
 */
export function formatRelativeDutch(date: Date, now: Date = new Date()): string {
  const diffMs = now.getTime() - date.getTime();
  const diffSec = Math.floor(diffMs / 1_000);
  const diffMin = Math.floor(diffSec / 60);
  const diffHr = Math.floor(diffMin / 60);

  // Within the last minute
  if (diffSec < 60) {
    return "zojuist";
  }

  // Within the last hour
  if (diffMin < 60) {
    const rtf = new Intl.RelativeTimeFormat("nl-NL", { numeric: "always" });
    return rtf.format(-diffMin, "minute");
  }

  // Same day
  const timeStr = date.toLocaleTimeString("nl-NL", {
    hour: "2-digit",
    minute: "2-digit",
  });

  if (
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  ) {
    if (diffHr < 24) {
      return `vandaag om ${timeStr}`;
    }
  }

  // Yesterday
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear()
  ) {
    return `gisteren om ${timeStr}`;
  }

  // Older — show date + time
  const sameYear = date.getFullYear() === now.getFullYear();
  const dateStr = date.toLocaleDateString("nl-NL", {
    day: "numeric",
    month: "long",
    ...(sameYear ? {} : { year: "numeric" }),
  });
  return `${dateStr} om ${timeStr}`;
}

// ---------------------------------------------------------------------------
// formatDuration
// ---------------------------------------------------------------------------

function formatDuration(durationMs: number): string {
  if (durationMs < 1_000) {
    return `${durationMs} ms`;
  }
  const totalSec = durationMs / 1_000;
  if (totalSec < 60) {
    return `${totalSec.toFixed(1).replace(".0", "")} sec`;
  }
  const minutes = Math.floor(totalSec / 60);
  const seconds = Math.round(totalSec % 60);
  return `${minutes} min ${seconds} sec`;
}

// ---------------------------------------------------------------------------
// formatItemsProcessed
// ---------------------------------------------------------------------------

function formatItemsProcessed(count: number): string {
  if (count === 1) {
    return t.runs.itemsProcessedSingular.replace("%s", "1");
  }
  return t.runs.itemsProcessedPlural.replace("%s", String(count));
}

// ---------------------------------------------------------------------------
// RunRow component
// ---------------------------------------------------------------------------

type RunRowProps = {
  run: Run;
};

export function RunRow({ run }: RunRowProps) {
  const statusLabel = {
    success: t.runs.statusSuccess,
    failed: t.runs.statusFailed,
    running: t.runs.statusRunning,
    cancelled: t.runs.statusCancelled,
  }[run.status] ?? run.status;

  // startedAt may arrive as a Date (SSR) or ISO string (after fetch/JSON parse).
  const startedAtDate =
    run.startedAt instanceof Date ? run.startedAt : new Date(run.startedAt);
  const relative = formatRelativeDutch(startedAtDate);

  // Build the meta info string (right side of the row)
  const metaParts: string[] = [relative];
  if (run.durationMs !== null) {
    metaParts.push(formatDuration(run.durationMs));
  }
  if (run.itemsProcessed !== null) {
    metaParts.push(formatItemsProcessed(run.itemsProcessed));
  }

  return (
    <li className="flex flex-col gap-0.5 py-2">
      <div className="flex items-center gap-2">
        <RunStatusIcon status={run.status} className="shrink-0" />
        <span className="text-sm font-medium">{statusLabel}</span>
        <span className="ml-auto text-xs text-muted-foreground">
          {metaParts.join(" · ")}
        </span>
      </div>
      {run.status === "failed" && (
        <p className="text-xs text-muted-foreground pl-6">
          {run.errorMessage ?? t.runs.failedFallback}
        </p>
      )}
    </li>
  );
}
