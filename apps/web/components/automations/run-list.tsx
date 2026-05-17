"use client";

/**
 * RunList — displays the run history section for an automation detail page.
 *
 * Client component because it needs a "Ververs" button with pending state.
 *
 * Props:
 *   automationId      — UUID of the automation
 *   automationStatus  — current status of the automation (for empty-state variants)
 *   initialRuns       — SSR-provided runs array
 *   initialSyncedAt   — ISO-8601 string set at server render time
 */

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RunRow } from "@/components/automations/run-row";
import { t } from "@/lib/i18n";
import type { Run } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Format an ISO-8601 string as "HH:MM" in the user's locale. */
function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("nl-NL", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

// ---------------------------------------------------------------------------
// API response shape
// ---------------------------------------------------------------------------

type RunsApiResponse = {
  runs: Run[];
  syncedAt: string;
};

// ---------------------------------------------------------------------------
// RunList component
// ---------------------------------------------------------------------------

type RunListProps = {
  automationId: string;
  /** Used for empty-state variant selection. */
  automationStatus: string;
  initialRuns: Run[];
  initialSyncedAt: string;
};

export function RunList({
  automationId,
  automationStatus,
  initialRuns,
  initialSyncedAt,
}: RunListProps) {
  const [runs, setRuns] = useState<Run[]>(initialRuns);
  const [syncedAt, setSyncedAt] = useState<string>(initialSyncedAt);
  const [isPending, startTransition] = useTransition();

  function handleRefresh() {
    startTransition(async () => {
      try {
        const res = await fetch(`/api/automations/${automationId}/runs`);
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const data = (await res.json()) as RunsApiResponse;
        setRuns(data.runs);
        setSyncedAt(data.syncedAt);
      } catch {
        toast.error(t.runs.refreshFailed);
      }
    });
  }

  // Visible runs: show first 10.
  const visibleRuns = runs.slice(0, 10);
  const hasMore = runs.length > 10;

  return (
    <section className="rounded-lg border border-border bg-card p-6 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">{t.runs.title}</h2>
          <p className="text-xs text-muted-foreground">
            {t.runs.updatedAt} {formatTime(syncedAt)}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={handleRefresh}
          disabled={isPending}
          aria-label={t.runs.refresh}
        >
          <RefreshCw
            size={14}
            className={isPending ? "animate-spin mr-1.5" : "mr-1.5"}
          />
          {t.runs.refresh}
        </Button>
      </div>

      {/* Content */}
      {visibleRuns.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {automationStatus === "active"
            ? t.runs.emptyActive
            : t.runs.emptyInactive}
        </p>
      ) : (
        <>
          <ul className="divide-y divide-border">
            {visibleRuns.map((run) => (
              <RunRow key={run.id} run={run} />
            ))}
          </ul>
          {hasMore && (
            <p className="text-xs text-muted-foreground">
              {/* "Bekijk alle" is out of scope per spec; show count only */}
              {runs.length - 10} meer uitvoeringen niet weergegeven
            </p>
          )}
        </>
      )}
    </section>
  );
}
