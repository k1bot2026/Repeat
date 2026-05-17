/**
 * @vitest-environment jsdom
 *
 * Tests for ConfigSummary component.
 *
 * Strategy:
 * - Renders with various config shapes and template slugs
 * - Checks for correct Dutch field labels and values
 * - Verifies graceful fallback for unknown/invalid configs
 */

import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { ConfigSummary } from "@/components/automations/config-summary";
import { tDetail } from "@/lib/i18n";
import type { EmailTriageConfig } from "@/lib/templates/email-triage/config-schema";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const BASE_CONFIG: EmailTriageConfig = {
  mailbox: "gmail",
  account: "jan@bakkerij.nl",
  classification_examples: {
    urgent: ["klacht", "bestelling geannuleerd"],
    important: ["nieuwe bestelling"],
    noise: ["nieuwsbrief"],
  },
  apply_labels: true,
  archive_noise: true,
  notification: null,
  summary: null,
};

afterEach(() => {
  cleanup();
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("ConfigSummary", () => {
  it("renders email-triage config with notification off", () => {
    render(
      <ConfigSummary templateSlug="email-triage" config={BASE_CONFIG} />,
    );

    // Mailbox label + value
    expect(screen.getByText(tDetail.fields.mailbox)).toBeInTheDocument();
    expect(screen.getByText("Gmail (jan@bakkerij.nl)")).toBeInTheDocument();

    // Notification row should show "Uit"
    expect(screen.getByText(tDetail.fields.notification)).toBeInTheDocument();
    // The "Uit" value appears as dd text
    const offValues = screen.getAllByText(tDetail.fields.off);
    expect(offValues.length).toBeGreaterThanOrEqual(1);
  });

  it("renders email-triage config with notification on (shows destination)", () => {
    const config: EmailTriageConfig = {
      ...BASE_CONFIG,
      notification: {
        enabled: true,
        type: "email",
        destination: "jan@bakkerij.nl",
        only_urgent: false,
      },
    };

    render(<ConfigSummary templateSlug="email-triage" config={config} />);

    // Should show "E-mail naar jan@bakkerij.nl"
    expect(
      screen.getByText(`${tDetail.fields.emailTo} jan@bakkerij.nl`),
    ).toBeInTheDocument();
  });

  it("renders summary cadence 'Elke week om 08:00'", () => {
    const config: EmailTriageConfig = {
      ...BASE_CONFIG,
      summary: {
        enabled: true,
        frequency: "weekly",
        time: "08:00",
      },
    };

    render(<ConfigSummary templateSlug="email-triage" config={config} />);

    expect(
      screen.getByText(`${tDetail.fields.everyWeekAt} 08:00`),
    ).toBeInTheDocument();
  });

  it("renders daily summary cadence 'Elke dag om 07:30'", () => {
    const config: EmailTriageConfig = {
      ...BASE_CONFIG,
      summary: {
        enabled: true,
        frequency: "daily",
        time: "07:30",
      },
    };

    render(<ConfigSummary templateSlug="email-triage" config={config} />);

    expect(
      screen.getByText(`${tDetail.fields.everyDayAt} 07:30`),
    ).toBeInTheDocument();
  });

  it("unknown template slug → renders graceful fallback message", () => {
    render(
      <ConfigSummary templateSlug="unknown-template" config={BASE_CONFIG} />,
    );

    expect(
      screen.getByText(tDetail.fields.configUnavailable),
    ).toBeInTheDocument();
  });

  it("invalid config object for email-triage → renders fallback, does not throw", () => {
    // Pass a config that fails Zod validation (missing required fields)
    const badConfig = { mailbox: "gmail" }; // incomplete

    expect(() => {
      render(<ConfigSummary templateSlug="email-triage" config={badConfig} />);
    }).not.toThrow();

    expect(
      screen.getByText(tDetail.fields.configUnavailable),
    ).toBeInTheDocument();
  });
});
