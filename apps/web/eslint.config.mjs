/**
 * ESLint flat config for apps/web.
 * Minimal baseline — TASK-005 will add full TypeScript-eslint + react-hooks rules.
 *
 * next/core-web-vitals and next/typescript are loaded via next lint's built-in
 * support when using eslint-config-next.
 */

// eslint-disable-next-line import/no-anonymous-default-export
export default [
  {
    ignores: [".next/**", "node_modules/**", "out/**"],
  },
];
