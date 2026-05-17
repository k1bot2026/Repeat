"use client";

/**
 * EmailTriageForm — client component for /nieuw/email-triage
 *
 * Uses react-hook-form + Zod resolver with the existing emailTriageConfigSchema.
 * No schema duplication — validation rules live in one place.
 *
 * Props:
 *   gmailConnection — the active Gmail connection row (or null if none).
 *
 * On submit: POSTs to /api/automations, on success redirects to /automatisering/<id>.
 */

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm, useFieldArray, Controller } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { t } from "@/lib/i18n";
import type { EmailTriageConfig } from "@/lib/templates/email-triage/config-schema";
import { type Connection } from "@/lib/db/schema";

// ---------------------------------------------------------------------------
// Form schema — derived from the API schema.
// The API schema uses nullable() for notification + summary; for the form we
// use a flat shape with enabled booleans and convert on submit.
// ---------------------------------------------------------------------------

const formSchema = z.object({
  mailbox: z.enum(["gmail", "outlook"]),
  account: z.string().min(1, t.emailTriageForm.validation.exampleRequired),
  classification_examples: z.object({
    urgent: z
      .array(z.object({ value: z.string().min(1, t.emailTriageForm.validation.exampleRequired) }))
      .min(1, t.emailTriageForm.validation.exampleRequired)
      .max(3, t.emailTriageForm.validation.exampleTooMany),
    important: z
      .array(z.object({ value: z.string().min(1, t.emailTriageForm.validation.exampleRequired) }))
      .min(1, t.emailTriageForm.validation.exampleRequired)
      .max(3, t.emailTriageForm.validation.exampleTooMany),
    noise: z
      .array(z.object({ value: z.string().min(1, t.emailTriageForm.validation.exampleRequired) }))
      .min(1, t.emailTriageForm.validation.exampleRequired)
      .max(3, t.emailTriageForm.validation.exampleTooMany),
  }),
  archive_noise: z.boolean(),
  notification_enabled: z.boolean(),
  notification_type: z.enum(["email", "whatsapp"]),
  notification_destination: z.string(),
  notification_only_urgent: z.boolean(),
  summary_enabled: z.boolean(),
  summary_frequency: z.enum(["daily", "weekly"]),
  summary_time: z.string().regex(/^\d{2}:\d{2}$/, t.emailTriageForm.validation.timeFormat),
  summary_day_of_week: z.string().optional(),
});

type FormValues = z.infer<typeof formSchema>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Converts flat form values to the API config shape (EmailTriageConfig). */
function toApiConfig(values: FormValues): EmailTriageConfig {
  return {
    mailbox: values.mailbox,
    account: values.account,
    classification_examples: {
      urgent: values.classification_examples.urgent.map((ex) => ex.value),
      important: values.classification_examples.important.map((ex) => ex.value),
      noise: values.classification_examples.noise.map((ex) => ex.value),
    },
    apply_labels: true,
    archive_noise: values.archive_noise,
    notification: values.notification_enabled
      ? {
          enabled: true,
          type: values.notification_type,
          destination: values.notification_destination,
          only_urgent: values.notification_only_urgent,
        }
      : null,
    summary: values.summary_enabled
      ? {
          enabled: true,
          frequency: values.summary_frequency,
          time: values.summary_time,
          day_of_week:
            values.summary_frequency === "weekly"
              ? (values.summary_day_of_week ?? "monday")
              : undefined,
        }
      : null,
  };
}

/** Maps API error codes to Dutch messages. */
function mapApiError(code: string): string {
  if (code in t.automations.errors) {
    return t.automations.errors[code as keyof typeof t.automations.errors];
  }
  return t.automations.errors.generic;
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

type ExampleFieldArrayProps = {
  category: "urgent" | "important" | "noise";
  label: string;
  placeholder: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control: any; // react-hook-form Control — typed loosely to avoid excessive generics
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  register: any;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  errors: any;
};

function ExampleFieldArray({
  category,
  label,
  placeholder,
  control,
  register,
  errors,
}: ExampleFieldArrayProps) {
  const { fields, append, remove } = useFieldArray({
    control,
    name: `classification_examples.${category}`,
  });

  const categoryErrors = errors?.classification_examples?.[category];

  return (
    <div className="space-y-2">
      <Label className="font-medium">{label}</Label>
      {/* Array-level error (min/max) */}
      {categoryErrors && !Array.isArray(categoryErrors) && (
        <p role="alert" className="text-sm text-destructive">
          {String(categoryErrors.message ?? categoryErrors.root?.message ?? "")}
        </p>
      )}
      <div className="space-y-2">
        {fields.map((field, index) => (
          <div key={field.id} className="flex gap-2">
            <Input
              placeholder={placeholder}
              {...register(
                `classification_examples.${category}.${index}.value`,
              )}
              aria-invalid={
                Array.isArray(categoryErrors) &&
                categoryErrors[index]?.value
                  ? "true"
                  : "false"
              }
            />
            {fields.length > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => remove(index)}
                aria-label={t.emailTriageForm.fields.removeExample}
              >
                &times;
              </Button>
            )}
          </div>
        ))}
        {/* Per-field validation errors */}
        {Array.isArray(categoryErrors) &&
          categoryErrors.map(
            (err: { value?: { message?: string } } | undefined, i: number) =>
              err?.value?.message ? (
                <p key={i} role="alert" className="text-sm text-destructive">
                  {err.value.message}
                </p>
              ) : null,
          )}
      </div>
      {fields.length < 3 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => append({ value: "" })}
        >
          + {t.emailTriageForm.fields.addExample}
        </Button>
      )}
    </div>
  );
}

