/**
 * Unit tests for the email-triage workflow generator.
 *
 * Scope: generateEmailTriageWorkflow (pure function) — no mocks needed.
 *
 * Test cases:
 *   1. Happy path full config (gmail)  → all nodes present, tokens substituted, schema valid
 *   2. Minimal config (gmail)          → only trigger + classify + route + 5 labels
 *   3. Happy path full config (outlook)→ outlook nodes present, no gmail nodes
 *   4. archive_noise=true              → archive node included in node list
 *   5. notification email              → email notify node included
 *   6. notification whatsapp           → whatsapp notify node included
 *   7. summary daily                   → schedule + summary-send nodes included
 *   8. summary weekly                  → schedule includes weekday field set
 *   9. No {{PLACEHOLDER}} tokens left in substituted fields
 *  10. N8nWorkflowSchema.parse succeeds on generated output (all configs)
 *  11. Bad config → emailTriageConfigSchema.safeParse fails (negative case)
 */

import { describe, it, expect } from "vitest";
import { generateEmailTriageWorkflow } from "@/lib/templates/email-triage/generate";
import { emailTriageConfigSchema, type EmailTriageConfig } from "@/lib/templates/email-triage/config-schema";
import { N8nWorkflowSchema } from "@/lib/templates/types";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const BASE_EXAMPLES = {
  urgent: ["Spoedopdracht", "Klacht van klant"],
  important: ["Offerte aanvraag", "Nieuwe bestelling"],
  noise: ["Nieuwsbrief", "LinkedIn melding"],
};

/** Minimal valid config — no notification, no summary, no archive. */
const minimalConfig: EmailTriageConfig = {
  mailbox: "gmail",
  account: "hans@drukkerijhans.nl",
  classification_examples: BASE_EXAMPLES,
  apply_labels: true,
  archive_noise: false,
  notification: null,
  summary: null,
};

/** Full config with all optional features enabled. */
const fullGmailConfig: EmailTriageConfig = {
  mailbox: "gmail",
  account: "hans@drukkerijhans.nl",
  classification_examples: BASE_EXAMPLES,
  apply_labels: true,
  archive_noise: true,
  notification: {
    enabled: true,
    type: "email",
    destination: "hans@drukkerijhans.nl",
    only_urgent: true,
  },
  summary: {
    enabled: true,
    frequency: "weekly",
    time: "08:00",
    day_of_week: "monday",
  },
};

const fullOutlookConfig: EmailTriageConfig = {
  ...fullGmailConfig,
  mailbox: "outlook",
};

const whatsappConfig: EmailTriageConfig = {
  ...fullGmailConfig,
  notification: {
    enabled: true,
    type: "whatsapp",
    destination: "+31612345678",
    only_urgent: true,
  },
};

