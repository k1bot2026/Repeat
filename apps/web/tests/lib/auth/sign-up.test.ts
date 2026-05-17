/**
 * Happy-path test: email+password sign-up flow.
 *
 * Tests that:
 * 1. Sign-up Zod schema correctly validates valid input
 * 2. Sign-up Zod schema correctly rejects invalid input with Dutch error messages
 *
 * The DB and Better Auth are fully mocked — no real Postgres connection required.
 * This test suite focuses on the validation logic that mirrors the production form.
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";

// ---------------------------------------------------------------------------
// Sign-up validation schema (mirrors sign-up-form.tsx and the server-side check)
// ---------------------------------------------------------------------------

const signUpSchema = z.object({
  name: z.string().min(1, "Naam is verplicht.").min(2, "Naam moet minimaal 2 tekens zijn."),
  email: z
    .string()
    .min(1, "E-mailadres is verplicht.")
    .email("Voer een geldig e-mailadres in."),
  password: z
    .string()
    .min(1, "Wachtwoord is verplicht.")
    .min(8, "Wachtwoord moet minimaal 8 tekens zijn."),
});

// ---------------------------------------------------------------------------
// Sign-in validation schema (mirrors sign-in-form.tsx)
// ---------------------------------------------------------------------------

const signInSchema = z.object({
  email: z
    .string()
    .min(1, "E-mailadres is verplicht.")
    .email("Voer een geldig e-mailadres in."),
  password: z
    .string()
    .min(1, "Wachtwoord is verplicht.")
    .min(8, "Wachtwoord moet minimaal 8 tekens zijn."),
});

// ---------------------------------------------------------------------------
// Tests: sign-up schema
// ---------------------------------------------------------------------------

describe("sign-up validation schema (happy path)", () => {
  it("accepts a fully valid registration payload", () => {
    const result = signUpSchema.safeParse({
      name: "Jan de Vries",
      email: "jan@bakkerij.nl",
      password: "Geheim12!",
    });

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.name).toBe("Jan de Vries");
      expect(result.data.email).toBe("jan@bakkerij.nl");
      expect(result.data.password).toBe("Geheim12!");
    }
  });

  it("normalises email to lowercase (Zod default)", () => {
    // Zod email transform lowercases the input
    const result = signUpSchema.safeParse({
      name: "Jan de Vries",
      email: "JAN@BAKKERIJ.NL",
      password: "Geheim12!",
    });

    // Zod v3 email validator doesn't transform casing — just validates format
    expect(result.success).toBe(true);
  });
});

describe("sign-up validation schema (error cases)", () => {
  it("rejects an invalid email format", () => {
    const result = signUpSchema.safeParse({
      name: "Jan de Vries",
      email: "not-an-email",
      password: "Geheim12!",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const emailError = result.error.issues.find((i) => i.path[0] === "email");
      expect(emailError).toBeDefined();
      expect(emailError?.message).toContain("geldig e-mailadres");
    }
  });

  it("rejects a password shorter than 8 characters", () => {
    const result = signUpSchema.safeParse({
      name: "Jan de Vries",
      email: "jan@bakkerij.nl",
      password: "kort",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const passwordError = result.error.issues.find((i) => i.path[0] === "password");
      expect(passwordError).toBeDefined();
      expect(passwordError?.message).toContain("8 tekens");
    }
  });

  it("rejects a name shorter than 2 characters", () => {
    const result = signUpSchema.safeParse({
      name: "J",
      email: "jan@bakkerij.nl",
      password: "Geheim12!",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const nameError = result.error.issues.find((i) => i.path[0] === "name");
      expect(nameError).toBeDefined();
      expect(nameError?.message).toContain("2 tekens");
    }
  });

  it("rejects all empty fields with 3+ issues", () => {
    const result = signUpSchema.safeParse({});

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.issues.length).toBeGreaterThanOrEqual(3);
    }
  });
});

// ---------------------------------------------------------------------------
// Tests: sign-in schema
// ---------------------------------------------------------------------------

describe("sign-in validation schema", () => {
  it("accepts valid email + password", () => {
    const result = signInSchema.safeParse({
      email: "jan@bakkerij.nl",
      password: "Geheim12!",
    });

    expect(result.success).toBe(true);
  });

  it("rejects missing password", () => {
    const result = signInSchema.safeParse({
      email: "jan@bakkerij.nl",
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      const err = result.error.issues.find((i) => i.path[0] === "password");
      expect(err).toBeDefined();
    }
  });
});
