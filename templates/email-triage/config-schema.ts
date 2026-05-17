/**
 * Zod config schema for the email-triage template.
 *
 * Source of truth: docs/04-template-specs.md § Template 1 — Configurable fields.
 *
 * Rules:
 * - Strict mode: unknown keys are rejected.
 * - `notification` and `summary` are nullable (not optional) — absence is explicit null.
 * - `classification_examples` sub-arrays accept 1–3 strings each.
 * - `z.enum` for all union string fields.
 */

import { z } from "zod";

// ---------------------------------------------------------------------------
// Sub-schemas
// ---------------------------------------------------------------------------

const classificationExamplesSchema = z.object({
  /** 1-3 user-provided examples of what counts as urgent for them. */
  urgent: z.array(z.string().min(1)).min(1).max(3),
  /** 1-3 user-provided examples of what counts as important for them. */
  important: z.array(z.string().min(1)).min(1).max(3),
  /** 1-3 user-provided examples of what counts as noise for them. */
  noise: z.array(z.string().min(1)).min(1).max(3),
});

const notificationSchema = z
  .object({
    enabled: z.boolean(),
    /** Delivery channel. WhatsApp requires Twilio; falls back to email if unavailable. */
    type: z.enum(["email", "whatsapp"]),
    /** Email address or phone number (E.164 format for WhatsApp). */
    destination: z.string().min(1),
    /** When true, only urgent-classified emails trigger a notification. Default: true. */
    only_urgent: z.boolean(),
  })
  .strict();

const summarySchema = z
  .object({
    enabled: z.boolean(),
    frequency: z.enum(["daily", "weekly"]),
    /** Delivery time in HH:MM format (24-hour, local timezone of user). */
    time: z.string().regex(/^\d{2}:\d{2}$/, "time must be HH:MM, e.g. '08:00'"),
    /** Required when frequency is 'weekly'. ISO weekday name lowercase. */
    day_of_week: z.string().optional(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Root schema
// ---------------------------------------------------------------------------

export const emailTriageConfigSchema = z
  .object({
    /** OAuth provider the user connected their mailbox through. */
    mailbox: z.enum(["gmail", "outlook"]),
    /**
     * OAuth identifier for the connected account (e.g. "hans@drukkerijhans.nl").
     * Set automatically after OAuth flow completes — not typed by user.
     */
    account: z.string().min(1),
    /**
     * User-provided examples that teach the classification model
     * what is urgent, important, or noise for their specific context.
     */
    classification_examples: classificationExamplesSchema,
    /** When true, labels/folders are applied to classified emails. Default: true. */
    apply_labels: z.boolean(),
    /**
     * When true, emails classified as noise or spam are archived automatically.
     * User must explicitly opt in — default is false.
     */
    archive_noise: z.boolean(),
    /**
     * Notification settings. Null means notifications are disabled.
     * Treated as explicit null, not absent key — use nullable(), not optional().
     */
    notification: notificationSchema.nullable(),
    /**
     * Digest summary settings. Null means summaries are disabled.
     * Treated as explicit null, not absent key — use nullable(), not optional().
     */
    summary: summarySchema.nullable(),
  })
  .strict();

// ---------------------------------------------------------------------------
// Inferred TypeScript type
// ---------------------------------------------------------------------------

export type EmailTriageConfig = z.infer<typeof emailTriageConfigSchema>;
