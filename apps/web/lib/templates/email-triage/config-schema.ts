/**
 * Re-export of the email-triage config schema from the monorepo templates directory.
 *
 * The source of truth is `templates/email-triage/config-schema.ts`. This wrapper
 * exists so the schema is importable from within apps/web's TypeScript project
 * (where zod is available) without needing to add templates/ as a separate
 * tsconfig project or workspace package.
 *
 * All imports inside apps/web should use this path:
 *   import { emailTriageConfigSchema } from "@/lib/templates/email-triage/config-schema"
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Sub-schemas (mirrors templates/email-triage/config-schema.ts exactly)
// ---------------------------------------------------------------------------

const classificationExamplesSchema = z.object({
  urgent: z.array(z.string().min(1)).min(1).max(3),
  important: z.array(z.string().min(1)).min(1).max(3),
  noise: z.array(z.string().min(1)).min(1).max(3),
});

const notificationSchema = z
  .object({
    enabled: z.boolean(),
    type: z.enum(["email", "whatsapp"]),
    destination: z.string().min(1),
    only_urgent: z.boolean(),
  })
  .strict();

const summarySchema = z
  .object({
    enabled: z.boolean(),
    frequency: z.enum(["daily", "weekly"]),
    time: z.string().regex(/^\d{2}:\d{2}$/, "time must be HH:MM, e.g. '08:00'"),
    day_of_week: z.string().optional(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Root schema
// ---------------------------------------------------------------------------

export const emailTriageConfigSchema = z
  .object({
    mailbox: z.enum(["gmail", "outlook"]),
    account: z.string().min(1),
    classification_examples: classificationExamplesSchema,
    apply_labels: z.boolean(),
    archive_noise: z.boolean(),
    notification: notificationSchema.nullable(),
    summary: summarySchema.nullable(),
  })
  .strict();

export type EmailTriageConfig = z.infer<typeof emailTriageConfigSchema>;