type CollapsibleSectionProps = {
  title: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
};

function CollapsibleSection({
  title,
  children,
  defaultOpen = false,
}: CollapsibleSectionProps) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <div className="rounded-lg border border-border">
      <button
        type="button"
        className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium hover:bg-accent transition-colors rounded-lg"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
      >
        <span>{title}</span>
        <span className="text-muted-foreground" aria-hidden="true">
          {open ? "▲" : "▼"}
        </span>
      </button>
      {open && <div className="border-t border-border px-4 py-4 space-y-4">{children}</div>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

type EmailTriageFormProps = {
  /** Active Gmail connection for the user, or null if not yet connected. */
  gmailConnection: Connection | null;
  /**
   * Optional partial default values from the AI intent parser prefill.
   * Only fields present here will be pre-filled; all others use form defaults.
   * Passed as query param ?prefill=<base64> on /nieuw/email-triage (TASK-026).
   *
   * Intentionally typed loosely as a deep partial to accommodate the prefill
   * schema (which only sets classification_examples sub-fields).
   */
  prefillDefaultValues?: {
    classification_examples?: {
      urgent?: { value: string }[];
      important?: { value: string }[];
      noise?: { value: string }[];
    };
  };
};

export function EmailTriageForm({ gmailConnection, prefillDefaultValues }: EmailTriageFormProps) {
  const router = useRouter();
  const [serverError, setServerError] = useState<string | null>(null);

  const isGmailConnected = gmailConnection !== null;

  const {
    register,
    handleSubmit,
    control,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      mailbox: "gmail",
      account: gmailConnection?.accountIdentifier ?? "",
      classification_examples: {
        urgent: [{ value: "" }],
        important: [{ value: "" }],
        noise: [{ value: "" }],
      },
      archive_noise: true,
      notification_enabled: false,
      notification_type: "email",
      notification_destination: "",
      notification_only_urgent: false,
      summary_enabled: false,
      summary_frequency: "daily",
      summary_time: "08:00",
      summary_day_of_week: "monday",
      // Merge in AI-parsed prefill values (only defined fields are overridden)
      ...prefillDefaultValues,
    },
  });

  const notificationEnabled = watch("notification_enabled");
  const summaryEnabled = watch("summary_enabled");
  const summaryFrequency = watch("summary_frequency");
  const notificationType = watch("notification_type");

  async function onSubmit(values: FormValues) {
    setServerError(null);

    const config = toApiConfig(values);
    const automationName = `${t.templates.email_triage.name} — ${values.account}`;

    let response: Response;
    try {
      response = await fetch("/api/automations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateSlug: "email-triage",
          name: automationName,
          config,
        }),
      });
    } catch {
      setServerError(t.errors.network);
      return;
    }

    if (response.status === 201) {
      const data = await response.json() as { automation: { id: string } };
      router.push(`/automatisering/${data.automation.id}`);
      return;
    }

    // Error response
    const errorData = await response.json() as {
      error?: { code?: string; message?: string };
    };
    const code = errorData.error?.code ?? "INTERNAL_ERROR";
    setServerError(mapApiError(code));
  }

  return (
    <form
      onSubmit={(e) => { void handleSubmit(onSubmit)(e); }}
      noValidate
      className="space-y-8"
    >
      {/* Gmail not connected callout */}
      {!isGmailConnected && (
        <div
          role="alert"
          className="rounded-lg border border-orange-200 bg-orange-50 p-4 space-y-2"
        >
          <p className="font-medium text-orange-900">
            {t.emailTriageForm.callout.noGmailTitle}
          </p>
          <p className="text-sm text-orange-700">
            {t.emailTriageForm.callout.noGmailDescription}
          </p>
          <a
            href="/api/oauth/gmail/start"
            className="inline-flex items-center rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 transition-colors"
          >
            {t.emailTriageForm.callout.noGmailButton}
          </a>
        </div>
      )}

      {/* Section: Mailbox */}
      <fieldset className="space-y-4" disabled={!isGmailConnected}>
        <legend className="text-base font-semibold">
          {t.emailTriageForm.sections.mailbox}
        </legend>

        {/* Mailbox provider */}
        <div className="space-y-2">
          <Label htmlFor="mailbox">{t.emailTriageForm.fields.mailbox}</Label>
          <select
            id="mailbox"
            className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
            {...register("mailbox")}
          >
            <option value="gmail">{t.emailTriageForm.fields.mailboxGmail}</option>
            <option value="outlook" disabled>
              {t.emailTriageForm.fields.mailboxOutlook}
            </option>
          </select>
        </div>

        {/* Connected account */}
        <div className="space-y-2">
          <Label>{t.emailTriageForm.fields.account}</Label>
          {isGmailConnected ? (
            <p className="text-sm font-medium text-foreground">
              {gmailConnection.accountIdentifier}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              {t.emailTriageForm.fields.accountNotConnected}
            </p>
          )}
          {/* Hidden input carries the account value */}
          <input type="hidden" {...register("account")} />
          {errors.account && (
            <p role="alert" className="text-sm text-destructive">
              {errors.account.message}
            </p>
          )}
        </div>
      </fieldset>

      {/* Section: Classification examples */}
      <fieldset className="space-y-4" disabled={!isGmailConnected}>
        <legend className="text-base font-semibold">
          {t.emailTriageForm.sections.examples}
        </legend>
        <p className="text-sm text-muted-foreground">
          {t.emailTriageForm.sections.examplesHint}
        </p>

        <ExampleFieldArray
          category="urgent"
          label={t.emailTriageForm.fields.examplesUrgent}
          placeholder={t.emailTriageForm.fields.examplesUrgentPlaceholder}
          control={control}
          register={register}
          errors={errors}
        />
        <ExampleFieldArray
          category="important"
          label={t.emailTriageForm.fields.examplesImportant}
          placeholder={t.emailTriageForm.fields.examplesImportantPlaceholder}
          control={control}
          register={register}
          errors={errors}
        />
        <ExampleFieldArray
          category="noise"
          label={t.emailTriageForm.fields.examplesNoise}
          placeholder={t.emailTriageForm.fields.examplesNoisePlaceholder}
          control={control}
          register={register}
          errors={errors}
        />
      </fieldset>

      {/* Section: Archive noise */}
      <fieldset className="space-y-3" disabled={!isGmailConnected}>
        <legend className="text-base font-semibold">
          {t.emailTriageForm.sections.archiveNoise}
        </legend>
        <div className="flex items-start gap-3">
          <input
            id="archive_noise"
            type="checkbox"
            className="mt-0.5 h-4 w-4 rounded border-input accent-primary"
            {...register("archive_noise")}
          />
          <div>
            <Label htmlFor="archive_noise" className="font-normal cursor-pointer">
              {t.emailTriageForm.fields.archiveNoise}
            </Label>
            <p className="text-xs text-muted-foreground mt-0.5">
              {t.emailTriageForm.fields.archiveNoiseDescription}
            </p>
          </div>
        </div>
      </fieldset>

      {/* Section: Notifications (collapsible) */}
      <fieldset disabled={!isGmailConnected}>
        <CollapsibleSection title={t.emailTriageForm.sections.notification}>
          <div className="flex items-center gap-3">
            <input
              id="notification_enabled"
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...register("notification_enabled")}
            />
            <Label htmlFor="notification_enabled" className="font-normal cursor-pointer">
              {t.emailTriageForm.fields.notificationEnabled}
            </Label>
          </div>

          {notificationEnabled && (
            <div className="space-y-4 pt-2">
              {/* Type */}
              <div className="space-y-2">
                <Label htmlFor="notification_type">
                  {t.emailTriageForm.fields.notificationType}
                </Label>
                <select
                  id="notification_type"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                  {...register("notification_type")}
                >
                  <option value="email">
                    {t.emailTriageForm.fields.notificationTypeEmail}
                  </option>
                  <option value="whatsapp">
                    {t.emailTriageForm.fields.notificationTypeWhatsapp}
                  </option>
                </select>
              </div>

              {/* Destination */}
              <div className="space-y-2">
                <Label htmlFor="notification_destination">
                  {t.emailTriageForm.fields.notificationDestination}
                </Label>
                <Input
                  id="notification_destination"
                  type={notificationType === "email" ? "email" : "tel"}
                  placeholder={
                    notificationType === "email"
                      ? t.emailTriageForm.fields.notificationDestinationPlaceholderEmail
                      : t.emailTriageForm.fields.notificationDestinationPlaceholderWhatsapp
                  }
                  {...register("notification_destination")}
                />
                {errors.notification_destination && (
                  <p role="alert" className="text-sm text-destructive">
                    {errors.notification_destination.message}
                  </p>
                )}
              </div>

              {/* Only urgent */}
              <div className="flex items-center gap-3">
                <input
                  id="notification_only_urgent"
                  type="checkbox"
                  className="h-4 w-4 rounded border-input accent-primary"
                  {...register("notification_only_urgent")}
                />
                <Label
                  htmlFor="notification_only_urgent"
                  className="font-normal cursor-pointer"
                >
                  {t.emailTriageForm.fields.notificationOnlyUrgent}
                </Label>
              </div>
            </div>
          )}
        </CollapsibleSection>
      </fieldset>

      {/* Section: Summary (collapsible) */}
      <fieldset disabled={!isGmailConnected}>
        <CollapsibleSection title={t.emailTriageForm.sections.summary}>
          <div className="flex items-center gap-3">
            <input
              id="summary_enabled"
              type="checkbox"
              className="h-4 w-4 rounded border-input accent-primary"
              {...register("summary_enabled")}
            />
            <Label htmlFor="summary_enabled" className="font-normal cursor-pointer">
              {t.emailTriageForm.fields.summaryEnabled}
            </Label>
          </div>

          {summaryEnabled && (
            <div className="space-y-4 pt-2">
              {/* Frequency */}
              <div className="space-y-2">
                <Label htmlFor="summary_frequency">
                  {t.emailTriageForm.fields.summaryFrequency}
                </Label>
                <select
                  id="summary_frequency"
                  className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                  {...register("summary_frequency")}
                >
                  <option value="daily">
                    {t.emailTriageForm.fields.summaryFrequencyDaily}
                  </option>
                  <option value="weekly">
                    {t.emailTriageForm.fields.summaryFrequencyWeekly}
                  </option>
                </select>
              </div>

              {/* Time */}
              <div className="space-y-2">
                <Label htmlFor="summary_time">
                  {t.emailTriageForm.fields.summaryTime}
                </Label>
                <Controller
                  name="summary_time"
                  control={control}
                  render={({ field }) => (
                    <Input
                      id="summary_time"
                      type="time"
                      aria-invalid={errors.summary_time ? "true" : "false"}
                      {...field}
                    />
                  )}
                />
                {errors.summary_time && (
                  <p role="alert" className="text-sm text-destructive">
                    {errors.summary_time.message}
                  </p>
                )}
              </div>

              {/* Day of week — only visible when frequency is weekly */}
              {summaryFrequency === "weekly" && (
                <div className="space-y-2">
                  <Label htmlFor="summary_day_of_week">
                    {t.emailTriageForm.fields.summaryDayOfWeek}
                  </Label>
                  <select
                    id="summary_day_of_week"
                    className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:opacity-50"
                    {...register("summary_day_of_week")}
                  >
                    <option value="monday">{t.emailTriageForm.fields.summaryDayMonday}</option>
                    <option value="tuesday">{t.emailTriageForm.fields.summaryDayTuesday}</option>
                    <option value="wednesday">{t.emailTriageForm.fields.summaryDayWednesday}</option>
                    <option value="thursday">{t.emailTriageForm.fields.summaryDayThursday}</option>
                    <option value="friday">{t.emailTriageForm.fields.summaryDayFriday}</option>
                    <option value="saturday">{t.emailTriageForm.fields.summaryDaySaturday}</option>
                    <option value="sunday">{t.emailTriageForm.fields.summaryDaySunday}</option>
                  </select>
                </div>
              )}
            </div>
          )}
        </CollapsibleSection>
      </fieldset>

      {/* Server error */}
      {serverError && (
        <p
          role="alert"
          className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive"
        >
          {serverError}
        </p>
      )}

      {/* Submit */}
      <Button
        type="submit"
        className="w-full sm:w-auto"
        disabled={isSubmitting || !isGmailConnected}
      >
        {isSubmitting
          ? t.emailTriageForm.submitting
          : t.emailTriageForm.submit}
      </Button>
    </form>
  );
}
