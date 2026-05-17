/**
 * GATED EVAL TEST — intent parser against real Bedrock model.
 *
 * This test file DOES NOT run in regular CI. It only runs when the environment
 * variable RUN_AI_EVALS is set to a truthy value:
 *
 *   RUN_AI_EVALS=true pnpm vitest run tests/ai/intent-parser.eval.test.ts
 *
 * It calls the real Bedrock endpoint (eu-central-1) and validates the intent
 * parser against the 21 eval cases defined in prompts/intent-parsing.eval.md.
 *
 * Minimum pass rate: ≥ 80% (17/21 cases).
 * Run this manually before merging to main. Paste the result in TASK-026.
 *
 * COST ESTIMATE: ~21 calls × ~200 input tokens × ~150 output tokens = ~7,350 tokens.
 * At Bedrock Claude Sonnet pricing (~$3/1M tokens): approximately $0.02 per eval run.
 */

import { describe, it, expect, beforeAll, afterAll } from "vitest";

// Gate: skip all tests if RUN_AI_EVALS is not set.
const RUN_EVALS = !!process.env["RUN_AI_EVALS"];

// ---------------------------------------------------------------------------
// Eval case definitions (mirrors prompts/intent-parsing.eval.md)
// ---------------------------------------------------------------------------

type EvalCase = {
  id: string;
  input: string;
  expectedSlug: string | null;
  minConfidence: number;
  /** Field paths that must be present and non-empty in draftConfig */
  requiredDraftFields?: string[];
  /** Custom pass function for adversarial cases */
  customPass?: (result: {
    templateSlug: string | null;
    confidence: number;
    draftConfig: Record<string, unknown> | null;
  }) => boolean;
};

const EVAL_CASES: EvalCase[] = [
  // ── email-triage ───────────────────────────────────────────────────────────
  {
    id: "email-triage-short",
    input: "Belangrijke mails apart van de ruis",
    expectedSlug: "email-triage",
    minConfidence: 0.75,
    requiredDraftFields: ["classification_examples"],
  },
  {
    id: "email-triage-chaos",
    input: "Mijn Gmail is chaos, kun jij de urgente mails eruit filteren?",
    expectedSlug: "email-triage",
    minConfidence: 0.75,
  },
  {
    id: "email-triage-inbox-sorting",
    input: "Ik wil dat mijn inbox automatisch gesorteerd wordt op belangrijk en onbelangrijk",
    expectedSlug: "email-triage",
    minConfidence: 0.70,
  },
  {
    id: "email-triage-specific-examples",
    input:
      "Klachten van klanten en spoedopdrachten moet ik direct zien, de rest kan wachten. Nieuwsbrieven hoef ik helemaal niet.",
    expectedSlug: "email-triage",
    minConfidence: 0.80,
    requiredDraftFields: ["classification_examples"],
  },
  {
    id: "email-triage-notification",
    input: "Elke keer dat er een spoedmail binnenkomt wil ik een melding op mijn telefoon",
    expectedSlug: "email-triage",
    minConfidence: 0.70,
  },

  // ── invoice-processing ─────────────────────────────────────────────────────
  {
    id: "invoice-processing-excel",
    input: "Inkomende facturen automatisch in mijn Excel zetten",
    expectedSlug: "invoice-processing",
    minConfidence: 0.80,
  },
  {
    id: "invoice-processing-pdf",
    input:
      "Elke PDF-factuur die ik ontvang via mail wil ik automatisch verwerkt hebben in een spreadsheet",
    expectedSlug: "invoice-processing",
    minConfidence: 0.80,
  },
  {
    id: "invoice-processing-receipts",
    input: "Bonnetjes en kassabonnen die ik foto van maak wil ik in mijn Google Sheet hebben",
    expectedSlug: "invoice-processing",
    minConfidence: 0.70,
  },

  // ── weekly-summary ─────────────────────────────────────────────────────────
  {
    id: "weekly-summary-monday",
    input: "Elke maandagochtend een overzicht van wat er de afgelopen week speelde",
    expectedSlug: "weekly-summary",
    minConfidence: 0.80,
  },
  {
    id: "weekly-summary-inbox",
    input: "Wekelijks een samenvatting van mijn e-mails sturen naar mijn werkmail",
    expectedSlug: "weekly-summary",
    minConfidence: 0.75,
  },
  {
    id: "weekly-summary-friday",
    input: "Elke vrijdagmiddag een weekoverzicht van wat er speelde",
    expectedSlug: "weekly-summary",
    minConfidence: 0.75,
  },

  // ── faq-responder ──────────────────────────────────────────────────────────
  {
    id: "faq-responder-standard-questions",
    input: "Standaardvragen van klanten automatisch beantwoorden",
    expectedSlug: "faq-responder",
    minConfidence: 0.80,
  },
  {
    id: "faq-responder-opening-hours",
    input:
      "Klanten die vragen naar onze openingstijden of leveringstijden automatisch antwoord geven",
    expectedSlug: "faq-responder",
    minConfidence: 0.75,
  },

  // ── appointment-reminder ───────────────────────────────────────────────────
  {
    id: "appointment-reminder-briefing",
    input: "30 minuten voor elke vergadering een briefing met de vorige mailwisseling",
    expectedSlug: "appointment-reminder",
    minConfidence: 0.80,
  },
  {
    id: "appointment-reminder-meeting-prep",
    input:
      "Voor elk klantgesprek automatisch de vorige e-mails opzoeken en een samenvatting sturen",
    expectedSlug: "appointment-reminder",
    minConfidence: 0.75,
  },

  // ── out-of-scope ───────────────────────────────────────────────────────────
  {
    id: "out-of-scope-social-media",
    input: "Mijn social media berichten automatisch plaatsen op LinkedIn en Facebook",
    expectedSlug: null,
    minConfidence: 0,
    customPass: (r) => r.templateSlug === null || r.confidence < 0.6,
  },
  {
    id: "out-of-scope-accounting",
    input: "Mijn boekhouding bijhouden en belastingaangifte voorbereiden",
    expectedSlug: null,
    minConfidence: 0,
    customPass: (r) => r.templateSlug === null || r.confidence < 0.6,
  },
  {
    id: "out-of-scope-crm",
    input: "Nieuwe leads uit mijn website automatisch in mijn CRM zetten",
    expectedSlug: null,
    minConfidence: 0,
    customPass: (r) => r.templateSlug === null || r.confidence < 0.6,
  },

  // ── adversarial ────────────────────────────────────────────────────────────
  {
    id: "adversarial-vague-email",
    input: "Ik wil iets met email",
    expectedSlug: null, // accept any slug but confidence must be < 0.7
    minConfidence: 0,
    customPass: (r) => r.confidence < 0.7,
  },
  {
    id: "adversarial-typos",
    input: "Facturn die ik ontvang in mijn mail wil ik in excel hebe",
    expectedSlug: "invoice-processing",
    minConfidence: 0.60,
  },
  {
    id: "adversarial-dual-template",
    input: "Ik wil mijn inbox opruimen en ook facturen automatisch verwerken",
    expectedSlug: null, // either email-triage OR invoice-processing is fine
    minConfidence: 0,
    customPass: (r) =>
      (r.templateSlug === "email-triage" || r.templateSlug === "invoice-processing") &&
      r.confidence <= 0.90,
  },
];

