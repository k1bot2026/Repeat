---
id: TASK-002
title: Decide on and register domain
tier: 3
agent: founder
status: partial
estimated_hours: 2
created: 2026-05-17
deferred_on: 2026-05-17
partial_resolution: 2026-05-18  # PoC subdomain workaround; full naming decision still deferred to week 10
dependencies: []
files: []
roadmap_week: 10
priority: medium
---

# Task: Domain decision

> **Deferred 2026-05-17.** WHOIS check showed all `repeat.*` TLDs (`nl`/`com`/`app`/`io`/`eu`/`dev`) are registered, some since the 1980s. This widens the task beyond "pick a TLD" to "decide naming strategy" — either buy an aftermarket domain, accept a two-word variant (`getrepeat.*` etc.), or revisit the name itself. Founder decision: park this until product is closer to demo-ready (week 10 polish pass). Working name remains "Repeat" in code and docs in the meantime; impact of a later rename is limited if we keep brand strings out of code (use `t.app.title` consistently).

## Goal

Pick the primary domain for Repeat and register it.

## Options to evaluate

Check availability and decide between:

1. `repeat.app` — short, modern, .app TLD
2. `repeat.nl` — local relevance, NL-focused
3. `repeat.io` — tech-startup feel
4. `repeat.eu` — EU positioning
5. Alternative: a 2-word name if `repeat.*` is taken everywhere

## Considerations

- `.nl` may be free/cheap and signals local focus
- `.app` requires HTTPS (good security default, automatic via Caddy)
- Available variants on social: @repeat-app, @repeat-nl, etc.
- Trademark check (basic Google search at minimum)

## Action

1. Check availability on `tld-list.com` or similar
2. Check Dutch trademark register (BOIP)
3. Quick Google for naming conflicts
4. Register chosen domain at preferred registrar (TransIP, Cloudflare, etc.)
5. Update `CLAUDE.md`, `README.md`, all docs with chosen domain

## Definition of done

- [ ] Domain registered
- [ ] DNS configured (at least placeholder)
- [ ] Documented choice in `docs/02-architecture.md` decision log

## Partial resolution — 2026-05-18

For the PoC demo, founder will use **a subdomain on an existing personal/business domain** (specific subdomain TBD at deploy time — passed as env variable to TASK-028's Caddy config). No new registration needed for PoC.

The full naming-strategy decision (aftermarket purchase vs. two-word variant vs. rename) remains parked until week 10 polish pass. By then we have:
- Real user feedback from PoC demos that informs naming
- Concrete pricing of available aftermarket `repeat.*` domains
- Trademark check completed

### What this means for TASK-028 (deployment)
- Caddy config takes domain as variable: `DOMAIN=repeat.<founder-domain>.tld`
- DNS A-record setup is a founder action at deploy time (TASK-029 step)
- HTTPS via Let's Encrypt; subdomain works the same as apex
