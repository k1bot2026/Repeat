---
id: EXAMPLE-T3
title: Decide on primary accent color (deep teal vs warm orange)
tier: 3
agent: ux-designer  # consults founder
status: example  # not 'ready' — this is an example
estimated_hours: 1
created: 2026-05-17
dependencies: []
files:
  - apps/web/tailwind.config.ts  # will be updated based on decision
  - apps/web/lib/i18n.ts          # n/a, but documenting decision somewhere
roadmap_week: 1
---

# Task: Decide on accent color

> ⚠️ EXAMPLE TASK — do not pick up. This shows the format for Tier 3 tasks.

## Goal

Pick the primary accent color used throughout the app: buttons, links, focus states, brand moments.

## Why this is Tier 3

This is a brand decision. Founder judgment + taste is required. Once decided, it cascades through all UI components. Can be Tier 1 to actually apply the choice — but the choice itself is Tier 3.

## Options

### Option A: Deep teal (`#0F766E`)
- Pros: feels professional, calm, trustworthy
- Cons: less distinctive, similar to many SaaS tools
- Mood: "we are reliable infrastructure"

### Option B: Warm orange (`#EA580C`)
- Pros: distinctive, energetic, warm, friendly
- Cons: might feel "consumer" not "professional"
- Mood: "we are approachable and human"

### Option C: Something else
- Suggest with rationale

## How to decide

Discussion with founder (this is the session content). Show:
- Mockup with each color applied to homepage hero
- Mockup with each color applied to button + form
- Mockup with each color applied to dashboard

Founder picks.

## Definition of done

- [ ] Color chosen + documented in `docs/03-tech-stack.md` (visual section)
- [ ] Tailwind config updated with the choice as `primary`
- [ ] Existing components using placeholder color: review pending (separate Tier 1 task)

## After this task

Create Tier 1 task: "Apply primary color across all existing components."