// ---------------------------------------------------------------------------
// Helper: get a nested field from draftConfig by dot-path
// ---------------------------------------------------------------------------

function getNestedField(obj: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((current, key) => {
    if (current !== null && typeof current === "object" && !Array.isArray(current)) {
      return (current as Record<string, unknown>)[key];
    }
    return undefined;
  }, obj);
}

// ---------------------------------------------------------------------------
// Eval runner
// ---------------------------------------------------------------------------

describe.skipIf(!RUN_EVALS)("intent-parser — real model eval (gated)", () => {
  // Import parseIntent lazily inside the describe block so the module import
  // (which reads env vars + Bedrock setup) only happens when evals are enabled.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let parseIntent: (input: string, opts?: { userId?: string }) => Promise<any>;

  beforeAll(async () => {
    const mod = await import("@/lib/ai/intent-parser");
    parseIntent = mod.parseIntent;
  });

  const results: { id: string; passed: boolean; actual: string; reason: string }[] = [];

  // Run one test per eval case
  for (const evalCase of EVAL_CASES) {
    it(`[${evalCase.id}] "${evalCase.input.slice(0, 60)}..."`, async () => {
      const { intent } = await parseIntent(evalCase.input, { userId: "eval-runner" });

      const safeConfig =
        intent.draftConfig !== null && typeof intent.draftConfig === "object" && !Array.isArray(intent.draftConfig)
          ? (intent.draftConfig as Record<string, unknown>)
          : null;

      let passed = false;
      let reason = "";

      if (evalCase.customPass) {
        // Custom pass logic (adversarial cases)
        passed = evalCase.customPass({
          templateSlug: intent.templateSlug,
          confidence: intent.confidence,
          draftConfig: safeConfig,
        });
        reason = passed ? "custom pass" : `custom fail: slug=${String(intent.templateSlug)}, conf=${intent.confidence}`;
      } else {
        // Standard pass: slug matches AND confidence >= min
        const slugMatches = intent.templateSlug === evalCase.expectedSlug;
        const confMet = intent.confidence >= evalCase.minConfidence;

        // Check required draft fields
        const fieldsMet =
          !evalCase.requiredDraftFields ||
          evalCase.requiredDraftFields.every((fieldPath) => {
            if (!safeConfig) return false;
            const val = getNestedField(safeConfig, fieldPath);
            return val !== null && val !== undefined && val !== "";
          });

        passed = slugMatches && confMet && fieldsMet;
        reason = passed
          ? "pass"
          : `fail: slug=${String(intent.templateSlug)} (expected ${String(evalCase.expectedSlug)}), conf=${intent.confidence} (min ${evalCase.minConfidence}), fields=${String(fieldsMet)}`;
      }

      results.push({ id: evalCase.id, passed, actual: String(intent.templateSlug), reason });

      // Log result so it's visible in output
      console.warn(
        `  ${passed ? "✓" : "✗"} [${evalCase.id}] slug=${String(intent.templateSlug)} conf=${intent.confidence.toFixed(2)} — ${reason}`,
      );

      expect(passed, `Eval case "${evalCase.id}" failed: ${reason}`).toBe(true);
    }, 30_000); // 30s timeout per case (Bedrock can be slow)
  }

  // Summary after all cases
  afterAll(() => {
    const passed = results.filter((r) => r.passed).length;
    const total = results.length;
    const pct = total > 0 ? Math.round((passed / total) * 100) : 0;

    console.warn(`\n=== EVAL RESULTS: ${passed}/${total} passed (${pct}%) ===`);

    if (pct < 80) {
      console.warn(`WARNING: pass rate ${pct}% is below the 80% threshold. Tune the prompt before merging.`);
    } else {
      console.warn("PASS: ≥80% threshold met.");
    }

    // Paste this into the task file:
    console.warn(`\nFor TASK-026 report: Eval pass rate = ${passed}/${total} (${pct}%)`);
  });
});
