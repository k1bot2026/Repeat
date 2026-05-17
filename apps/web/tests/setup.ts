/**
 * Vitest global setup file — runs after each test environment is initialised.
 *
 * @testing-library/jest-dom extends vitest's `expect` with DOM-specific matchers
 * like `toBeInTheDocument()`, `toBeDisabled()`, etc.
 *
 * We use vitest's `globals: true` mode so `expect` is available as a global
 * without explicit import. The setupFiles option runs this file in every
 * test environment (node + jsdom), which is fine — jest-dom matchers are
 * simply unused in node-environment tests.
 */

import { expect } from "vitest";
import * as matchers from "@testing-library/jest-dom/matchers";

// Extend vitest's expect with jest-dom matchers
expect.extend(matchers);
