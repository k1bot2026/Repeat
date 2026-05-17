/**
 * Email-triage workflow generator.
 *
 * generateEmailTriageWorkflow(config) → N8nWorkflow
 *
 * Pure function: input config in, n8n workflow JSON out. No side effects.
 *
 * Strategy:
 *   1. Start from the full template.json (statically imported — bundled, no runtime I/O)
 *   2. Select the correct trigger + label nodes for the configured mailbox (gmail | outlook)
 *   3. Substitute {{PLACEHOLDER}} tokens with values derived from config
 *   4. Conditionally include archive, notification, and summary sub-graphs
 *   5. Build a clean connections map for the final node set
 *   6. Return the object after N8nWorkflowSchema.parse (validates shape, throws on bug)
 *
 * Node naming conventions (must match template.json "name" fields):
 *   Triggers   : "Gmail: New Email" | "Outlook: New Email"
 *   Classify   : "Classify Email"
 *   Router     : "Route by Category"
 *   Label-Gmail: "Label: Urgent (Gmail)" … "Label: Spam (Gmail)"
 *   Label-Out  : "Label: Urgent (Outlook)" … "Label: Spam (Outlook)"
 *   Archive    : "Archive: Noise (Gmail)" | "Archive: Noise (Outlook)"
 *   Notify     : "Notify: Send Email" | "Notify: Send WhatsApp"
 *   Summary    : "Summary: Schedule" | "Summary: Send Email"
 */

import { type EmailTriageConfig } from "@/lib/templates/email-triage/config-schema";
import { N8nWorkflowSchema, type N8nWorkflow } from "@/lib/templates/types";
import rawTemplate from "@templates/email-triage/template.json";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

/** Shape of a single node entry from template.json. */
interface TemplateNode {
  id: string;
  name: string;
  type: string;
  typeVersion: number;
  position: [number, number];
  parameters: Record<string, unknown>;
  credentials?: Record<string, unknown>;
}

/** Connection target entry. */
interface ConnectionTarget {
  node: string;
  type: string;
  index: number;
}

/** Connections map: sourceNodeName → output-type → array of output-branches. */
type ConnectionsMap = Record<string, Record<string, ConnectionTarget[][]>>;

// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------

/** Replace all occurrences of a {{TOKEN}} in a serialised JSON string. */
function replaceToken(json: string, token: string, value: string): string {
  // Use a global replace. Tokens may appear in multiple nodes.
  return json.split(`{{${token}}}`).join(value);
}

/**
 * Parse template.json into mutable arrays of nodes and connections.
 * Returns a deep clone — the static import is never mutated.
 */
function cloneTemplate(): { nodes: TemplateNode[]; connections: ConnectionsMap } {
  // JSON round-trip for a deep-clone that is safe to mutate.
  return JSON.parse(JSON.stringify(rawTemplate)) as {
    nodes: TemplateNode[];
    connections: ConnectionsMap;
  };
}

/**
 * Filter the node list to only include nodes whose names are in `keepNames`.
 */
function keepNodes(nodes: TemplateNode[], keepNames: Set<string>): TemplateNode[] {
  return nodes.filter((n) => keepNames.has(n.name));
}

/**
 * Rebuild the connections map to reference only the nodes that survived the
 * filter step. Any connection whose source OR target name is not in `keepNames`
 * is dropped.
 */
function filterConnections(connections: ConnectionsMap, keepNames: Set<string>): ConnectionsMap {
  const result: ConnectionsMap = {};

  for (const [sourceName, outputTypes] of Object.entries(connections)) {
    if (!keepNames.has(sourceName)) continue;

    const filteredOutputTypes: Record<string, ConnectionTarget[][]> = {};

    for (const [outputType, branches] of Object.entries(outputTypes)) {
      const filteredBranches: ConnectionTarget[][] = branches.map((branch) =>
        branch.filter((target) => keepNames.has(target.node)),
      );
      filteredOutputTypes[outputType] = filteredBranches;
    }

    result[sourceName] = filteredOutputTypes;
  }

  return result;
}

/**
 * Build the summary cron parameters from the config's summary settings.
 *
 * n8n scheduleTrigger interval field:
 *   - "weeks"  → weekly, requires weekday
 *   - "days"   → daily
 */
