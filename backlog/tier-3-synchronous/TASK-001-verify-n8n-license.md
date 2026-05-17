---
id: TASK-001
title: Verify n8n licensing for our embedded use
tier: 3
agent: founder
status: ready
estimated_hours: 2
created: 2026-05-17
dependencies: []
files: []
roadmap_week: 1
priority: critical
---

# Task: Verify n8n licensing

> 🚨 **CRITICAL pre-launch item.** Resolve in week 1.

## Goal

Get written confirmation that our use of n8n (self-hosted, abstracted behind our own UI, commercial SaaS post-PoC) is allowed under their Sustainable Use License, OR get clear path to Embedded License.

## Why this is Tier 3

Strategic decision with potential pivot impact. Cannot be delegated. Founder must engage personally with n8n.

## Action steps

1. Read `docs/research/n8n-licensing.md` thoroughly
2. Read n8n's actual license at https://github.com/n8n-io/n8n/blob/master/LICENSE.md
3. Read their FAQ at https://docs.n8n.io/sustainable-use-license/
4. Send the email drafted in `docs/research/n8n-licensing.md` (subject "Sustainable Use License — embedded use clarification") to licensing@n8n.io
5. Wait for response (typical 2-5 business days)
6. Document response in `docs/research/n8n-license-response.md`
7. Decide:
   - ✅ Standard SUL OK → mark this task done, continue building
   - ⚠️ Embedded license needed → get pricing, evaluate
   - ❌ Neither works → activate Plan B (alternative engine)

## Definition of done

- [ ] Email sent to n8n
- [ ] Response received and documented
- [ ] Decision recorded in `docs/02-architecture.md`
- [ ] `CLAUDE.md` "pre-launch items" updated
- [ ] If Plan B: roadmap re-estimated by product-architect

## Risk if not done

- Building 8 weeks of n8n integration only to find out we can't legally use it
- Existential risk to the product approach
