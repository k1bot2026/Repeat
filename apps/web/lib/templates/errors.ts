/**
 * Typed error classes for the Repeat template runner.
 *
 * All errors extend the built-in Error so they are catchable with
 * a plain `catch (err)` block or narrowed with `instanceof`.
 *
 * Base layer (runner):
 *   TemplateNotFoundError       — registry has no entry for templateId
 *   TemplateConfigInvalidError  — user-supplied config fails Zod parse
 *
 * Injection layer (credential-injection):
 *   TemplateError               — base class for injection-layer errors
 *   MissingConnectionError      — no active connection found for user + provider
 *   UnresolvedPlaceholderError  — {{...}} tokens remain after substitution
 *   NotImplementedError         — feature stub (e.g. Outlook folder injection)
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

// ---------------------------------------------------------------------------
// Injection-layer base
// ---------------------------------------------------------------------------

/**
 * Base class for errors thrown by the credential + label injection layer.
 * Callers can catch `TemplateError` to handle all injection failures uniformly.
 */
export class TemplateError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "TemplateError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// MissingConnectionError
// ---------------------------------------------------------------------------

/**
 * Thrown when no active OAuth connection is found for the user + provider
 * combination required to deploy the workflow.
 *
 * Recovery: prompt the user to re-connect the relevant account.
 */
export class MissingConnectionError extends TemplateError {
  readonly userId: string;
  readonly provider: string;

  constructor(userId: string, provider: string) {
    super(
      `No active connection found for user "${userId}" and provider "${provider}"`,
    );
    this.name = "MissingConnectionError";
    this.userId = userId;
    this.provider = provider;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// UnresolvedPlaceholderError
// ---------------------------------------------------------------------------

/**
 * Thrown when one or more `{{TOKEN}}` placeholders remain in the workflow JSON
 * after all substitution passes have completed.
 *
 * This is a defence-in-depth guard: if it fires it means the injection layer
 * has a bug (missed a token). Better to fail loud than POST broken JSON to n8n.
 *
 * `tokens` lists every unresolved token found (e.g. ["{{LABEL_URGENT_ID}}"]).
 */
export class UnresolvedPlaceholderError extends TemplateError {
  readonly tokens: string[];

  constructor(tokens: string[]) {
    super(
      `Unresolved placeholder(s) after injection: ${tokens.join(", ")}`,
    );
    this.name = "UnresolvedPlaceholderError";
    this.tokens = tokens;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

// ---------------------------------------------------------------------------
// NotImplementedError
// ---------------------------------------------------------------------------

/**
 * Thrown for code paths that are intentionally deferred to post-PoC.
 *
 * Used as an explicit stub so that unsupported features fail loudly rather
 * than silently leaving placeholders in the workflow JSON.
 *
 * Example: Outlook folder injection is out of scope for the PoC.
 */
export class NotImplementedError extends TemplateError {
  constructor(message: string) {
    super(`Not implemented: ${message}`);
    this.name = "NotImplementedError";
    Object.setPrototypeOf(this, new.target.prototype);
  }
}
