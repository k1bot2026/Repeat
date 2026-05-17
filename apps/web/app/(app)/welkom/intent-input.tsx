"use client";

/**
 * IntentInput — client component for the /welkom onboarding screen.
 *
 * Responsibilities:
 * - Large textarea where user describes what they want automated (in Dutch).
 * - 4 example cards that pre-fill the textarea on click (no auto-submit).
 * - Submit button that calls POST /api/ai/parse-intent.
 * - Loading state while AI processes the request.
 * - Error toast on 503 / network failure.
 * - Renders <IntentResult> after successful parse.
 *
 * All Dutch strings come from lib/i18n — no inline strings.
 */

import { useState, useCallback } from "react";
import { IntentResult } from "@/app/(app)/welkom/intent-result";
import { t } from "@/lib/i18n";
import type { ParsedIntent } from "@/lib/ai/intent-parser.types";

// ---------------------------------------------------------------------------
// Example cards — hard-coded per docs/05-user-flows.md section 3
// ---------------------------------------------------------------------------

type ExampleCard = {
  label: string;
  subtitle: string;
};

const EXAMPLE_CARDS: ExampleCard[] = [
  {
    label: "Mijn inkomende facturen wil ik automatisch in mijn Excel",
    subtitle: "Factuurverwerking",
  },
  {
    label: "Elke maandagochtend een overzicht van de week",
    subtitle: "Weekoverzicht",
  },
  {
    label: "Standaardvragen van klanten automatisch beantwoorden",
    subtitle: "Klantenservice",
  },
  {
    label: "Belangrijke mails apart van ruis",
    subtitle: "Inbox opruimen",
  },
];

// ---------------------------------------------------------------------------
// TemplateExampleCard — presentational sub-component
// ---------------------------------------------------------------------------

type TemplateExampleCardProps = {
  card: ExampleCard;
  onClick: (label: string) => void;
};

export function TemplateExampleCard({ card, onClick }: TemplateExampleCardProps) {
  return (
    <button
      type="button"
      onClick={() => onClick(card.label)}
      className="w-full rounded-lg border border-border bg-card px-4 py-3 text-left transition-colors hover:bg-accent hover:border-primary/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <p className="text-sm font-medium leading-snug">{card.label}</p>
      <p className="mt-0.5 text-xs text-muted-foreground">{card.subtitle}</p>
    </button>
  );
}

// ---------------------------------------------------------------------------
// IntentInput — main component
// ---------------------------------------------------------------------------

export function IntentInput() {
  const [inputValue, setInputValue] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [parsedIntent, setParsedIntent] = useState<ParsedIntent | null>(null);

  const handleCardClick = useCallback((label: string) => {
    setInputValue(label);
    // Clear any previous result when user selects a new example
    setParsedIntent(null);
    setErrorMessage(null);
  }, []);

  const handleStartOver = useCallback(() => {
    setParsedIntent(null);
    setErrorMessage(null);
    setInputValue("");
  }, []);

  const handleSubmit = useCallback(
    async (e: React.FormEvent) => {
      e.preventDefault();

      const trimmed = inputValue.trim();
      if (trimmed.length < 5) return;

      setIsLoading(true);
      setErrorMessage(null);
      setParsedIntent(null);

      try {
        const response = await fetch("/api/ai/parse-intent", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ input: trimmed }),
        });

        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }

        const data = (await response.json()) as { intent: ParsedIntent };
        setParsedIntent(data.intent);
      } catch {
        setErrorMessage(t.onboarding.thinkingError);
      } finally {
        setIsLoading(false);
      }
    },
    [inputValue],
  );

  const isSubmitDisabled = isLoading || inputValue.trim().length < 5;

  // If we have a result, show the result component instead of the form
  if (parsedIntent !== null) {
    return <IntentResult intent={parsedIntent} onStartOver={handleStartOver} />;
  }

  return (
    <div className="space-y-6">
      {/* Example cards */}
      <div>
        <p className="mb-3 text-sm font-medium text-muted-foreground">
          {t.onboarding.exampleCardsTitle}
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          {EXAMPLE_CARDS.map((card) => (
            <TemplateExampleCard
              key={card.label}
              card={card}
              onClick={handleCardClick}
            />
          ))}
        </div>
      </div>

      {/* Free-text form */}
      {/* eslint-disable-next-line @typescript-eslint/no-misused-promises */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="intent-input" className="sr-only">
            {t.onboarding.inputPlaceholder}
          </label>
          <textarea
            id="intent-input"
            rows={4}
            value={inputValue}
            onChange={(e) => {
              setInputValue(e.target.value);
              setErrorMessage(null);
            }}
            disabled={isLoading}
            placeholder={t.onboarding.inputPlaceholder}
            className="w-full resize-none rounded-lg border border-input bg-background px-4 py-3 text-sm shadow-sm placeholder:text-muted-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>

        {/* Error message */}
        {errorMessage !== null && (
          <p role="alert" className="text-sm text-destructive">
            {errorMessage}
          </p>
        )}

        <button
          type="submit"
          disabled={isSubmitDisabled}
          className="inline-flex items-center gap-2 rounded-lg bg-primary px-6 py-2.5 text-sm font-semibold text-primary-foreground shadow transition-colors hover:bg-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {isLoading ? (
            <>
              <span
                className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                aria-hidden="true"
              />
              {t.onboarding.analyzing}
            </>
          ) : (
            `${t.onboarding.submit} →`
          )}
        </button>
      </form>
    </div>
  );
}
