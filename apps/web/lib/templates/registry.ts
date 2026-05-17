/**
 * Template registry — the single source of truth for all registered templates.
 *
 * Initially empty; TASK-018 will register the email-triage template here.
 *
 * Usage:
 *   import { templates } from "@/lib/templates/registry";
 *   const def = templates["email-triage"];
 *
 * Registration (by template tasks):
 *   import { templates } from "@/lib/templates/registry";
 *   templates["email-triage"] = emailTriageTemplate;
 *
 * The type is `Record<string, TemplateDefinition<unknown>>` so the registry
 * accepts templates of any config type.  Narrowing to a specific TConfig
 * happens in the template task itself, before registering.
 */

import { type TemplateDefinition } from "@/lib/templates/types";
import { emailTriageConfigSchema } from "@/lib/templates/email-triage/config-schema";
import { generateEmailTriageWorkflow } from "@/lib/templates/email-triage/generate";

// ---------------------------------------------------------------------------
// Registry value wrapper — uses `TemplateDefinition<never>` at the boundary
// to express that the runner treats configs as opaque `unknown`, while
// individual templates still type their generateWorkflow correctly.
//
// `TemplateDefinition<never>` works here because:
//   - configSchema: z.ZodType<never> is a supertype of z.ZodType<T> for any T
//     (Zod schemas are covariant on the output type at runtime usage).
//   - generateWorkflow: (config: never) => N8nWorkflow — any function type is
//     assignable to (config: never) => ... because `never` is a subtype of all.
//
// We use a plain `Record<string, TemplateDefinition<never>>` at the boundary
// so the runner can call safeParse(unknown) and generateWorkflow(unknown)
// without TypeScript complaining.
// ---------------------------------------------------------------------------

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyTemplateDefinition = TemplateDefinition<any>;

/**
 * Live registry of all available templates.
 * Key: template id string (e.g. "email-triage")
 * Value: TemplateDefinition<any> (narrowed to specific TConfig by each template)
 */
export const templates: Record<string, AnyTemplateDefinition> = {};

// ---------------------------------------------------------------------------
// Template registrations
// ---------------------------------------------------------------------------

templates["email-triage"] = {
  id: "email-triage",
  name: "E-mail triage",
  configSchema: emailTriageConfigSchema,
  generateWorkflow: generateEmailTriageWorkflow,
};
