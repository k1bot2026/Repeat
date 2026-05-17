/**
 * Typed error classes for the Repeat template runner.
 *
 * Both errors extend the built-in Error so they are catchable with
 * a plain `catch (err)` block or narrowed with `instanceof`.
 *
 * TemplateNotFoundError  — thrown when the registry has no entry for templateId
 * TemplateConfigInvalidError — thrown when user-supplied config fails Zod parse
 */

import { type z } from "zod";

// ---------------------------------------------------------------------------
// TemplateNotFoundError
// ---------------------------------------------------------------------------

/**
 * Thrown when `createAutomation` receives a `templateId` that is not
 * registered in the template registry.
 *
 * Recovery: check the templateId or add the template to the registry.
 */
export class TemplateNotFoundError extends Error {
  readonly templateId: string;

  constructor(templateId: string) {
    super(`Template not found: "${templateId}"`);
    this.name = "TemplateNotFoundError";
    this.templateId = templateId;
    // Maintain proper prototype chain in transpiled code.
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// TemplateConfigInvalidError
// ---------------------------------------------------------------------------

/**
 * Thrown when user-supplied config fails Zod schema validation for a template.
 *
 * Wraps the Zod error so callers can inspect specific field issues.
 */
export class TemplateConfigInvalidError extends Error {
  readonly templateId: string;
  readonly zodError: z.ZodError;

  constructor(templateId: string, zodError: z.ZodError) {
    super(
      `Invalid config for template "${templateId}": ${zodError.message}`,
    );
    this.name = "TemplateConfigInvalidError";
    this.templateId = templateId;
    this.zodError = zodError;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
