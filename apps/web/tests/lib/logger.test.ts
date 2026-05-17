import { describe, it, expect } from "vitest";
import { safe } from "@/lib/logger";

// ---------------------------------------------------------------------------
// safe() — top-level key redaction
// ---------------------------------------------------------------------------

describe("safe() — top-level sensitive keys", () => {
  const SENSITIVE = [
    "password",
    "token",
    "apiKey",
    "api_key",
    "secret",
    "authorization",
    "cookie",
    "accessToken",
    "refreshToken",
    "clientSecret",
  ] as const;

  for (const key of SENSITIVE) {
    it(`redacts "${key}"`, () => {
      const result = safe({ [key]: "super-secret-value" }) as Record<string, unknown>;
      expect(result[key]).toBe("[REDACTED]");
    });
  }

  it("redacts keys case-insensitively (PASSWORD, Token, APIKEY)", () => {
    const result = safe({
      PASSWORD: "abc",
      Token: "xyz",
      APIKEY: "key",
    }) as Record<string, unknown>;
    expect(result["PASSWORD"]).toBe("[REDACTED]");
    expect(result["Token"]).toBe("[REDACTED]");
    expect(result["APIKEY"]).toBe("[REDACTED]");
  });
});

// ---------------------------------------------------------------------------
// safe() — nested redaction
// ---------------------------------------------------------------------------

describe("safe() — nested objects and arrays", () => {
  it("redacts sensitive keys nested inside an object", () => {
    const input = {
      user: {
        name: "Alice",
        password: "hunter2",
        token: "tok_abc123",
      },
    };
    const result = safe(input) as {
      user: { name: string; password: string; token: string };
    };
    expect(result.user.name).toBe("Alice");
    expect(result.user.password).toBe("[REDACTED]");
    expect(result.user.token).toBe("[REDACTED]");
  });

  it("redacts sensitive keys inside objects within an array", () => {
    const input = [
      { id: 1, secret: "s1" },
      { id: 2, secret: "s2", name: "Bob" },
    ];
    const result = safe(input) as Array<{ id: number; secret: string; name?: string }>;
    expect(result[0]?.secret).toBe("[REDACTED]");
    expect(result[1]?.secret).toBe("[REDACTED]");
    expect(result[1]?.name).toBe("Bob");
  });

  it("redacts deeply nested sensitive keys", () => {
    const input = {
      level1: {
        level2: {
          level3: {
            apiKey: "deep-secret",
            value: 42,
          },
        },
      },
    };
    const result = safe(input) as {
      level1: { level2: { level3: { apiKey: string; value: number } } };
    };
    expect(result.level1.level2.level3.apiKey).toBe("[REDACTED]");
    expect(result.level1.level2.level3.value).toBe(42);
  });
});

// ---------------------------------------------------------------------------
// safe() — unrelated keys are preserved
// ---------------------------------------------------------------------------

describe("safe() — unrelated keys are left intact", () => {
  it("leaves unrelated keys unchanged", () => {
    const input = {
      userId: "user_123",
      email: "alice@example.com",
      count: 7,
      active: true,
      tags: ["a", "b"],
    };
    const result = safe(input) as typeof input;
    expect(result.userId).toBe("user_123");
    expect(result.email).toBe("alice@example.com");
    expect(result.count).toBe(7);
    expect(result.active).toBe(true);
    expect(result.tags).toEqual(["a", "b"]);
  });

  it("returns a new object (does not mutate the original)", () => {
    const input = { password: "original" };
    safe(input);
    expect(input.password).toBe("original");
  });
});

// ---------------------------------------------------------------------------
// safe() — edge cases: null, undefined, primitives
// ---------------------------------------------------------------------------

describe("safe() — edge cases", () => {
  it("returns null unchanged", () => {
    expect(safe(null)).toBeNull();
  });

  it("returns undefined unchanged", () => {
    expect(safe(undefined)).toBeUndefined();
  });

  it("returns a number unchanged", () => {
    expect(safe(42)).toBe(42);
  });

  it("returns a string unchanged", () => {
    expect(safe("hello")).toBe("hello");
  });

  it("returns a boolean unchanged", () => {
    expect(safe(true)).toBe(true);
    expect(safe(false)).toBe(false);
  });

  it("returns an empty object unchanged", () => {
    expect(safe({})).toEqual({});
  });

  it("returns an empty array unchanged", () => {
    expect(safe([])).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// safe() — circular reference handling
// ---------------------------------------------------------------------------

describe("safe() — circular references", () => {
  it("returns [CIRCULAR] for a directly circular object", () => {
    const obj: Record<string, unknown> = { name: "cycle" };
    obj["self"] = obj; // circular
    const result = safe(obj) as Record<string, unknown>;
    expect(result["name"]).toBe("cycle");
    expect(result["self"]).toBe("[CIRCULAR]");
  });

  it("returns [CIRCULAR] for an indirectly circular chain", () => {
    const a: Record<string, unknown> = { label: "a" };
    const b: Record<string, unknown> = { label: "b", parent: a };
    a["child"] = b;
    // a → b → a is a cycle
    const result = safe(a) as Record<string, unknown>;
    expect(result["label"]).toBe("a");
    const resultB = result["child"] as Record<string, unknown>;
    expect(resultB["label"]).toBe("b");
    // b.parent points back to a — already in seen set
    expect(resultB["parent"]).toBe("[CIRCULAR]");
  });

  it("does not false-positive on sibling objects with same reference", () => {
    // The same object appearing as two sibling values (not ancestor/descendant)
    // must NOT be treated as circular.
    const shared = { value: 1 };
    const input = { a: shared, b: shared };
    const result = safe(input) as { a: { value: number }; b: { value: number } };
    expect(result.a.value).toBe(1);
    expect(result.b.value).toBe(1);
  });
});
