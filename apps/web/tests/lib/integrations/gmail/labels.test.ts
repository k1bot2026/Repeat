/**
 * Unit tests for apps/web/lib/integrations/gmail/labels.ts
 *
 * All network calls are intercepted via `vi.stubGlobal("fetch", ...)`.
 * No real HTTP traffic is made.
 *
 * Test matrix:
 *   listLabels:
 *     1. happy path — returns mapped label array
 *     2. 401 → GmailLabelError{ code: "unauthorized" }
 *     3. 429 → GmailLabelError{ code: "quota_exceeded" }
 *     4. network throw → GmailLabelError{ code: "network_error" }
 *   createLabel:
 *     5. happy path — returns created label
 *     6. 409 → GmailLabelError (callers handle race via ensureLabel)
 *   ensureLabel:
 *     7. label already exists → no POST, returns existing
 *     8. label missing → POST then returns created label
 *     9. 409 conflict race → re-list + return now-existing label
 */

import { describe, it, expect, vi, afterEach } from "vitest";
import {
  listLabels,
  createLabel,
  ensureLabel,
  GmailLabelError,
} from "@/lib/integrations/gmail/labels";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const FAKE_TOKEN = "fake-access-token";

function mockFetch(
  status: number,
  body: unknown,
  throws?: Error,
): ReturnType<typeof vi.fn> {
  return vi.fn().mockImplementation(() => {
    if (throws) return Promise.reject(throws);
    return Promise.resolve({
      ok: status >= 200 && status < 300,
      status,
      json: () => Promise.resolve(body),
    });
  });
}

// ---------------------------------------------------------------------------
// listLabels
// ---------------------------------------------------------------------------

describe("listLabels", () => {
  afterEach(() => vi.restoreAllMocks());

  it("happy path: returns mapped label array", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch(200, {
        labels: [
          { id: "Label_1", name: "Repeat/Urgent", type: "user" },
          { id: "INBOX", name: "INBOX", type: "system" },
        ],
      }),
    );

    const labels = await listLabels(FAKE_TOKEN);

    expect(labels).toHaveLength(2);
    expect(labels[0]).toEqual({ id: "Label_1", name: "Repeat/Urgent", type: "user" });
    expect(labels[1]).toEqual({ id: "INBOX", name: "INBOX", type: "system" });
  });

  it("401 response → GmailLabelError{ code: 'unauthorized' }", async () => {
    vi.stubGlobal("fetch", mockFetch(401, { error: "Unauthorized" }));

    await expect(listLabels(FAKE_TOKEN)).rejects.toMatchObject({
      code: "unauthorized",
    });
    await expect(listLabels(FAKE_TOKEN)).rejects.toBeInstanceOf(GmailLabelError);
  });

  it("429 response → GmailLabelError{ code: 'quota_exceeded' }", async () => {
    vi.stubGlobal("fetch", mockFetch(429, { error: "Rate limit" }));

    await expect(listLabels(FAKE_TOKEN)).rejects.toMatchObject({
      code: "quota_exceeded",
    });
  });

  it("network throw → GmailLabelError{ code: 'network_error' }", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch(0, null, new TypeError("Failed to fetch")),
    );

    await expect(listLabels(FAKE_TOKEN)).rejects.toMatchObject({
      code: "network_error",
    });
  });

  it("empty labels array in response → returns []", async () => {
    vi.stubGlobal("fetch", mockFetch(200, { labels: [] }));

    const labels = await listLabels(FAKE_TOKEN);
    expect(labels).toEqual([]);
  });

  it("missing labels key in response → returns []", async () => {
    vi.stubGlobal("fetch", mockFetch(200, {}));

    const labels = await listLabels(FAKE_TOKEN);
    expect(labels).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// createLabel
// ---------------------------------------------------------------------------

describe("createLabel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("happy path: returns created label", async () => {
    vi.stubGlobal(
      "fetch",
      mockFetch(200, {
        id: "Label_new_1",
        name: "Repeat/Urgent",
        type: "user",
      }),
    );

    const label = await createLabel(FAKE_TOKEN, "Repeat/Urgent");

    expect(label).toEqual({ id: "Label_new_1", name: "Repeat/Urgent", type: "user" });
  });

  it("409 response → throws GmailLabelError with HTTP 409 in message", async () => {
    vi.stubGlobal("fetch", mockFetch(409, { error: "Label already exists" }));

    await expect(
      createLabel(FAKE_TOKEN, "Repeat/Urgent"),
    ).rejects.toMatchObject({
      name: "GmailLabelError",
      message: expect.stringContaining("HTTP 409"),
    });
  });
});

// ---------------------------------------------------------------------------
// ensureLabel
// ---------------------------------------------------------------------------

describe("ensureLabel", () => {
  afterEach(() => vi.restoreAllMocks());

  it("label already exists: no POST made, returns existing label", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: () =>
        Promise.resolve({
          labels: [{ id: "Label_existing", name: "Repeat/Urgent", type: "user" }],
        }),
    });
    vi.stubGlobal("fetch", fetchMock);

    const label = await ensureLabel(FAKE_TOKEN, "Repeat/Urgent");

    expect(label).toEqual({
      id: "Label_existing",
      name: "Repeat/Urgent",
      type: "user",
    });
    // Only 1 call — the list. No POST.
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, opts] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toContain("/labels");
    expect(opts?.method).toBeUndefined(); // GET (no method override)
  });

  it("label missing: POST is made and created label returned", async () => {
    const fetchMock = vi
      .fn()
      // First call: listLabels → empty
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ labels: [] }),
      })
      // Second call: createLabel → success
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            id: "Label_created",
            name: "Repeat/Urgent",
            type: "user",
          }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const label = await ensureLabel(FAKE_TOKEN, "Repeat/Urgent");

    expect(label).toEqual({
      id: "Label_created",
      name: "Repeat/Urgent",
      type: "user",
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, opts] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(opts?.method).toBe("POST");
  });

  it("409 race condition: re-list after conflict and return now-existing label", async () => {
    const fetchMock = vi
      .fn()
      // First call: listLabels → label not there yet
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () => Promise.resolve({ labels: [] }),
      })
      // Second call: createLabel → 409 (another process beat us)
      .mockResolvedValueOnce({
        ok: false,
        status: 409,
        json: () => Promise.resolve({ error: "Label already exists" }),
      })
      // Third call: listLabels again (re-list after 409) → label now present
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: () =>
          Promise.resolve({
            labels: [
              { id: "Label_race", name: "Repeat/Urgent", type: "user" },
            ],
          }),
      });
    vi.stubGlobal("fetch", fetchMock);

    const label = await ensureLabel(FAKE_TOKEN, "Repeat/Urgent");

    expect(label).toEqual({
      id: "Label_race",
      name: "Repeat/Urgent",
      type: "user",
    });
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
