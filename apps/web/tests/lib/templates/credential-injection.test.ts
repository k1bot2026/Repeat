/**
 * Unit tests for apps/web/lib/templates/credential-injection.ts
 *
 * Strategy:
 *   - DB queries:     mocked via vi.mock("@/lib/db/queries/connections")
 *   - Gmail OAuth:    mocked via vi.mock("@/lib/oauth/gmail")
 *   - Gmail labels:   mocked via vi.mock("@/lib/integrations/gmail/labels")
 *   - No real network, no real DB.
 *
 * Test matrix:
 *   1. Gmail happy path: all tokens substituted, zero {{...}} remaining
 *   2. Missing mailbox connection → MissingConnectionError
 *   3. Missing n8nCredentialId on connection → MissingConnectionError
 *   4. Unresolved placeholder (artificial token in workflow) → UnresolvedPlaceholderError
 *   5. Outlook mailbox → NotImplementedError
 *   6. Twilio token present in workflow but no twilioConnectionId → MissingConnectionError
 *
 * JUDGEMENT CALL (TASK-020) documented:
 *   If {{TWILIO_CREDENTIAL_ID}} is present in the workflow but no
 *   `twilioConnectionId` is in the InjectionContext, we treat it as a
 *   programmer error (misconfigured caller) and throw MissingConnectionError
 *   for provider "twilio". This is preferable to silently leaving the
 *   placeholder — a broken n8n workflow is a worse outcome than a deploy
 *   failure with a clear error.
 */

import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ---------------------------------------------------------------------------
// vi.hoisted — define mock functions before vi.mock factory closures run
// ---------------------------------------------------------------------------

const {
  mockGetActiveConnectionsByProvider,
  mockGetGmailAccessToken,
  mockListLabels,
  mockEnsureLabel,
} = vi.hoisted(() => {
  return {
    mockGetActiveConnectionsByProvider: vi.fn(),
    mockGetGmailAccessToken: vi.fn(),
    mockListLabels: vi.fn(),
    mockEnsureLabel: vi.fn(),
  };
});

// ---------------------------------------------------------------------------
// Module mocks
// ---------------------------------------------------------------------------

vi.mock("@/lib/db/queries/connections", () => ({
  getActiveConnectionsByProvider: mockGetActiveConnectionsByProvider,
}));

vi.mock("@/lib/oauth/gmail", () => ({
  getGmailAccessToken: mockGetGmailAccessToken,
}));

vi.mock("@/lib/integrations/gmail/labels", () => ({
  listLabels: mockListLabels,
  ensureLabel: mockEnsureLabel,
}));

// ---------------------------------------------------------------------------
// Imports (after mocks)
// ---------------------------------------------------------------------------

import { injectCredentialsAndLabels } from "@/lib/templates/credential-injection";
import {
  MissingConnectionError,
  NotImplementedError,
  UnresolvedPlaceholderError,
} from "@/lib/templates/errors";
import type { N8nWorkflow } from "@/lib/templates/types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const FAKE_ACCESS_TOKEN = "ya29.fake-access-token";

/** Minimal workflow that contains all Gmail + label placeholders. */
function makeGmailWorkflow(): N8nWorkflow {
  return {
    name: "E-mail triage test",
    nodes: [
      {
        type: "n8n-nodes-base.gmail",
        parameters: {
          credentialId: "{{GMAIL_CREDENTIAL_ID}}",
        },
      },
    ],
    connections: {
      Gmail: {
        label_urgent: "{{LABEL_URGENT_ID}}",
        label_important: "{{LABEL_IMPORTANT_ID}}",
        label_routine: "{{LABEL_ROUTINE_ID}}",
        label_noise: "{{LABEL_NOISE_ID}}",
        label_spam: "{{LABEL_SPAM_ID}}",
      },
    },
  } as unknown as N8nWorkflow;
}

/** Workflow that additionally contains {{TWILIO_CREDENTIAL_ID}}. */
function makeGmailWithTwilioWorkflow(): N8nWorkflow {
  const base = makeGmailWorkflow();
  return {
    ...base,
    connections: {
      ...(base.connections as Record<string, unknown>),
      Twilio: { credentialId: "{{TWILIO_CREDENTIAL_ID}}" },
    },
  } as unknown as N8nWorkflow;
}

/** Workflow with an artificial unknown token (to trigger UnresolvedPlaceholderError). */
function makeWorkflowWithUnknownToken(): N8nWorkflow {
  return {
    name: "Broken workflow",
    nodes: [
      {
        type: "n8n-nodes-base.gmail",
        parameters: {
          credentialId: "{{GMAIL_CREDENTIAL_ID}}",
          unknown: "{{UNKNOWN_TOKEN}}",
        },
      },
    ],
    connections: {
      Gmail: {
        label_urgent: "{{LABEL_URGENT_ID}}",
        label_important: "{{LABEL_IMPORTANT_ID}}",
        label_routine: "{{LABEL_ROUTINE_ID}}",
        label_noise: "{{LABEL_NOISE_ID}}",
        label_spam: "{{LABEL_SPAM_ID}}",
      },
    },
  } as unknown as N8nWorkflow;
}

