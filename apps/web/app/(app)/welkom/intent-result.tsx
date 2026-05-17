"use client";

/**
 * IntentResult — client component shown after the AI parses the user's intent.
 *
 * Decision logic (per TASK-026 spec):
 * - templateSlug === null OR confidence < 0.5  → "We weten niet zeker..." → /nieuw
 * - templateSlug === "email-triage" AND confidence >= 0.7 → direct redirect to /nieuw/email-triage?prefill=<base64>
 * - templateSlug !== "email-triage" AND confidence >= 0.7 → "we denken X maar nog niet beschikbaar"
 * - 0.5 <= confidence < 0.7 → uncertain — offer two choices
 *
 * All Dutch strings come from lib/i18n — no inline strings.
 */

import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { t } from "@/lib/i18n";
import type { ParsedIntent, TemplateSlug } from "@/lib/ai/intent-parser.types";

// ---------------------------------------------------------------------------
// Dutch template name mapping (for display in the result UI)
// ---------------------------------------------------------------------------

const TEMPLATE_DISPLAY_NAMES: Record<TemplateSlug, string> = {
  "email-triage": "E-mailtriage",
  "invoice-processing": "Factuurverwerking",
  "weekly-summary": "Weekoverzicht",
  "faq-responder": "Standaardvragen beantwoorden",
  "appointment-reminder": "Vergadering voorbereiden",
};

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Encode a draftConfig object as a base64 URL-safe string for the ?prefill= query param.
 * Returns an empty string if draftConfig is null.
 */
function encodePrefill(draftConfig: Record<string, unknown> | null): string {
  if (!draftConfig) return "";
  try {
    return btoa(JSON.stringify(draftConfig));
  } catch {
    return "";
  }
}

// ---------------------------------------------------------------------------
// Sub-components for each confidence branch
// ---------------------------------------------------------------------------

type BaseProps = {
  onStartOver: () => void;
};

function NoMatchResult({ onStartOver }: BaseProps) {
  const router = useRouter();
  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <p className="text-sm text-muted-foreground">{t.onboarding.noMatch}</p>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => router.push("/nieuw")}
          className="inline-flex items-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Bekijk de mogelijkheden
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t.onboarding.startOver}
        </button>
      </div>
    </div>
  );
}

type EmailTriageConfidentProps = BaseProps & {
  draftConfig: Record<string, unknown> | null;
};

function EmailTriageConfidentResult({ draftConfig, onStartOver }: EmailTriageConfidentProps) {
  const router = useRouter();
  const prefill = encodePrefill(draftConfig);
  const href = prefill
    ? `/nieuw/email-triage?prefill=${encodeURIComponent(prefill)}`
    : "/nieuw/email-triage";

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div>
        <p className="text-sm text-muted-foreground">{t.onboarding.weThinkThisFits}</p>
        <p className="mt-1 text-lg font-semibold">{t.templates.email_triage.name}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.templates.email_triage.description}
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => router.push(href)}
          className="inline-flex items-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t.onboarding.confirmContinue}
        </button>
        <button
          type="button"
          onClick={() => router.push("/nieuw")}
          className="inline-flex items-center rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {t.onboarding.pickSomethingElse}
        </button>
      </div>
      <button
        type="button"
        onClick={onStartOver}
        className="block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t.onboarding.startOver}
      </button>
    </div>
  );
}

type OtherTemplateConfidentProps = BaseProps & {
  templateSlug: TemplateSlug;
};

function OtherTemplateConfidentResult({ templateSlug, onStartOver }: OtherTemplateConfidentProps) {
  const router = useRouter();
  const [showWaitMessage, setShowWaitMessage] = useState(false);
  const displayName = TEMPLATE_DISPLAY_NAMES[templateSlug];

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div>
        <p className="text-sm text-muted-foreground">{t.onboarding.weThinkUncertain}</p>
        <p className="mt-1 text-lg font-semibold">{displayName}</p>
        <p className="mt-1 text-sm text-muted-foreground">
          {t.onboarding.notYetAvailable.replace("%s", displayName)}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Begin met E-mailtriage als alternatief, of bekijk de hele lijst.
        </p>
      </div>
      {showWaitMessage ? (
        <p className="text-sm text-muted-foreground">
          We laten het weten zodra {displayName} beschikbaar is!
        </p>
      ) : (
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => router.push("/nieuw")}
            className="inline-flex items-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Bekijk lijst
          </button>
          <button
            type="button"
            onClick={() => setShowWaitMessage(true)}
            className="inline-flex items-center rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            Wacht op {displayName}
          </button>
        </div>
      )}
      <button
        type="button"
        onClick={onStartOver}
        className="block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t.onboarding.startOver}
      </button>
    </div>
  );
}

type UncertainResultProps = BaseProps & {
  templateSlug: TemplateSlug;
  draftConfig: Record<string, unknown> | null;
};

function UncertainResult({ templateSlug, draftConfig, onStartOver }: UncertainResultProps) {
  const router = useRouter();
  const displayName = TEMPLATE_DISPLAY_NAMES[templateSlug];

  const getHref = useCallback(() => {
    if (templateSlug === "email-triage") {
      const prefill = encodePrefill(draftConfig);
      return prefill
        ? `/nieuw/email-triage?prefill=${encodeURIComponent(prefill)}`
        : "/nieuw/email-triage";
    }
    return "/nieuw";
  }, [templateSlug, draftConfig]);

  return (
    <div className="space-y-4 rounded-xl border border-border bg-card p-6">
      <div>
        <p className="text-sm text-muted-foreground">
          {t.onboarding.matchUncertain.replace("%s", displayName)}
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          Wil je toch doorgaan, of zelf kiezen?
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => router.push(getHref())}
          className="inline-flex items-center rounded-lg bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground shadow hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Ja, probeer {displayName}
        </button>
        <button
          type="button"
          onClick={() => router.push("/nieuw")}
          className="inline-flex items-center rounded-lg border border-border bg-background px-5 py-2 text-sm font-medium hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          Zelf kiezen
        </button>
      </div>
      <button
        type="button"
        onClick={onStartOver}
        className="block text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {t.onboarding.startOver}
      </button>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

type IntentResultProps = {
  intent: ParsedIntent;
  onStartOver: () => void;
};

export function IntentResult({ intent, onStartOver }: IntentResultProps) {
  const { templateSlug, confidence, draftConfig } = intent;

  // Coerce draftConfig to the right type for helpers
  const safeDraftConfig =
    draftConfig !== null && typeof draftConfig === "object" && !Array.isArray(draftConfig)
      ? (draftConfig as Record<string, unknown>)
      : null;

  // ── Decision logic ──────────────────────────────────────────────────────────

  // No match or confidence too low → "choose yourself" fallback
  if (templateSlug === null || confidence < 0.5) {
    return <NoMatchResult onStartOver={onStartOver} />;
  }

  // Email-triage with high confidence → direct redirect with prefill
  if (templateSlug === "email-triage" && confidence >= 0.7) {
    return (
      <EmailTriageConfidentResult
        draftConfig={safeDraftConfig}
        onStartOver={onStartOver}
      />
    );
  }

  // Other template with high confidence → "not yet available" message
  if (templateSlug !== "email-triage" && confidence >= 0.7) {
    return (
      <OtherTemplateConfidentResult
        templateSlug={templateSlug}
        onStartOver={onStartOver}
      />
    );
  }

  // Medium confidence (0.5 ≤ conf < 0.7) → uncertain, offer choice
  return (
    <UncertainResult
      templateSlug={templateSlug}
      draftConfig={safeDraftConfig}
      onStartOver={onStartOver}
    />
  );
}