const dailySummaryConfig: EmailTriageConfig = {
  ...minimalConfig,
  summary: {
    enabled: true,
    frequency: "daily",
    time: "07:30",
  },
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Extract node names from generated workflow. */
function nodeNames(config: EmailTriageConfig): string[] {
  return generateEmailTriageWorkflow(config).nodes.map(
    (n) => (n as Record<string, unknown>)["name"] as string,
  );
}

/** Serialise a workflow to JSON string for token-presence checks. */
function workflowJson(config: EmailTriageConfig): string {
  return JSON.stringify(generateEmailTriageWorkflow(config));
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("generateEmailTriageWorkflow", () => {
  // ── 1. Happy path full config (Gmail) ─────────────────────────────────────
  it("full Gmail config: all expected nodes are present", () => {
    const names = nodeNames(fullGmailConfig);

    expect(names).toContain("Gmail: New Email");
    expect(names).toContain("Classify Email");
    expect(names).toContain("Route by Category");
    expect(names).toContain("Label: Urgent (Gmail)");
    expect(names).toContain("Label: Important (Gmail)");
    expect(names).toContain("Label: Routine (Gmail)");
    expect(names).toContain("Label: Noise (Gmail)");
    expect(names).toContain("Label: Spam (Gmail)");
    expect(names).toContain("Archive: Noise (Gmail)");
    expect(names).toContain("Notify: Send Email");
    expect(names).toContain("Summary: Schedule");
    expect(names).toContain("Summary: Send Email");
  });

  it("full Gmail config: no Outlook nodes present", () => {
    const names = nodeNames(fullGmailConfig);
    expect(names).not.toContain("Outlook: New Email");
    expect(names.some((n) => n.includes("Outlook"))).toBe(false);
  });

  it("full Gmail config: passes N8nWorkflowSchema.parse", () => {
    const workflow = generateEmailTriageWorkflow(fullGmailConfig);
    expect(() => N8nWorkflowSchema.parse(workflow)).not.toThrow();
  });

  // ── 2. Minimal config ─────────────────────────────────────────────────────
  it("minimal config: only trigger + classify + route + 5 label nodes", () => {
    const names = nodeNames(minimalConfig);

    expect(names).toContain("Gmail: New Email");
    expect(names).toContain("Classify Email");
    expect(names).toContain("Route by Category");
    expect(names).toContain("Label: Urgent (Gmail)");
    expect(names).toContain("Label: Important (Gmail)");
    expect(names).toContain("Label: Routine (Gmail)");
    expect(names).toContain("Label: Noise (Gmail)");
    expect(names).toContain("Label: Spam (Gmail)");

    // Optional nodes must NOT be present
    expect(names).not.toContain("Archive: Noise (Gmail)");
    expect(names).not.toContain("Notify: Send Email");
    expect(names).not.toContain("Notify: Send WhatsApp");
    expect(names).not.toContain("Summary: Schedule");
    expect(names).not.toContain("Summary: Send Email");

    // Total: 1 trigger + classify + route + 5 labels = 8 nodes
    expect(names).toHaveLength(8);
  });

  it("minimal config: passes N8nWorkflowSchema.parse", () => {
    const workflow = generateEmailTriageWorkflow(minimalConfig);
    expect(() => N8nWorkflowSchema.parse(workflow)).not.toThrow();
  });

  // ── 3. Outlook path ────────────────────────────────────────────────────────
  it("full Outlook config: Outlook trigger and label nodes present", () => {
    const names = nodeNames(fullOutlookConfig);

    expect(names).toContain("Outlook: New Email");
    expect(names).toContain("Label: Urgent (Outlook)");
    expect(names).toContain("Label: Noise (Outlook)");
    expect(names).toContain("Archive: Noise (Outlook)");
  });

  it("full Outlook config: no Gmail nodes present", () => {
    const names = nodeNames(fullOutlookConfig);
    expect(names).not.toContain("Gmail: New Email");
    expect(names.some((n) => n.includes("(Gmail)"))).toBe(false);
  });

  it("full Outlook config: passes N8nWorkflowSchema.parse", () => {
    const workflow = generateEmailTriageWorkflow(fullOutlookConfig);
    expect(() => N8nWorkflowSchema.parse(workflow)).not.toThrow();
  });

  // ── 4. archive_noise ──────────────────────────────────────────────────────
  it("archive_noise=true: Gmail archive node included", () => {
    const config: EmailTriageConfig = { ...minimalConfig, archive_noise: true };
    expect(nodeNames(config)).toContain("Archive: Noise (Gmail)");
  });

  it("archive_noise=false: Gmail archive node absent", () => {
    expect(nodeNames(minimalConfig)).not.toContain("Archive: Noise (Gmail)");
  });

  // ── 5. Email notification ─────────────────────────────────────────────────
  it("notification type=email: email notify node included", () => {
    expect(nodeNames(fullGmailConfig)).toContain("Notify: Send Email");
    expect(nodeNames(fullGmailConfig)).not.toContain("Notify: Send WhatsApp");
  });

  // ── 6. WhatsApp notification ──────────────────────────────────────────────
  it("notification type=whatsapp: WhatsApp notify node included", () => {
    expect(nodeNames(whatsappConfig)).toContain("Notify: Send WhatsApp");
    expect(nodeNames(whatsappConfig)).not.toContain("Notify: Send Email");
  });

  it("notification disabled (null): no notify nodes", () => {
    expect(nodeNames(minimalConfig)).not.toContain("Notify: Send Email");
    expect(nodeNames(minimalConfig)).not.toContain("Notify: Send WhatsApp");
  });

  // ── 7. Daily summary ──────────────────────────────────────────────────────
  it("daily summary: schedule and summary-send nodes included", () => {
    const names = nodeNames(dailySummaryConfig);
    expect(names).toContain("Summary: Schedule");
    expect(names).toContain("Summary: Send Email");
  });

  it("daily summary: cron field set to 'days'", () => {
    const json = workflowJson(dailySummaryConfig);
    expect(json).toContain('"days"');
    // Weekly sentinel should NOT be present in cron field
    expect(json).not.toContain('"weeks"');
  });

  // ── 8. Weekly summary ─────────────────────────────────────────────────────
  it("weekly summary: cron field set to 'weeks' and weekday present", () => {
    const json = workflowJson(fullGmailConfig);
    expect(json).toContain('"weeks"');
    // Monday = weekday 1 in n8n
    expect(json).toContain('"1"');
  });

  it("summary disabled (null): no summary nodes", () => {
    expect(nodeNames(minimalConfig)).not.toContain("Summary: Schedule");
    expect(nodeNames(minimalConfig)).not.toContain("Summary: Send Email");
  });

  // ── 9. No leftover {{PLACEHOLDER}} tokens in substituted fields ───────────
  it("full config: account identifier is substituted (no {{ACCOUNT_IDENTIFIER}} in output)", () => {
    const json = workflowJson(fullGmailConfig);
    expect(json).not.toContain("{{ACCOUNT_IDENTIFIER}}");
  });

  it("full config: APP_URL token is substituted", () => {
    const json = workflowJson(fullGmailConfig);
    expect(json).not.toContain("{{APP_URL}}");
  });

  it("full config: notification destination is substituted", () => {
    const json = workflowJson(fullGmailConfig);
    expect(json).not.toContain("{{NOTIFICATION_DESTINATION}}");
  });

  it("full config: summary subject is substituted", () => {
    const json = workflowJson(fullGmailConfig);
    expect(json).not.toContain("{{SUMMARY_EMAIL_SUBJECT}}");
    expect(json).toContain("wekelijkse");
  });

  it("daily summary: subject contains 'dagelijkse'", () => {
    const json = workflowJson(dailySummaryConfig);
    expect(json).toContain("dagelijkse");
  });

  it("full config: classification examples are embedded in classify node", () => {
    const json = workflowJson(fullGmailConfig);
    // At least one example from each category should appear in the workflow JSON
    expect(json).toContain("Spoedopdracht");
    expect(json).toContain("Offerte aanvraag");
    expect(json).toContain("Nieuwsbrief");
  });

  // ── 10. Schema validation on all main fixtures ────────────────────────────
  it("whatsapp config: passes N8nWorkflowSchema.parse", () => {
    expect(() => N8nWorkflowSchema.parse(generateEmailTriageWorkflow(whatsappConfig))).not.toThrow();
  });

  it("daily summary config: passes N8nWorkflowSchema.parse", () => {
    expect(() =>
      N8nWorkflowSchema.parse(generateEmailTriageWorkflow(dailySummaryConfig)),
    ).not.toThrow();
  });

  // ── 11. Negative case: bad config fails Zod validation ────────────────────
  it("invalid config: emailTriageConfigSchema.safeParse rejects unknown mailbox", () => {
    const badConfig = {
      mailbox: "yahoo", // not in enum
      account: "user@yahoo.com",
      classification_examples: BASE_EXAMPLES,
      apply_labels: true,
      archive_noise: false,
      notification: null,
      summary: null,
    };

    const result = emailTriageConfigSchema.safeParse(badConfig);
    expect(result.success).toBe(false);
  });

  it("invalid config: emailTriageConfigSchema.safeParse rejects empty account", () => {
    const badConfig = {
      mailbox: "gmail",
      account: "",
      classification_examples: BASE_EXAMPLES,
      apply_labels: true,
      archive_noise: false,
      notification: null,
      summary: null,
    };

    const result = emailTriageConfigSchema.safeParse(badConfig);
    expect(result.success).toBe(false);
  });

  it("invalid config: emailTriageConfigSchema.safeParse rejects empty classification examples", () => {
    const badConfig = {
      mailbox: "gmail",
      account: "user@example.com",
      classification_examples: {
        urgent: [], // min 1 required
        important: ["Offerte"],
        noise: ["Nieuwsbrief"],
      },
      apply_labels: true,
      archive_noise: false,
      notification: null,
      summary: null,
    };

    const result = emailTriageConfigSchema.safeParse(badConfig);
    expect(result.success).toBe(false);
  });

  it("invalid config: emailTriageConfigSchema.safeParse rejects invalid summary time format", () => {
    const badConfig: EmailTriageConfig = {
      ...minimalConfig,
      summary: {
        enabled: true,
        frequency: "daily",
        time: "8:00", // must be HH:MM (two-digit hour)
      },
    };

    const result = emailTriageConfigSchema.safeParse(badConfig);
    expect(result.success).toBe(false);
  });

  // ── Connection integrity checks ────────────────────────────────────────────
  it("minimal config: trigger is connected to Classify Email", () => {
    const workflow = generateEmailTriageWorkflow(minimalConfig);
    const connections = workflow.connections as Record<
      string,
      Record<string, { node: string; type: string; index: number }[][]>
    >;
    const triggerConnections = connections["Gmail: New Email"];
    expect(triggerConnections).toBeDefined();
    const firstOutput = triggerConnections?.["main"]?.[0];
    expect(firstOutput).toBeDefined();
    expect(firstOutput?.[0]?.node).toBe("Classify Email");
  });

  it("full Gmail config: noise branch includes archive connection", () => {
    const workflow = generateEmailTriageWorkflow(fullGmailConfig);
    const connections = workflow.connections as Record<
      string,
      Record<string, { node: string; type: string; index: number }[][]>
    >;
    // Route by Category output index 3 = noise branch
    const routeConnections = connections["Route by Category"];
    const noiseBranch = routeConnections?.["main"]?.[3];
    expect(noiseBranch).toBeDefined();
    const nodeNames = noiseBranch?.map((t) => t.node) ?? [];
    expect(nodeNames).toContain("Label: Noise (Gmail)");
    expect(nodeNames).toContain("Archive: Noise (Gmail)");
  });
});
