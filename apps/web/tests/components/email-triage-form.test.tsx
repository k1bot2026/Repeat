/**
 * @vitest-environment jsdom
 *
 * Tests for EmailTriageForm component.
 *
 * Strategy:
 * - Stubs global fetch (no real API calls)
 * - Mocks next/navigation (no real router)
 * - Tests validation, submission, error states, field array behaviour
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, waitFor, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmailTriageForm } from "@/components/automations/email-triage-form";
import type { Connection } from "@/lib/db/schema";
import { t } from "@/lib/i18n";

// ---------------------------------------------------------------------------
// Mock next/navigation
// ---------------------------------------------------------------------------

const mockPush = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mockPush, refresh: vi.fn() }),
}));

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const MOCK_GMAIL_CONNECTION: Connection = {
  id: "conn-uuid-001",
  userId: "user-uuid-001",
  provider: "gmail",
  accountIdentifier: "test@example.com",
  n8nCredentialId: "n8n-cred-001",
  status: "active",
  metadata: null,
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

// ---------------------------------------------------------------------------
// Fetch stub
// ---------------------------------------------------------------------------

/** Captured fetch calls — reset in beforeEach */
const fetchCalls: Array<{ url: string; init: RequestInit }> = [];
let fetchResponse: Response = new Response("{}", { status: 200 });