const FAKE_GMAIL_CONNECTION = {
  id: "conn-gmail-001",
  userId: "user-123",
  provider: "gmail",
  accountIdentifier: "owner@example.com",
  n8nCredentialId: "n8n-cred-gmail-99",
  status: "active",
  metadata: {
    iv: "aaaa",
    authTag: "bbbb",
    accessTokenCiphertext: "cccc",
    refreshTokenCiphertext: "dddd:eeee:ffff",
    expiresAt: Math.floor(Date.now() / 1000) + 3600,
  },
  createdAt: new Date(),
  updatedAt: new Date(),
};

const FAKE_TWILIO_CONNECTION = {
  id: "conn-twilio-001",
  userId: "user-123",
  provider: "twilio",
  accountIdentifier: "+31612345678",
  n8nCredentialId: "n8n-cred-twilio-55",
  status: "active",
  metadata: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

/** Label map returned by ensureLabel per Dutch name. */
const LABEL_ID_MAP: Record<string, string> = {
  "Repeat/Urgent": "Label_urgent_01",
  "Repeat/Belangrijk": "Label_important_02",
  "Repeat/Routine": "Label_routine_03",
  "Repeat/Ruis": "Label_noise_04",
  "Repeat/Spam": "Label_spam_05",
};

// ---------------------------------------------------------------------------
// Setup / teardown
// ---------------------------------------------------------------------------

beforeEach(() => {
  // Default happy-path Gmail setup
  mockGetActiveConnectionsByProvider.mockImplementation(
    (_userId: string, provider: string) => {
      if (provider === "gmail") return Promise.resolve([FAKE_GMAIL_CONNECTION]);
      if (provider === "twilio") return Promise.resolve([FAKE_TWILIO_CONNECTION]);
      return Promise.resolve([]);
    },
  );
  mockGetGmailAccessToken.mockResolvedValue(FAKE_ACCESS_TOKEN);
  mockListLabels.mockResolvedValue([]); // default: no existing labels (all will be created)
  mockEnsureLabel.mockImplementation((_token: string, name: string) =>
    Promise.resolve({
      id: LABEL_ID_MAP[name] ?? "Label_unknown",
      name,
      type: "user",
    }),
  );
});

afterEach(() => {
  vi.clearAllMocks();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("injectCredentialsAndLabels", () => {
  // -------------------------------------------------------------------------
  // Test 1: Gmail happy path
  // -------------------------------------------------------------------------

  it("Gmail happy path: all tokens substituted, zero {{...}} remaining", async () => {
    const workflow = makeGmailWorkflow();

    const result = await injectCredentialsAndLabels(workflow, {
      userId: "user-123",
      mailbox: "gmail",
    });

    const resultJson = JSON.stringify(result);

    // No {{...}} tokens should remain
    expect(resultJson).not.toMatch(/\{\{[A-Z_]+\}\}/);

    // Credential ID substituted
    expect(resultJson).toContain("n8n-cred-gmail-99");
    expect(resultJson).not.toContain("{{GMAIL_CREDENTIAL_ID}}");

    // All 5 label IDs substituted
    expect(resultJson).toContain("Label_urgent_01");
    expect(resultJson).toContain("Label_important_02");
    expect(resultJson).toContain("Label_routine_03");
    expect(resultJson).toContain("Label_noise_04");
    expect(resultJson).toContain("Label_spam_05");

    // Returned object is a valid N8nWorkflow (name present, nodes array)
    expect(result.name).toBe("E-mail triage test");
    expect(Array.isArray(result.nodes)).toBe(true);
  });

  it("Gmail happy path: ensureLabel called for each of the 5 Dutch label names", async () => {
    const workflow = makeGmailWorkflow();

    await injectCredentialsAndLabels(workflow, {
      userId: "user-123",
      mailbox: "gmail",
    });

    const calledNames = mockEnsureLabel.mock.calls.map(
      (args: unknown[]) => args[1] as string,
    );
    expect(calledNames).toContain("Repeat/Urgent");
    expect(calledNames).toContain("Repeat/Belangrijk");
    expect(calledNames).toContain("Repeat/Routine");
    expect(calledNames).toContain("Repeat/Ruis");
    expect(calledNames).toContain("Repeat/Spam");
  });

  it("Gmail happy path: ensureLabel calls are sequential (each awaited)", async () => {
    // Verify sequential execution: each ensureLabel resolves before the next call.
    const callOrder: number[] = [];
    let counter = 0;

    mockEnsureLabel.mockImplementation((_token: string, name: string) => {
      const idx = ++counter;
      callOrder.push(idx);
      return Promise.resolve({
        id: LABEL_ID_MAP[name] ?? `Label_${idx}`,
        name,
        type: "user",
      });
    });

    const workflow = makeGmailWorkflow();
    await injectCredentialsAndLabels(workflow, {
      userId: "user-123",
      mailbox: "gmail",
    });

    // All 5 labels processed
    expect(callOrder).toHaveLength(5);
    // Sequential: [1,2,3,4,5]
    expect(callOrder).toEqual([1, 2, 3, 4, 5]);
  });

  // -------------------------------------------------------------------------
  // Test 2: Missing mailbox connection
  // -------------------------------------------------------------------------

  it("no active connection → MissingConnectionError", async () => {
    mockGetActiveConnectionsByProvider.mockResolvedValue([]); // no connections

    await expect(
      injectCredentialsAndLabels(makeGmailWorkflow(), {
        userId: "user-123",
        mailbox: "gmail",
      }),
    ).rejects.toBeInstanceOf(MissingConnectionError);
  });

  it("connection exists but n8nCredentialId is null → MissingConnectionError", async () => {
    mockGetActiveConnectionsByProvider.mockImplementation(
      (_userId: string, provider: string) => {
        if (provider === "gmail") {
          return Promise.resolve([
            { ...FAKE_GMAIL_CONNECTION, n8nCredentialId: null },
          ]);
        }
        return Promise.resolve([]);
      },
    );

    await expect(
      injectCredentialsAndLabels(makeGmailWorkflow(), {
        userId: "user-123",
        mailbox: "gmail",
      }),
    ).rejects.toBeInstanceOf(MissingConnectionError);
  });

  // -------------------------------------------------------------------------
  // Test 3: Unresolved placeholder
  // -------------------------------------------------------------------------

  it("unresolved {{UNKNOWN_TOKEN}} → UnresolvedPlaceholderError with token in message", async () => {
    const workflow = makeWorkflowWithUnknownToken();

    const err = await injectCredentialsAndLabels(workflow, {
      userId: "user-123",
      mailbox: "gmail",
    }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(UnresolvedPlaceholderError);
    const placeholderErr = err as UnresolvedPlaceholderError;
    expect(placeholderErr.tokens).toContain("{{UNKNOWN_TOKEN}}");
    expect(placeholderErr.message).toContain("{{UNKNOWN_TOKEN}}");
  });

  // -------------------------------------------------------------------------
  // Test 4: Outlook → NotImplementedError
  // -------------------------------------------------------------------------

  it("mailbox=outlook → NotImplementedError (deferred stub)", async () => {
    await expect(
      injectCredentialsAndLabels(makeGmailWorkflow(), {
        userId: "user-123",
        mailbox: "outlook",
      }),
    ).rejects.toBeInstanceOf(NotImplementedError);
  });

  it("NotImplementedError message contains 'Outlook'", async () => {
    const err = await injectCredentialsAndLabels(makeGmailWorkflow(), {
      userId: "user-123",
      mailbox: "outlook",
    }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(NotImplementedError);
    expect((err as Error).message).toMatch(/[Oo]utlook/);
  });

  // -------------------------------------------------------------------------
  // Test 5: Twilio context mismatch
  //
  // Judgement call: workflow contains {{TWILIO_CREDENTIAL_ID}} (generated for
  // a WhatsApp-notification variant) but no twilioConnectionId was supplied
  // in the InjectionContext → this is a programmer error → throw
  // MissingConnectionError for provider "twilio".
  // -------------------------------------------------------------------------

  it("Twilio token in workflow but no twilioConnectionId → MissingConnectionError(twilio)", async () => {
    const workflow = makeGmailWithTwilioWorkflow();

    const err = await injectCredentialsAndLabels(workflow, {
      userId: "user-123",
      mailbox: "gmail",
      // no twilioConnectionId
    }).catch((e: unknown) => e);

    expect(err).toBeInstanceOf(MissingConnectionError);
    const connErr = err as MissingConnectionError;
    expect(connErr.provider).toBe("twilio");
  });

  it("Twilio token present + twilioConnectionId provided: credential substituted", async () => {
    const workflow = makeGmailWithTwilioWorkflow();

    const result = await injectCredentialsAndLabels(workflow, {
      userId: "user-123",
      mailbox: "gmail",
      twilioConnectionId: "conn-twilio-001",
    });

    const resultJson = JSON.stringify(result);
    expect(resultJson).not.toMatch(/\{\{[A-Z_]+\}\}/);
    expect(resultJson).toContain("n8n-cred-twilio-55");
    expect(resultJson).not.toContain("{{TWILIO_CREDENTIAL_ID}}");
  });
});
