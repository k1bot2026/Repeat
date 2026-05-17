/**
 * ConfigSummary — read-only summary of an automation's configuration.
 *
 * Server component. Renders a human-readable version of the stored config JSONB.
 *
 * Currently only email-triage has a rich summary. All other template slugs
 * fall back to a generic "Configuratie kan nog niet worden weergegeven" message
 * with a raw JSON <details> block.
 *
 * All strings come from tDetail.fields.* — no inline Dutch.
 */

import { emailTriageConfigSchema } from "@/lib/templates/email-triage/config-schema";
import { tDetail } from "@/lib/i18n";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export type ConfigSummaryProps = {
  templateSlug: string;
  config: unknown;
};

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

export function ConfigSummary({ templateSlug, config }: ConfigSummaryProps) {
  if (templateSlug === "email-triage") {
    const parsed = emailTriageConfigSchema.safeParse(config);

    if (!parsed.success) {
      return <FallbackSummary config={config} />;
    }

    return <EmailTriageSummary config={parsed.data} />;
  }

  return <FallbackSummary config={config} />;
}

// ---------------------------------------------------------------------------
// Email-triage specific summary
// ---------------------------------------------------------------------------

import type { EmailTriageConfig } from "@/lib/templates/email-triage/config-schema";

type EmailTriageSummaryProps = {
  config: EmailTriageConfig;
};

function EmailTriageSummary({ config }: EmailTriageSummaryProps) {
  const { mailbox, account, classification_examples, archive_noise, notification, summary } =
    config;

  const mailboxLabel =
    mailbox === "gmail" ? `Gmail (${account})` : `Outlook (${account})`;

  return (
    <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      {/* Mailbox */}
      <SummaryRow label={tDetail.fields.mailbox} value={mailboxLabel} />

      {/* Classification examples */}
      <div className="sm:col-span-2">
        <dt className="text-sm font-medium text-muted-foreground">
          {tDetail.fields.examples}
        </dt>
        <dd className="mt-1 space-y-1">
          <ExampleBucket
            label={tDetail.fields.urgent}
            examples={classification_examples.urgent}
          />
          <ExampleBucket
            label={tDetail.fields.important}
            examples={classification_examples.important}
          />
          <ExampleBucket
            label={tDetail.fields.noise}
            examples={classification_examples.noise}
          />
        </dd>
      </div>

      {/* Archive noise */}
      <SummaryRow
        label={tDetail.fields.archiveNoise}
        value={archive_noise ? tDetail.fields.yes : tDetail.fields.no}
      />

      {/* Notification */}
      <SummaryRow
        label={tDetail.fields.notification}
        value={renderNotification(notification)}
      />

      {/* Summary / digest */}
      <SummaryRow
        label={tDetail.fields.summary}
        value={renderSummarySchedule(summary)}
      />
    </dl>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

type SummaryRowProps = {
  label: string;
  value: string;
};

function SummaryRow({ label, value }: SummaryRowProps) {
  return (
    <div>
      <dt className="text-sm font-medium text-muted-foreground">{label}</dt>
      <dd className="mt-1 text-sm">{value}</dd>
    </div>
  );
}

type ExampleBucketProps = {
  label: string;
  examples: readonly string[];
};

function ExampleBucket({ label, examples }: ExampleBucketProps) {
  const count = examples.length;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer select-none">
        <span className="font-medium">{label}:</span>{" "}
        {tDetail.fields.examplesCount(count)}
      </summary>
      <ul className="mt-1 ml-4 list-disc space-y-0.5 text-muted-foreground">
        {examples.map((ex, i) => (
          <li key={i}>{ex}</li>
        ))}
      </ul>
    </details>
  );
}

// ---------------------------------------------------------------------------
// Fallback
// ---------------------------------------------------------------------------

type FallbackSummaryProps = {
  config: unknown;
};

function FallbackSummary({ config }: FallbackSummaryProps) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        {tDetail.fields.configUnavailable}
      </p>
      <details>
        <summary className="cursor-pointer select-none text-xs text-muted-foreground">
          JSON
        </summary>
        <pre className="mt-2 rounded bg-muted p-3 text-xs overflow-auto">
          {JSON.stringify(config, null, 2)}
        </pre>
      </details>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Rendering helpers
// ---------------------------------------------------------------------------

function renderNotification(
  notification: EmailTriageConfig["notification"],
): string {
  if (!notification || !notification.enabled) {
    return tDetail.fields.off;
  }

  const prefix =
    notification.type === "whatsapp"
      ? tDetail.fields.whatsappTo
      : tDetail.fields.emailTo;

  return `${prefix} ${notification.destination}`;
}

function renderSummarySchedule(
  summary: EmailTriageConfig["summary"],
): string {
  if (!summary || !summary.enabled) {
    return tDetail.fields.off;
  }

  const prefix =
    summary.frequency === "weekly"
      ? tDetail.fields.everyWeekAt
      : tDetail.fields.everyDayAt;

  return `${prefix} ${summary.time}`;
}