function setupFetch(response: Response) {
  fetchResponse = response;
  fetchCalls.length = 0;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

// ---------------------------------------------------------------------------
// Helper: fill in required fields for a valid form submission
// ---------------------------------------------------------------------------

async function fillValidForm(user: ReturnType<typeof userEvent.setup>) {
  const urgentInput = screen.getAllByPlaceholderText(
    t.emailTriageForm.fields.examplesUrgentPlaceholder,
  )[0];
  await user.clear(urgentInput!);
  await user.type(urgentInput!, "klacht");

  const importantInput = screen.getAllByPlaceholderText(
    t.emailTriageForm.fields.examplesImportantPlaceholder,
  )[0];
  await user.clear(importantInput!);
  await user.type(importantInput!, "nieuwe bestelling");

  const noiseInput = screen.getAllByPlaceholderText(
    t.emailTriageForm.fields.examplesNoisePlaceholder,
  )[0];
  await user.clear(noiseInput!);
  await user.type(noiseInput!, "nieuwsbrief");
}

/** Parse the body from the first captured fetch call. */
function parseFetchBody(): unknown {
  const call = fetchCalls[0];
  if (!call) return null;
  const rawBody = call.init.body;
  if (typeof rawBody === "string") {
    return JSON.parse(rawBody);
  }
  return null;
}

// ---------------------------------------------------------------------------
// Install the global fetch stub before all tests
// ---------------------------------------------------------------------------

beforeEach(() => {
  fetchCalls.length = 0;
  vi.clearAllMocks();

  // Replace global fetch with our stub — returns a resolved Promise<Response>
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    fetchCalls.push({ url, init });
    return Promise.resolve(fetchResponse);
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("EmailTriageForm — Gmail connected", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders the form when Gmail is connected", () => {
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    expect(screen.getByText("test@example.com")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    ).toBeInTheDocument();
  });

  it("submit button is enabled when Gmail is connected", () => {
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    expect(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    ).not.toBeDisabled();
  });

  it("shows validation errors for empty required fields", async () => {
    const user = userEvent.setup();
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);

    await user.click(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    );

    await waitFor(() => {
      const alerts = screen.getAllByRole("alert");
      expect(alerts.length).toBeGreaterThan(0);
    });
  });

  it("submits correct fetch call shape on valid form", async () => {
    setupFetch(jsonResponse({ automation: { id: "auto-001" } }, 201));
    const user = userEvent.setup();

    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    await fillValidForm(user);

    await user.click(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    );

    await waitFor(() => {
      expect(fetchCalls).toHaveLength(1);
      expect(fetchCalls[0]?.url).toBe("/api/automations");
      expect(fetchCalls[0]?.init.method).toBe("POST");
      const body = parseFetchBody() as { templateSlug: string };
      expect(body.templateSlug).toBe("email-triage");
    });
  });

  it("redirects to /automatisering/<id> on 201 response", async () => {
    setupFetch(jsonResponse({ automation: { id: "auto-001" } }, 201));
    const user = userEvent.setup();

    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    await fillValidForm(user);

    await user.click(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/automatisering/auto-001");
    });
  });

  it("shows server-supplied Dutch error message directly (TASK-025 — mapApiError removed)", async () => {
    // API routes now return translated Dutch messages in error.message.
    // The form no longer maps error codes to i18n strings — it uses message directly.
    const dutchMessage =
      "Eerst even je Gmail koppelen. We hebben toegang nodig om mails te lezen en labels te plaatsen.";
    setupFetch(
      jsonResponse(
        { error: { code: "MISSING_CONNECTION_GMAIL", message: dutchMessage } },
        400,
      ),
    );
    const user = userEvent.setup();

    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    await fillValidForm(user);
    await user.click(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    );

    await waitFor(() => {
      expect(screen.getByText(dutchMessage)).toBeInTheDocument();
    });
  });

  it("'Add example' button disappears after 3 examples are added", async () => {
    const user = userEvent.setup();
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);

    const addButtons = screen.getAllByRole("button", {
      name: new RegExp(`${t.emailTriageForm.fields.addExample}`, "i"),
    });
    const addUrgentButton = addButtons[0]!;

    // Add 2 more (total = 3 = max)
    await user.click(addUrgentButton);
    await user.click(addUrgentButton);

    // After reaching max, urgent add button disappears — only 2 remain
    await waitFor(() => {
      const remaining = screen.getAllByRole("button", {
        name: new RegExp(`${t.emailTriageForm.fields.addExample}`, "i"),
      });
      expect(remaining.length).toBe(2);
    });
  });

  it("'Remove example' button removes an example field", async () => {
    const user = userEvent.setup();
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);

    // Add a second urgent example
    const addButtons = screen.getAllByRole("button", {
      name: new RegExp(`${t.emailTriageForm.fields.addExample}`, "i"),
    });
    await user.click(addButtons[0]!);

    const removeButtons = screen.getAllByRole("button", {
      name: t.emailTriageForm.fields.removeExample,
    });
    expect(removeButtons.length).toBeGreaterThan(0);

    await user.click(removeButtons[0]!);

    await waitFor(() => {
      const remaining = screen.queryAllByRole("button", {
        name: t.emailTriageForm.fields.removeExample,
      });
      expect(remaining.length).toBe(0);
    });
  });

  it("notification fields are hidden before the section is opened", () => {
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    expect(
      screen.queryByLabelText(t.emailTriageForm.fields.notificationDestination),
    ).not.toBeInTheDocument();
  });

  it("notification destination field appears when section opened and toggle enabled", async () => {
    const user = userEvent.setup();
    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);

    await user.click(
      screen.getByRole("button", {
        name: new RegExp(t.emailTriageForm.sections.notification, "i"),
      }),
    );
    await user.click(
      screen.getByLabelText(t.emailTriageForm.fields.notificationEnabled),
    );

    await waitFor(() => {
      expect(
        screen.getByLabelText(t.emailTriageForm.fields.notificationDestination),
      ).toBeInTheDocument();
    });
  });

  it("submitted config includes notification when enabled", async () => {
    setupFetch(jsonResponse({ automation: { id: "auto-002" } }, 201));
    const user = userEvent.setup();

    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    await fillValidForm(user);

    await user.click(
      screen.getByRole("button", {
        name: new RegExp(t.emailTriageForm.sections.notification, "i"),
      }),
    );
    await user.click(
      screen.getByLabelText(t.emailTriageForm.fields.notificationEnabled),
    );
    await user.type(
      screen.getByLabelText(t.emailTriageForm.fields.notificationDestination),
      "notify@example.com",
    );

    await user.click(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    );

    await waitFor(() => {
      const body = parseFetchBody() as { config: { notification: unknown } };
      expect(body.config.notification).not.toBeNull();
    });
  });

  it("submitted config has null notification when not enabled", async () => {
    setupFetch(jsonResponse({ automation: { id: "auto-003" } }, 201));
    const user = userEvent.setup();

    render(<EmailTriageForm gmailConnection={MOCK_GMAIL_CONNECTION} />);
    await fillValidForm(user);

    await user.click(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    );

    await waitFor(() => {
      const body = parseFetchBody() as { config: { notification: unknown } };
      expect(body.config.notification).toBeNull();
    });
  });
});

describe("EmailTriageForm — Gmail NOT connected", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows the 'connect Gmail' callout when no connection", () => {
    render(<EmailTriageForm gmailConnection={null} />);
    expect(
      screen.getByText(t.emailTriageForm.callout.noGmailTitle),
    ).toBeInTheDocument();
    expect(
      screen.getByText(t.emailTriageForm.callout.noGmailDescription),
    ).toBeInTheDocument();
  });

  it("submit button is disabled when no Gmail connection", () => {
    render(<EmailTriageForm gmailConnection={null} />);
    expect(
      screen.getByRole("button", { name: t.emailTriageForm.submit }),
    ).toBeDisabled();
  });

  it("shows a link to the Gmail OAuth start endpoint", () => {
    render(<EmailTriageForm gmailConnection={null} />);
    const connectLink = screen.getByRole("link", {
      name: t.emailTriageForm.callout.noGmailButton,
    });
    expect(connectLink).toHaveAttribute("href", "/api/oauth/gmail/start");
  });
});
