# System Prompts

> Reusable system prompts shared across multiple AI calls.

## Purpose

Some prompts are shared across multiple use cases (e.g., the "personality" of the conversational interface, common style guidelines for Dutch output). Store them here as reusable blocks that other prompts can reference or include.

## Files (to be created during build)

- `repeat-personality.md` — Core voice and tone for the AI assistant (Dutch, friendly, professional, no jargon)
- `dutch-style-guide.md` — Writing rules for Dutch UI text (formal vs informal, sentence length, terminology)
- `safety-rules.md` — What the AI must never do (expose technical details, make up information, etc.)
- `output-format-rules.md` — General rules about JSON output, schema adherence, no markdown

## Pattern

Prompts elsewhere can reference these:

```markdown
# In prompts/intent-parsing/parse-user-request.md:

{{include: system-prompts/repeat-personality.md}}
{{include: system-prompts/dutch-style-guide.md}}

You are an intent parser for Repeat...
```

The build system or prompt loader resolves the includes at runtime.

## When to create files here

- A prompt instruction appears in 2+ other prompts
- A behavior rule should apply consistently across all AI calls
- A style guideline needs central management

Don't pre-populate. Create as needed during build.
