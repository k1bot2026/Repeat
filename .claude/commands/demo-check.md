---
description: Check what's missing for the next demo
allowed-tools: Read, Glob, Grep, Bash
---

# Demo Readiness Check

Quick assessment: is Repeat demo-able right now, and what's missing?

## Steps

### 1. Determine which demo

Based on current week (from `docs/06-12-week-roadmap.md`):
- Week 1-3: Internal demo only
- Week 4: Demo to founder's spouse / first friendly (Phase 1 milestone)
- Week 8: Demo to 2-3 external friendly users (Phase 2 milestone)
- Week 12: Demo to 5-10 external contacts (PoC milestone)

### 2. Check critical path

For the appropriate demo type, verify:

**Always**:
- [ ] App runs on production URL (not just localhost)
- [ ] Auth works (signup + login)
- [ ] No console errors in browser
- [ ] CI is green on main
- [ ] No critical blockers active

**Week 4+**:
- [ ] E-mailtriage template works end-to-end
- [ ] OAuth flows (Gmail or Outlook) work without manual intervention
- [ ] Onboarding flow completes in under 15 minutes
- [ ] Dashboard shows active automations

**Week 8+**:
- [ ] 3+ templates work
- [ ] Conversational config feels natural
- [ ] Error messages in Dutch (no English leaking through)
- [ ] At least one external user has gone through it

**Week 12+**:
- [ ] All 5 templates work
- [ ] Landing page polished
- [ ] Demo script written and tested
- [ ] Backup recording exists
- [ ] Onboarding under 10 minutes

### 3. Run the actual demo path

Mentally walk through:
1. Open landing page → sign up → describe intent → match → configure → activate → see it work

Identify each friction point. For PoC, friction is OK; outright breakage is not.

### 4. Report

```markdown
## Demo Readiness — Week N

**Target demo**: [type]

### ✅ Working
- [List what works confidently]

### ⚠️ Risky (works sometimes / needs care)
- [List with risk description]

### ❌ Broken / Missing
- [List with priority]

### 🎯 Top 3 fixes before demo
1. [Critical item]
2. [High-priority item]
3. [Should-fix item]

### Estimated work to demo-ready
[X hours / Y days]

### Recommendation
- **Ready to demo**: [if all critical ✅]
- **Demo with caveats**: [if some ⚠️ but core works]
- **Don't demo yet**: [if anything ❌ critical]
```

### 5. Action items

If not ready, create Tier 2 or Tier 3 tasks in backlog for the fixes. Prioritize by demo-impact.

## Edge cases

**If demo is tomorrow and not ready**: be ruthless. Suggest cutting feature set demo'd to what works. Better to demo 1 template flawlessly than 5 templates half-broken.

**If demo is far away but critical things missing**: flag to product-architect to assess if roadmap needs adjustment.
