# n8n Licensing — Critical Pre-Launch Research

> ⚠️ **MUST RESOLVE BEFORE BUILDING TOO FAR.** Our business model depends on this.

## The question

Can we use n8n self-hosted as the workflow execution engine for a commercial SaaS product where users never interact with n8n's UI directly?

## n8n's license: Fair-Code (Sustainable Use License)

n8n uses the **Sustainable Use License**, which they describe as "fair-code." This is NOT open source in the OSI sense.

### Source-of-truth links

- Main license page: https://docs.n8n.io/sustainable-use-license/
- License text: https://github.com/n8n-io/n8n/blob/master/LICENSE.md
- FAQ: https://docs.n8n.io/sustainable-use-license/#frequently-asked-questions

### What's allowed

From n8n's documentation (as of last check — VERIFY in week 1):

✅ **Self-host for your own business** — using n8n to automate your own workflows is free
✅ **Self-host for internal company use** — running n8n inside your organization is fine
✅ **Use n8n to build products** — your end products can be sold; n8n just can't be the product
✅ **Modify n8n source code** for internal use
✅ **Embed n8n's API** in your own tools (with caveats below)

### What's NOT allowed

❌ **Selling n8n itself** — repackaging n8n as a hosted service
❌ **White-labeling n8n** — selling "your" workflow automation that's just n8n with a logo swap
❌ **Selling n8n's UI** — exposing n8n's editor to your paying customers as their primary interface

## Where Repeat falls

We need to be in the "use n8n to build products" category, not the "sell n8n itself" category.

**Our claim**:
- We're building a new product (Repeat) that solves a different problem (no-code automation for non-technical users)
- We use n8n as a back-end execution engine
- Users interact with OUR interface (conversational, template-based)
- Users never see n8n's UI, editor, terminology, or branding
- Our product offers significant additional value beyond n8n: AI intent parsing, template library, Dutch UX, abstraction layer

This **should** put us safely in the "use n8n to build products" category.

But we need to verify.

## Areas of ambiguity

There are gray areas in their FAQ. Specifically:

### Gray area 1: Multi-tenant hosting

n8n's license explicitly mentions "internal company use" as OK. But what about multi-tenant SaaS where each customer is a different company?

**Their FAQ states** (paraphrased):
> "Internal use" includes your customers, but only if n8n is used as part of your own service offering and not white-labeled.

This seems to confirm our use is OK, but the language is loose.

### Gray area 2: Hosting n8n on someone else's behalf

If we host n8n and a customer's workflows run on it: are we hosting it on our behalf (we run the SaaS), or on theirs (they pay for execution)?

Our interpretation: we host it on our behalf as part of OUR product offering. Customers don't host n8n; they use Repeat.

### Gray area 3: Embedded license

n8n does offer an **Embedded License** for cases that don't fit the standard SUL. From their site:
> "If you want to embed n8n into your own product offering, please contact us."

This is THE thing we should explore. Even if SUL technically covers us, getting their explicit OK in writing eliminates risk.

## Action plan (week 1 priority)

### Step 1: Read the actual license text

Don't rely on summaries. Read:
- `LICENSE.md` in n8n repo
- Full Sustainable Use License page on n8n docs

### Step 2: Read the FAQ thoroughly

Specifically the sections on:
- "Can I use n8n to build a product?"
- "What is white-labeling?"
- "When do I need the Embedded license?"

### Step 3: Reach out to n8n

Email: licensing@n8n.io (or sales@n8n.io — check current contact)

Draft message:

```
Subject: Sustainable Use License — embedded use clarification

Hello,

We're building a no-code automation product for non-technical small business
users in the Netherlands. We plan to use n8n self-hosted as the workflow
execution engine.

Key facts about our use:
- We host n8n ourselves on Hetzner (EU)
- End users never see n8n's UI, editor, or branding
- Users interact with our custom interface (conversational AI, template-based)
- We offer significant additional value: AI intent parsing, template library,
  Dutch-language UX, error translation, multi-tenant management
- Our product is sold to small Dutch businesses as a SaaS subscription
  (planning post-PoC)

We believe this falls under the Sustainable Use License since:
1. We're building a new product, not selling n8n
2. n8n is one component of our larger offering
3. We don't white-label n8n

We'd like to confirm this interpretation. Alternatively, we'd like to learn
about the Embedded License if that's more appropriate for our use case.

Could you help clarify? We can share more details about our product if
useful.

Thanks,
[Founder]
```

### Step 4: Document the response

Save n8n's reply in `compliance/n8n-license-confirmation.md` (or similar).

If they require Embedded License: get pricing, evaluate impact on our business model.

### Step 5: Plan B if needed

If the standard license doesn't cover us AND Embedded is too expensive:

**Alternative engines** to consider:
- **Temporal.io** — full workflow engine, OSS (MIT)
- **Inngest** — event-driven, generous free tier, OSS components
- **Trigger.dev** — TypeScript-native, OSS
- **Build our own** — last resort, 6+ months work

Building our own simple template-driven workflow runner is also an option (we don't need n8n's full feature set for our 5 templates).

## Estimated cost of Embedded License (if required)

n8n does NOT publish embedded license pricing publicly. Industry rumors suggest:
- Starting around $10k/year for small companies
- Scales with revenue/users
- Negotiable for startups

For PoC (no revenue): likely possible to negotiate free or near-free embedded license. Discuss when contacting them.

## Timeline

- **Week 1**: Email n8n
- **Week 2**: Follow up if no response, evaluate based on their reply
- **Week 3** (latest): Have written confirmation or Plan B decided

We should NOT have built far into the n8n integration before this is resolved.

## If everything is OK

Document in:
- `docs/02-architecture.md`: note "n8n license verified for our use [date]"
- `compliance/n8n-license-confirmation.md`: store the email exchange
- `CLAUDE.md`: remove the "pre-launch items" flag for this

## If Plan B is needed

Updates required:
- `docs/02-architecture.md`: new engine choice + rationale
- `docs/03-tech-stack.md`: replace n8n
- `docs/06-12-week-roadmap.md`: re-estimate weeks 2-4 with new engine
- `templates/`: rebuild template formats for new engine

## Other things to verify with n8n

Even if standard license is OK, ask:

- Are there limits on number of executions per month?
- Are there limits on number of workflows per instance?
- Will future versions remain under same license?
- What happens if they change licensing terms?
- Can we modify n8n source for our needs (e.g., add features)?
- Can we contribute back to n8n if we add useful features?

## Notes

- n8n is a German company (Berlin) — same legal jurisdiction as our hosting (DE)
- They've raised significant funding, so company is stable
- They have an enterprise tier with commercial licensing — Embedded fits there
- Active maintenance, frequent releases — good signs for dependency

## Decision

**Status**: ⚠️ PENDING — verify in week 1

**Risk level**: medium
- License is fair-code, not pure OSS, so some risk
- But our use case is common and they've reportedly approved similar setups
- Plan B exists if needed

**Owner**: founder (don't delegate this)

**Date to decide**: end of week 1

---

**Last updated**: 2026-05 (initial)
**Next review**: after n8n response received
