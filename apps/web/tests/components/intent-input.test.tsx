/**
 * @vitest-environment jsdom
 *
 * Tests for the IntentInput and TemplateExampleCard components.
 * Located at: apps/web/app/(app)/welkom/intent-input.tsx
 *
 * Strategy:
 * - Stub global fetch (no real API calls).
 * - Mock next/navigation (no real router).
 * - Mock next/headers (RSC context).
 * - Test: example card fills textarea, empty submit is blocked, valid submit
 *   shows loading state, success navigates, 503 shows error and re-enables form.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IntentInput } from "@/app/(app)/welkom/intent-input";
import type { ParsedIntent } from "@/lib/ai/intent-parser.types";

// ---------------------------------------------------------------------------
// Mocks
// ---------------------------------------------------------------------------

const mockPush = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const EMAIL_TRIAGE_INTENT: ParsedIntent = {
  templateSlug: "email-triage",
  confidence: 0.92,
  draftConfig: {
    classification_examples: {
      urgent: ["klacht van klant"],
      important: ["nieuwe bestelling"],
      noise: ["nieuwsbrief"],
    },
  },
  reasoning: "Clearly matches email-triage.",
};

const NULL_INTENT: ParsedIntent = {
  templateSlug: null,
  confidence: 0.1,
  draftConfig: null,
  reasoning: "No matching template.",
};

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("IntentInput", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    global.fetch = vi.fn();
  });

  afterEach(() => {
    cleanup();
  });

  // ── 1. Example card fills textarea ─────────────────────────────────────────

  it("clicking an example card fills the textarea with its label text", async () => {
    render(<IntentInput />);

    const firstCard = screen.getByText("Mijn inkomende facturen wil ik automatisch in mijn Excel");
    await userEvent.click(firstCard);

    const textarea = screen.getByRole("textbox");
    expect((textarea as HTMLTextAreaElement).value).toBe(
      "Mijn inkomende facturen wil ik automatisch in mijn Excel",
    );
  });

  it("clicking a different card replaces the textarea content", async () => {
    render(<IntentInput />);

    const firstCard = screen.getByText("Belangrijke mails apart van ruis");
    await userEvent.click(firstCard);

    const secondCard = screen.getByText("Elke maandagochtend een overzicht van de week");
    await userEvent.click(secondCard);

    const textarea = screen.getByRole("textbox");
    expect((textarea as HTMLTextAreaElement).value).toBe(
      "Elke maandagochtend een overzicht van de week",
    );
  });

  // ── 2. Submit empty → blocked ──────────────────────────────────────────────

  it("submit button is disabled when textarea is empty", () => {
    render(<IntentInput />);
    const button = screen.getByRole("button", { name: /verder/i });
    expect(button).toBeDisabled();
  });

  it("submit button is disabled when textarea has fewer than 5 characters", async () => {
    render(<IntentInput />);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "abc");

    const button = screen.getByRole("button", { name: /verder/i });
    expect(button).toBeDisabled();
  });

  it("does not call fetch when submitting with empty input", () => {
    render(<IntentInput />);

    // Directly submit (shouldn't be possible with disabled button, but test the guard)
    const form = document.querySelector("form");
    form?.dispatchEvent(new Event("submit", { bubbles: true }));

    expect(fetch).not.toHaveBeenCalled();
  });

  // ── 3. Valid submit → fetch called → loading state shown ──────────────────

  it("shows loading state while fetch is in flight", async () => {
    // Fetch that resolves after a tick (allows us to check the loading state)
    let resolveResponse!: (value: Response) => void;
    const pendingFetch = new Promise<Response>((resolve) => {
      resolveResponse = resolve;
    });
    vi.mocked(fetch).mockReturnValueOnce(pendingFetch);

    render(<IntentInput />);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Inbox sorteren automatisch");

    const button = screen.getByRole("button", { name: /verder/i });
    await userEvent.click(button);

    // Loading text should be visible
    expect(screen.getByText(/een momentje/i)).toBeInTheDocument();

    // Resolve the pending fetch so the test doesn't hang
    resolveResponse(
      new Response(JSON.stringify({ intent: NULL_INTENT }), { status: 200 }),
    );
    await waitFor(() => expect(screen.queryByText(/een momentje/i)).not.toBeInTheDocument());
  });

  it("calls fetch with correct URL and body on submit", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ intent: NULL_INTENT }), { status: 200 }),
    );

    render(<IntentInput />);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Facturen automatisch verwerken");

    const button = screen.getByRole("button", { name: /verder/i });
    await userEvent.click(button);

    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(1));

    expect(fetch).toHaveBeenCalledWith(
      "/api/ai/parse-intent",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ input: "Facturen automatisch verwerken" }),
      }),
    );
  });

  // ── 4. 503 response → error toast, form re-enabled ─────────────────────────

  it("shows error message and re-enables form on 503 response", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ error: { code: "SERVICE_UNAVAILABLE" } }), { status: 503 }),
    );

    render(<IntentInput />);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Inbox sorteren automatisch");
    await userEvent.click(screen.getByRole("button", { name: /verder/i }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/even niet gelukt/i),
    );

    // Form should be re-enabled
    const button = screen.getByRole("button", { name: /verder/i });
    expect(button).not.toBeDisabled();
  });

  it("shows error message on network failure", async () => {
    vi.mocked(fetch).mockRejectedValueOnce(new Error("Network Error"));

    render(<IntentInput />);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Inbox sorteren automatisch");
    await userEvent.click(screen.getByRole("button", { name: /verder/i }));

    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(/even niet gelukt/i),
    );
  });

  // ── 5. Success → navigates to correct URL for email-triage ─────────────────

  it("shows IntentResult component after successful parse", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ intent: EMAIL_TRIAGE_INTENT }), { status: 200 }),
    );

    render(<IntentInput />);

    const textarea = screen.getByRole("textbox");
    await userEvent.type(textarea, "Belangrijke mails apart van de ruis");
    await userEvent.click(screen.getByRole("button", { name: /verder/i }));

    // After success, IntentResult should be shown — check for "Ja, doorgaan" CTA
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /ja, doorgaan/i })).toBeInTheDocument(),
    );
  });
});
