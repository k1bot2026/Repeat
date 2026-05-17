/**
 * Tests for apps/web/lib/templates/catalog.ts
 *
 * Verifies:
 * 1. Catalog exports exactly 1 available template ("email-triage")
 * 2. All other templates are "coming-soon"
 * 3. Each entry has required keys (name, slug, description, status, href, icon)
 * 4. The available template links to the correct config form URL
 * 5. getAvailableTemplates() helper filters correctly
 */

import { describe, it, expect } from "vitest";
import {
  templateCatalog,
  getAvailableTemplates,
  type TemplateCatalogEntry,
} from "@/lib/templates/catalog";

describe("templateCatalog", () => {
  it("exports exactly 1 available template", () => {
    const available = templateCatalog.filter((e) => e.status === "available");
    expect(available).toHaveLength(1);
  });

  it("the only available template is email-triage", () => {
    const available = templateCatalog.filter((e) => e.status === "available");
    expect(available[0]?.slug).toBe("email-triage");
  });

  it("all other templates are coming-soon", () => {
    const nonEmailTriage = templateCatalog.filter(
      (e) => e.slug !== "email-triage",
    );
    expect(nonEmailTriage.length).toBeGreaterThan(0);
    for (const entry of nonEmailTriage) {
      expect(entry.status).toBe("coming-soon");
    }
  });

  it("each entry has all required keys with non-empty strings", () => {
    const requiredKeys: Array<keyof TemplateCatalogEntry> = [
      "slug",
      "name",
      "description",
      "icon",
      "status",
      "href",
    ];

    for (const entry of templateCatalog) {
      for (const key of requiredKeys) {
        expect(entry[key]).toBeDefined();
        expect(typeof entry[key]).toBe("string");
        expect((entry[key] as string).length).toBeGreaterThan(0);
      }
    }
  });

  it("has at least 5 template entries (1 available + 4 coming-soon)", () => {
    expect(templateCatalog.length).toBeGreaterThanOrEqual(5);
  });

  it("status values are only 'available' or 'coming-soon'", () => {
    const validStatuses = new Set(["available", "coming-soon"]);
    for (const entry of templateCatalog) {
      expect(validStatuses.has(entry.status)).toBe(true);
    }
  });

  it("the email-triage entry href points to /nieuw/email-triage", () => {
    const emailTriage = templateCatalog.find((e) => e.slug === "email-triage");
    expect(emailTriage?.href).toBe("/nieuw/email-triage");
  });

  it("all slugs are unique", () => {
    const slugs = templateCatalog.map((e) => e.slug);
    const uniqueSlugs = new Set(slugs);
    expect(uniqueSlugs.size).toBe(slugs.length);
  });
});

describe("getAvailableTemplates", () => {
  it("returns only available templates", () => {
    const available = getAvailableTemplates();
    for (const entry of available) {
      expect(entry.status).toBe("available");
    }
  });

  it("returns exactly 1 template (email-triage)", () => {
    const available = getAvailableTemplates();
    expect(available).toHaveLength(1);
    expect(available[0]?.slug).toBe("email-triage");
  });

  it("returns a subset of the full catalog", () => {
    const available = getAvailableTemplates();
    for (const entry of available) {
      expect(templateCatalog).toContainEqual(entry);
    }
  });
});
