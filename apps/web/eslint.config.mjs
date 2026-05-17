/**
 * ESLint 9 flat config for apps/web.
 *
 * Plugins:
 *   - @typescript-eslint (no-any, no-ts-ignore, unused-vars)
 *   - eslint-plugin-react
 *   - eslint-plugin-react-hooks
 *   - @next/eslint-plugin-next
 *
 * Usage: pnpm --filter web lint  (or via root: pnpm lint)
 * DO NOT use `next lint` — deprecated in Next 16 and bypasses this config.
 */

// @ts-check

import tsPlugin from "@typescript-eslint/eslint-plugin";
import tsParser from "@typescript-eslint/parser";
import reactPlugin from "eslint-plugin-react";
import reactHooksPlugin from "eslint-plugin-react-hooks";
import nextPlugin from "@next/eslint-plugin-next";

/** @type {import("eslint").Linter.Config[]} */
const config = [
  // ── 1. Global ignores ──────────────────────────────────────────────────────
  {
    ignores: [".next/**", "node_modules/**", "out/**", "build/**", "dist/**", "coverage/**"],
  },

  // ── 2. TypeScript source files ─────────────────────────────────────────────
  {
    files: ["**/*.ts", "**/*.tsx"],
    languageOptions: {
      parser: tsParser,
      parserOptions: {
        ecmaVersion: "latest",
        sourceType: "module",
        ecmaFeatures: {
          jsx: true,
        },
        // Project-aware type-checking rules are intentionally skipped in PoC
        // (they require a tsconfig reference and slow down lint significantly).
        // Add `project: true` here when the team grows and lint speed is less critical.
      },
    },
    plugins: {
      "@typescript-eslint": tsPlugin,
      react: reactPlugin,
      "react-hooks": reactHooksPlugin,
      "@next/next": nextPlugin,
    },
    settings: {
      react: {
        version: "detect",
      },
    },
    rules: {
      // ── TypeScript: forbidden patterns (matches docs/03-tech-stack.md) ──────
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/ban-ts-comment": [
        "error",
        {
          "ts-ignore": true,
          "ts-nocheck": true,
          "ts-expect-error": "allow-with-description",
        },
      ],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      // Prefer `import type` for type-only imports (cleaner tree shaking)
      "@typescript-eslint/consistent-type-imports": [
        "error",
        { prefer: "type-imports", fixStyle: "inline-type-imports" },
      ],

      // Disable the base rule — @typescript-eslint version handles TS correctly
      "no-unused-vars": "off",

      // ── General quality ───────────────────────────────────────────────────
      "no-var": "error",
      "prefer-const": "error",
      eqeqeq: ["error", "always", { null: "ignore" }],
      "no-console": ["warn", { allow: ["warn", "error"] }],

      // ── React ─────────────────────────────────────────────────────────────
      "react/react-in-jsx-scope": "off", // Not needed with Next.js (React 17+ JSX transform)
      "react/prop-types": "off", // TypeScript covers this
      "react/display-name": "warn",
      "react/no-unescaped-entities": "error",
      "react/jsx-no-duplicate-props": "error",
      "react/jsx-no-undef": "error",

      // ── React Hooks ───────────────────────────────────────────────────────
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",

      // ── Next.js ───────────────────────────────────────────────────────────
      "@next/next/no-html-link-for-pages": "error",
      "@next/next/no-img-element": "error",
      "@next/next/no-sync-scripts": "error",
      "@next/next/no-duplicate-head": "error",
    },
  },

  // ── 3. Plain JS/MJS config files (eslint.config.mjs, postcss, etc.) ────────
  {
    files: ["**/*.mjs", "**/*.cjs", "**/*.js"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "module",
    },
    rules: {
      "no-var": "error",
      "prefer-const": "error",
    },
  },
];

export default config;
