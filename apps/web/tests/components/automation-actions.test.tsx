/**
 * @vitest-environment jsdom
 *
 * Tests for AutomationActions component.
 *
 * Strategy:
 * - Stubs global fetch (no real API calls)
 * - Mocks next/navigation router
 * - Mocks sonner toast
 * - Tests button rendering, interaction, and error states
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AutomationActions } from "@/app/(app)/automatisering/[id]/automation-actions";
import { tDetail } from "@/lib/i18n";

// ---------------------------------------------------------------------------
// Mock next/navigation
// ---------------------------------------------------------------------------

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: mockRefresh }),
}));

// ---------------------------------------------------------------------------
// Mock sonner
// ---------------------------------------------------------------------------

const mockToastSuccess = vi.fn();
const mockToastError = vi.fn();

vi.mock("sonner", () => ({
  toast: {
    success: (msg: string) => mockToastSuccess(msg),
    error: (msg: string) => mockToastError(msg),
  },
  Toaster: () => null,
}));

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

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

const AUTOMATION_ID = "auto-uuid-001";

beforeEach(() => {
  mockPush.mockClear();
  mockRefresh.mockClear();
  mockToastSuccess.mockClear();
  mockToastError.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("AutomationActions", () => {
  // -------------------------------------------------------------------------
  // Rendering by status
  // -------------------------------------------------------------------------

  it("renders Activeren and Verwijderen for status: inactive", () => {
    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    expect(
      screen.getByRole("button", { name: tDetail.actions.activate }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: tDetail.actions.delete }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: tDetail.actions.deactivate }),
    ).not.toBeInTheDocument();
  });

  it("renders Activeren and Verwijderen for status: draft", () => {
    render(<AutomationActions automationId={AUTOMATION_ID} status="draft" />);

    expect(
      screen.getByRole("button", { name: tDetail.actions.activate }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: tDetail.actions.delete }),
    ).toBeInTheDocument();
  });

  it("renders Deactiveren and Verwijderen for status: active", () => {
    render(<AutomationActions automationId={AUTOMATION_ID} status="active" />);

    expect(
      screen.getByRole("button", { name: tDetail.actions.deactivate }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: tDetail.actions.delete }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: tDetail.actions.activate }),
    ).not.toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Activate flow
  // -------------------------------------------------------------------------

  it("click activate → POST to correct URL → success toast + router.refresh", async () => {
    stubFetch({ status: 200, body: { automation: {} } });
    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: tDetail.actions.activate }));

    await waitFor(() => {
      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        `/api/automations/${AUTOMATION_ID}/activate`,
        { method: "POST" },
      );
      expect(mockToastSuccess).toHaveBeenCalledWith(tDetail.actions.activated);
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("500 response on activate → error toast, no router.refresh", async () => {
    stubFetch({ status: 500 });
    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: tDetail.actions.activate }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(tDetail.errors.activateFailed);
      expect(mockRefresh).not.toHaveBeenCalled();
    });
  });

  // -------------------------------------------------------------------------
  // Deactivate flow
  // -------------------------------------------------------------------------

  it("click deactivate → POST to correct URL → success toast + router.refresh", async () => {
    stubFetch({ status: 200, body: { automation: {} } });
    render(<AutomationActions automationId={AUTOMATION_ID} status="active" />);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: tDetail.actions.deactivate }));

    await waitFor(() => {
      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        `/api/automations/${AUTOMATION_ID}/deactivate`,
        { method: "POST" },
      );
      expect(mockToastSuccess).toHaveBeenCalledWith(tDetail.actions.deactivated);
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
  });

  // -------------------------------------------------------------------------
  // Delete flow
  // -------------------------------------------------------------------------

  it("click Verwijderen → confirm dialog opens; cancel closes dialog without deleting", async () => {
    // Stub fetch so vi.mocked() works — but it should never be called.
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: tDetail.actions.delete }));

    // Dialog should be open — check for dialog title
    expect(screen.getByText(tDetail.deleteDialog.title)).toBeInTheDocument();

    // Click cancel
    await user.click(screen.getByRole("button", { name: tDetail.deleteDialog.cancel }));

    // fetch should NOT have been called
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("confirm delete → DELETE to correct URL → router.push('/') + success toast", async () => {
    stubFetch({ status: 204 });
    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    const user = userEvent.setup();
    // Open dialog
    await user.click(screen.getByRole("button", { name: tDetail.actions.delete }));

    // Confirm
    await user.click(screen.getByRole("button", { name: tDetail.deleteDialog.confirm }));

    await waitFor(() => {
      expect(vi.mocked(fetch)).toHaveBeenCalledWith(
        `/api/automations/${AUTOMATION_ID}`,
        { method: "DELETE" },
      );
      expect(mockToastSuccess).toHaveBeenCalledWith(tDetail.actions.deleted);
      expect(mockPush).toHaveBeenCalledWith("/");
    });
  });

  it("confirm dialog body contains the 'kan niet ongedaan' warning", async () => {
    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: tDetail.actions.delete }));

    expect(screen.getByText(tDetail.deleteDialog.body)).toBeInTheDocument();
  });

  // -------------------------------------------------------------------------
  // Pending / disabled state
  // -------------------------------------------------------------------------

  it("all buttons are disabled while any action is in flight", async () => {
    // Use a never-resolving fetch to freeze the pending state
    vi.stubGlobal(
      "fetch",
      vi.fn().mockReturnValueOnce(new Promise(() => { /* never resolves */ })),
    );

    render(<AutomationActions automationId={AUTOMATION_ID} status="inactive" />);

    const user = userEvent.setup();
    const activateBtn = screen.getByRole("button", { name: tDetail.actions.activate });
    const deleteBtn = screen.getByRole("button", { name: tDetail.actions.delete });

    // Start the activate action (won't resolve)
    void user.click(activateBtn);

    // Both buttons should be disabled while activate is pending
    await waitFor(() => {
      expect(activateBtn).toBeDisabled();
      expect(deleteBtn).toBeDisabled();
    });
  });
});
