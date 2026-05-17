---
id: TASK-018
title: Email-triage n8n workflow JSON template + generator
tier: 2
agent: automation-engineer
status: done
estimated_hours: 3
actual_hours: 0.3  # ~9 min agent + ~2 min review
created: 2026-05-17
completed: 2026-05-17
dependencies: [TASK-015, TASK-017]
files:
  - templates/email-triage/template.json
  - templates/email-triage/generate.ts  # re-export shim
  - apps/web/lib/templates/email-triage/generate.ts  # real impl
  - apps/web/lib/templates/email-triage/config-schema.ts  # duplicated from templates/ (zod resolution)
  - apps/web/lib/templates/registry.ts  # adds email-triage entry
  - apps/web/tsconfig.json  # @templates/* alias
  - apps/web/vitest.config.ts  # same alias
  - apps/web/next.config.ts  # same alias
  - apps/web/tests/templates/email-triage.test.ts
roadmap_week: 3
priority: high
---

# Task: Email-triage n8n workflow JSON + generator

## Completion notes — 2026-05-17

- **Isolation check WORKED**: 4th confirmation since mitigation hardened.
- Merged --no-ff after TASK-012 had moved main past the worktree base. No conflicts (file-disjoint).
- Review verdict: **APPROVE WITH NOTES**. 31 new tests (134 total). All 6 judgment calls SOUND per review-agent.

### 3 follow-ups captured (not blocking)

1. **Config-schema duplication**: `templates/email-triage/config-schema.ts` (TASK-017) + `apps/web/lib/templates/email-triage/config-schema.ts` (TASK-018 mirror). Reason: zod moduleResolution can't resolve cross-workspace without pnpm package boundary. Add cross-ref comments to both files; long-term: make templates/ a proper pnpm package.
2. **Pipe-delimited classification examples**: HTTP body uses `example1 | example2 | example3` joined format because JSON-in-JSON substitution doesn't work. Fragile if user examples contain ` | `. TASK-019 spec must document the recovery split. Better alternative: stringified JSON in a separate field.
3. **Credential injection layer needed (HARD pre-launch dep)**: `{{GMAIL_CREDENTIAL_ID}}`, `{{LABEL_*_ID}}`, etc. are intentionally NOT substituted by the generator — a future task fills them before posting to n8n. **No backlog task exists yet.** Recommended: new TASK-020 Tier 2 ~3u. Without this, workflows can't actually activate in n8n.

### Other notes

- n8n node typeVersions pinned (Gmail trigger v1, Gmail action v2, HTTP Request v4, Switch v3, Schedule v1, Outlook trigger v1, Outlook action v2). Re-evaluate at n8n container upgrade time.
- `@templates/*` alias added to tsconfig + vitest + next.config — verified consistent across all three.
