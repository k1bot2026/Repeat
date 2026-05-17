/**
 * @vitest-environment jsdom
 *
 * Tests for RunList component.
 *
 * Strategy:
 *   - Stubs global fetch (no real API calls)
 *   - Mocks sonner toast
 *   - Tests rendering, empty states, Ververs button, and error handling
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RunList } from "@/components/automations/run-list";
import { t } from "@/lib/i18n";
import type { Run } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Mock sonner
// ---------------------------------------------------------------------------

const mockToastError = vi.fn();

vi.mock("sonner", () => ({
  toast: {
    error: (msg: string) => mockToastError(msg),
    success: vi.fn(),
  },
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const AUTOMATION_ID = "auto-uuid-001";
const INITIAL_SYNCED_AT = "2026-05-17T08:00:00.000Z";

function makeRun(overrides: Partial<Run> = {}): Run {
  return {
    id: "run-uuid-001",
    automationId: AUTOMATION_ID,
    n8nExecutionId: "exec-001",
    status: "success",
    startedAt: new Date("2026-05-17T07:55:00Z"),
    finishedAt: new Date("2026-05-17T07:55:03Z"),
    durationMs: 3000,
    errorMessage: null,
    errorDetails: null,
    itemsProcessed: 5,
    createdAt: new Date("2026-05-17T07:55:03Z"),
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Fetch stub helpers
// ---------------------------------------------------------------------------

type FetchStubOptions = {
  status: number;
  body?: unknown;
};

function stubFetch(options: FetchStubOptions) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValueOnce({
      ok: options.status >= 200 && options.status < 300,
      status: options.status,
      json: () => Promise.resolve(options.body ?? {}),
    }),
  );
}

function stubFetchFailure() {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockRejectedValueOnce(new Error("Network error")),
  );
}

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("RunList", () => {
  it("renders empty state for inactive automation with no runs", () => {
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="inactive"
        initialRuns={[]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    expect(screen.getByText(t.runs.emptyInactive)).toBeInTheDocument();
    expect(screen.queryByText(t.runs.emptyActive)).not.toBeInTheDocument();
  });

  it("renders empty state for active automation with no runs", () => {
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    expect(screen.getByText(t.runs.emptyActive)).toBeInTheDocument();
  });

  it("renders a list of runs when provided", () => {
    const runs = [makeRun(), makeRun({ id: "run-uuid-002", n8nExecutionId: "exec-002" })];
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={runs}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    // Both runs show the success status label
    const labels = screen.getAllByText(t.runs.statusSuccess);
    expect(labels).toHaveLength(2);
  });

  it("renders Dutch singular items-processed text for 1 item", () => {
    const run = makeRun({ itemsProcessed: 1 });
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[run]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    expect(screen.getByText(/1 e-mail verwerkt/)).toBeInTheDocument();
  });

  it("renders Dutch plural items-processed text for multiple items", () => {
    const run = makeRun({ itemsProcessed: 5 });
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[run]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    expect(screen.getByText(/5 e-mails verwerkt/)).toBeInTheDocument();
  });

  it("Ververs button click triggers fetch and updates state", async () => {
    const user = userEvent.setup();
    const updatedRun = makeRun({ id: "run-uuid-new", status: "success" });
    const newSyncedAt = "2026-05-17T09:00:00.000Z";

    stubFetch({
      status: 200,
      body: { runs: [updatedRun], syncedAt: newSyncedAt },
    });

    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );

    const refreshButton = screen.getByRole("button", { name: t.runs.refresh });
    await user.click(refreshButton);

    await waitFor(() => {
      const fetchMock = globalThis.fetch as ReturnType<typeof vi.fn>;
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/automations/${AUTOMATION_ID}/runs`,
      );
    });

    await waitFor(() => {
      expect(screen.getByText(t.runs.statusSuccess)).toBeInTheDocument();
    });
  });

  it("shows error toast when Ververs fetch fails, list unchanged", async () => {
    const user = userEvent.setup();

    stubFetchFailure();

    const existingRun = makeRun();
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[existingRun]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );

    const refreshButton = screen.getByRole("button", { name: t.runs.refresh });
    await user.click(refreshButton);

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(t.runs.refreshFailed);
    });

    // List should still show the original run
    expect(screen.getByText(t.runs.statusSuccess)).toBeInTheDocument();
  });

  it("renders section title 'Geschiedenis'", () => {
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    expect(screen.getByText(t.runs.title)).toBeInTheDocument();
  });

  it("renders failed run with fallback message when errorMessage is null", () => {
    const failedRun = makeRun({ status: "failed", errorMessage: null });
    render(
      <RunList
        automationId={AUTOMATION_ID}
        automationStatus="active"
        initialRuns={[failedRun]}
        initialSyncedAt={INITIAL_SYNCED_AT}
      />,
    );
    expect(screen.getByText(t.runs.failedFallback)).toBeInTheDocument();
  });
});
