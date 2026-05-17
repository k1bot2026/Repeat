/**
 * Email-triage workflow generator — re-export shim.
 *
 * The implementation lives at apps/web/lib/templates/email-triage/generate.ts
 * so it can resolve imports from the apps/web module tree (Zod, N8nWorkflow types,
 * etc.) without needing a separate tsconfig or package for the templates directory.
 *
 * This file exists so the canonical path `templates/email-triage/generate.ts`
 * is defined in the spec and discoverable. The registry and tests import from
 * `@/lib/templates/email-triage/generate` (apps/web-rooted alias).
 *
 * DO NOT add logic here. Keep it as a pure re-export.
 */

export { generateEmailTriageWorkflow } from "../../../apps/web/lib/templates/email-triage/generate";
