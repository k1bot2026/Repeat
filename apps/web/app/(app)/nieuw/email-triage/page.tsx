/**
 * Email-triage config form page — /nieuw/email-triage
 *
 * Server Component: fetches the user's active Gmail connection from DB,
 * then renders the <EmailTriageForm> client component with connection data.
 *
 * TASK-026 extension: reads optional ?prefill=<base64-json> query param.
 * The base64 payload is decoded and validated against a partial email-triage
 * config schema. On invalid/missing prefill, the form renders with defaults.
 * Raw prefill content is never logged (privacy).
 *
 * Auth is already validated by the parent (app)/layout.tsx.
 */

import type { Metadata } from "next";
import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { auth } from "@/lib/auth/server";
import { getActiveConnectionsByProvider } from "@/lib/db/queries/connections";
import { EmailTriageForm } from "@/components/automations/email-triage-form";
import { t } from "@/lib/i18n";
import { logger } from "@/lib/logger";

// Form field-array element type (mirrors react-hook-form field arrays in the form component)
type FieldArrayItem = { value: string };

export const metadata: Metadata = {
  title: `${t.emailTriageForm.pageTitle} — ${t.app.title}`,
};

// ---------------------------------------------------------------------------
// Prefill schema — partial email-triage config, safe subset for AI-sourced data
// ---------------------------------------------------------------------------

/**
 * The AI parser can only extract classification_examples reliably.
 * Limit the prefill to that field to prevent unexpected pre-filling of
 * sensitive fields like account or destination.
 *
 * Each example is mapped to the form's { value: string } field-array shape.
 */
const prefillSchema = z.object({
  classification_examples: z
    .object({
      urgent: z
        .array(z.string().min(1))
        .min(1)
        .max(3)
        .optional(),
      important: z
        .array(z.string().min(1))
        .min(1)
        .max(3)
        .optional(),
      noise: z
        .array(z.string().min(1))
        .min(1)
        .max(3)
        .optional(),
    })
    .optional(),
}).partial();

type PrefillData = z.infer<typeof prefillSchema>;

/**
 * The shape of partial form defaults that can be safely passed from the prefill.
 * Only classification_examples is pre-fillable via AI intent — all other form
 * fields remain at their defaults.
 */
type PrefillFormDefaults = {
  classification_examples?: {
    urgent?: FieldArrayItem[];
    important?: FieldArrayItem[];
    noise?: FieldArrayItem[];
  };
};

/**
 * Convert API-shaped prefill data (string arrays) to form-shaped defaultValues
 * ({ value: string }[] field-array format used by react-hook-form).
 */
function prefillToFormDefaults(prefill: PrefillData): PrefillFormDefaults {
  const examples = prefill.classification_examples;
  if (!examples) return {};

  const result: PrefillFormDefaults = { classification_examples: {} };

  if (examples.urgent?.length) {
    result.classification_examples!.urgent = examples.urgent.map((v) => ({ value: v }));
  }
  if (examples.important?.length) {
    result.classification_examples!.important = examples.important.map((v) => ({ value: v }));
  }
  if (examples.noise?.length) {
    result.classification_examples!.noise = examples.noise.map((v) => ({ value: v }));
  }

  return result;
}

/**
 * Safely decode and validate the ?prefill= query param.
 * Returns an empty object on any error — form shows defaults.
 */
function decodePrefill(raw: string): ReturnType<typeof prefillToFormDefaults> {
  try {
    // atob is available in the Node.js 18+ runtime used by Next.js
    const decoded = atob(decodeURIComponent(raw));
    const parsed: unknown = JSON.parse(decoded);
    const result = prefillSchema.safeParse(parsed);
    if (!result.success) {
      logger.warn({ issues: result.error.issues }, "email-triage page: invalid prefill discarded");
      return {};
    }
    return prefillToFormDefaults(result.data);
  } catch {
    logger.warn("email-triage page: failed to decode prefill param");
    return {};
  }
}

// ---------------------------------------------------------------------------
// Page component
// ---------------------------------------------------------------------------

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function EmailTriagePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const session = await auth.api.getSession({ headers: await headers() });

  // Guard (layout handles it, but keeps TS happy and acts as double-check)
  if (!session) {
    redirect("/inloggen");
  }

  // Fetch the user's active Gmail connections
  const gmailConnections = await getActiveConnectionsByProvider(
    session.user.id,
    "gmail",
  );

  // Use the most recently created active Gmail connection (first = most recent from DB)
  const gmailConnection = gmailConnections[0] ?? null;

  // Decode and validate optional prefill param (TASK-026)
  const params = await searchParams;
  const prefillParam = typeof params["prefill"] === "string" ? params["prefill"] : null;
  const prefillDefaultValues = prefillParam ? decodePrefill(prefillParam) : {};

  return (
    <div className="space-y-8">
      {/* Breadcrumb navigation */}
      <nav className="text-sm text-muted-foreground" aria-label="Broodkruimelpad">
        <Link href="/" className="hover:text-foreground transition-colors">
          {t.nav.automations}
        </Link>
        {" / "}
        <Link href="/nieuw" className="hover:text-foreground transition-colors">
          {t.templates.catalogTitle}
        </Link>
        {" / "}
        <span aria-current="page">{t.templates.email_triage.name}</span>
      </nav>

      {/* Page header */}
      <div className="space-y-2">
        <h1 className="text-2xl font-bold tracking-tight">
          {t.emailTriageForm.pageTitle}
        </h1>
        <p className="text-sm text-muted-foreground max-w-xl">
          {t.emailTriageForm.pageDescription}
        </p>
      </div>

      {/* Form */}
      <div className="max-w-2xl">
        <EmailTriageForm
          gmailConnection={gmailConnection}
          prefillDefaultValues={prefillDefaultValues}
        />
      </div>
    </div>
  );
}