function buildSummaryCronField(frequency: "daily" | "weekly"): string {
  return frequency === "weekly" ? "weeks" : "days";
}

/** Map ISO weekday name (monday…sunday) to n8n 0-based weekday index (0=Sunday). */
const WEEKDAY_MAP: Record<string, string> = {
  sunday: "0",
  monday: "1",
  tuesday: "2",
  wednesday: "3",
  thursday: "4",
  friday: "5",
  saturday: "6",
};

function buildWeekday(dayOfWeek: string | undefined): string {
  if (!dayOfWeek) return "1"; // monday default
  return WEEKDAY_MAP[dayOfWeek.toLowerCase()] ?? "1";
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Generate an n8n workflow JSON from a validated EmailTriageConfig.
 *
 * @param config - A config already validated against `emailTriageConfigSchema`.
 * @returns       - A valid N8nWorkflow object ready for POST /api/v1/workflows.
 *
 * @throws {ZodError} if the generated object somehow fails N8nWorkflowSchema
 *   (indicates a bug in this generator, not a user config problem).
 */
export function generateEmailTriageWorkflow(config: EmailTriageConfig): N8nWorkflow {
  const isGmail = config.mailbox === "gmail";

  // ── Step 1: Clone template (never mutate the static import) ───────────────
  const { nodes, connections } = cloneTemplate();

  // ── Step 2: Decide which nodes to keep ────────────────────────────────────

  // Always present: trigger (mailbox-specific), classify, route, 5 label nodes
  const trigger = isGmail ? "Gmail: New Email" : "Outlook: New Email";
  const labelSuffix = isGmail ? "(Gmail)" : "(Outlook)";

  const alwaysKeep = new Set<string>([
    trigger,
    "Classify Email",
    "Route by Category",
    `Label: Urgent ${labelSuffix}`,
    `Label: Important ${labelSuffix}`,
    `Label: Routine ${labelSuffix}`,
    `Label: Noise ${labelSuffix}`,
    `Label: Spam ${labelSuffix}`,
  ]);

  // Archive: only if config.archive_noise is true
  if (config.archive_noise) {
    alwaysKeep.add(isGmail ? "Archive: Noise (Gmail)" : "Archive: Noise (Outlook)");
  }

  // Notification: only if config.notification is non-null and enabled
  if (config.notification !== null && config.notification.enabled) {
    const notifyNode =
      config.notification.type === "whatsapp" ? "Notify: Send WhatsApp" : "Notify: Send Email";
    alwaysKeep.add(notifyNode);
  }

  // Summary: only if config.summary is non-null and enabled
  if (config.summary !== null && config.summary.enabled) {
    alwaysKeep.add("Summary: Schedule");
    alwaysKeep.add("Summary: Send Email");
  }

  // ── Step 3: Filter nodes and connections ──────────────────────────────────
  const activeNodes = keepNodes(nodes, alwaysKeep);

  // Re-wire Route by Category: the switch node outputs one branch per
  // category in order (urgent=0, important=1, routine=2, noise=3, spam=4).
  // After filtering, noise branch may gain an archive connection.
  // We rebuild it explicitly for clarity.
  const noiseTargets: ConnectionTarget[] = [
    { node: `Label: Noise ${labelSuffix}`, type: "main", index: 0 },
  ];
  if (config.archive_noise) {
    noiseTargets.push({
      node: isGmail ? "Archive: Noise (Gmail)" : "Archive: Noise (Outlook)",
      type: "main",
      index: 0,
    });
  }

  // Notification connects from the urgent label node (only for urgent, only_urgent default)
  const urgentDownstream: ConnectionTarget[] = [];
  if (config.notification !== null && config.notification.enabled) {
    const notifyNode =
      config.notification.type === "whatsapp" ? "Notify: Send WhatsApp" : "Notify: Send Email";
    urgentDownstream.push({ node: notifyNode, type: "main", index: 0 });
  }

  const filteredConnections = filterConnections(connections, alwaysKeep);

  // Patch the Route by Category switch output branches:
  // Branch indexes: 0=urgent, 1=important, 2=routine, 3=noise, 4=spam
  filteredConnections["Route by Category"] = {
    main: [
      [{ node: `Label: Urgent ${labelSuffix}`, type: "main", index: 0 }],
      [{ node: `Label: Important ${labelSuffix}`, type: "main", index: 0 }],
      [{ node: `Label: Routine ${labelSuffix}`, type: "main", index: 0 }],
      noiseTargets,
      [{ node: `Label: Spam ${labelSuffix}`, type: "main", index: 0 }],
    ],
  };

  // Patch urgent label downstream to include notification if enabled
  if (urgentDownstream.length > 0) {
    filteredConnections[`Label: Urgent ${labelSuffix}`] = {
      main: [urgentDownstream],
    };
  }

  // ── Step 4: Token substitution (on serialised JSON for simplicity) ─────────
  let json = JSON.stringify({
    name: "{{WORKFLOW_NAME}}",
    nodes: activeNodes,
    connections: filteredConnections,
    settings: (rawTemplate as { settings: Record<string, unknown> }).settings,
    staticData: null,
  });

  // Always-present tokens
  json = replaceToken(json, "WORKFLOW_NAME", config.account);
  json = replaceToken(json, "ACCOUNT_IDENTIFIER", config.account);
  json = replaceToken(json, "APP_URL", process.env["APP_URL"] ?? "https://app.repeat.nl");
  json = replaceToken(
    json,
    "APP_DOMAIN",
    (process.env["APP_URL"] ?? "https://app.repeat.nl").replace(/^https?:\/\//, ""),
  );
  json = replaceToken(
    json,
    "INTERNAL_API_TOKEN",
    process.env["INTERNAL_API_TOKEN"] ?? "{{INTERNAL_API_TOKEN}}",
  );

  // Classification examples — joined with " | " so the value stays a plain
  // JSON string (embedding raw JSON arrays inside a JSON string would be invalid).
  // The classify endpoint splits on " | " to recover the list.
  json = replaceToken(
    json,
    "USER_EXAMPLES_URGENT",
    config.classification_examples.urgent.join(" | "),
  );
  json = replaceToken(
    json,
    "USER_EXAMPLES_IMPORTANT",
    config.classification_examples.important.join(" | "),
  );
  json = replaceToken(
    json,
    "USER_EXAMPLES_NOISE",
    config.classification_examples.noise.join(" | "),
  );

  // Credential + label placeholders — these are filled by the credential
  // injection layer (not user config); keep as {{PLACEHOLDER}} so callers
  // can do a second substitution pass before sending to n8n.
  // No replacement needed here — they remain in the output intentionally.

  // Notification tokens
  if (config.notification !== null && config.notification.enabled) {
    json = replaceToken(json, "NOTIFICATION_DESTINATION", config.notification.destination);
    if (config.notification.type === "whatsapp") {
      json = replaceToken(
        json,
        "TWILIO_FROM_NUMBER",
        process.env["TWILIO_FROM_NUMBER"] ?? "{{TWILIO_FROM_NUMBER}}",
      );
    }
  }

  // Summary tokens
  if (config.summary !== null && config.summary.enabled) {
    const [hourStr, minuteStr] = config.summary.time.split(":");
    json = replaceToken(json, "SUMMARY_CRON_FIELD", buildSummaryCronField(config.summary.frequency));
    json = replaceToken(json, "SUMMARY_HOUR", hourStr ?? "8");
    json = replaceToken(json, "SUMMARY_MINUTE", minuteStr ?? "0");
    json = replaceToken(json, "SUMMARY_WEEKDAY", buildWeekday(config.summary.day_of_week));
    json = replaceToken(
      json,
      "SUMMARY_DESTINATION",
      // Summary goes to the same account owner email derived from account identifier
      config.account,
    );
    json = replaceToken(
      json,
      "SUMMARY_EMAIL_SUBJECT",
      config.summary.frequency === "weekly"
        ? "Je wekelijkse e-mailoverzicht"
        : "Je dagelijkse e-mailoverzicht",
    );
  }

  // ── Step 5: Parse and validate ────────────────────────────────────────────
  const parsed: unknown = JSON.parse(json);
  return N8nWorkflowSchema.parse(parsed);
}
