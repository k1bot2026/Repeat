---
id: TASK-002
title: Decide on and register domain
tier: 3
agent: founder
status: ready
estimated_hours: 1
created: 2026-05-17
dependencies: []
files: []
roadmap_week: 1
priority: high
---

# Task: Domain decision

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
