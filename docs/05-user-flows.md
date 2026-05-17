# User Flows

> The journeys a user takes through Repeat. Used as design source for `app-engineer` and `ux-designer`.

## Reading guide

Each flow specifies:
- **Goal**: what the user accomplishes
- **Target time**: how long it should take
- **Entry**: where they come from
- **Steps**: screen-by-screen
- **Edge cases**: what could go wrong

## Flow 1: First-time signup → first activated automation

**Goal**: Brand new user goes from landing page to their first running automation.
**Target time**: Under 10 minutes (under 15 minutes acceptable).
**Entry**: Landing page (someone shared link or visited directly).

### Steps

#### 1. Landing page

**Header**: `Repeat — Automatiseer wat herhaalt. Zonder IT'er.`

**Sub**: `Voor lokale ondernemers die hun terugkerende werk willen laten regelen, zonder een IT'er nodig te hebben.`

**Hero illustration**: simple, friendly. Not a complex flowchart. Maybe icons of common tools (Gmail, Excel) with arrows.

**Below fold**: 3-4 example use cases as cards.
- "Inkomende facturen automatisch in je Excel."
- "Elke maandag een overzicht van wat er speelt."
- "Standaardvragen automatisch beantwoorden."
- "Belangrijke mails eruit gefilterd."

**CTA**: `[Probeer 14 dagen gratis →]`
**Secondary**: `[Hoe het werkt]` (link, not button)

#### 2. Signup screen

**Title**: "Maak een account"

**Options**:
- Email + password
- Sign in with Google
- Sign in with Microsoft

**Trust line**: "EU-gehost. Geen creditcard nodig."

**Footer**: Terms + Privacy links.

#### 3. Welcome screen (post-signup, before onboarding)

**Title**: "Welkom! Wat wil je automatiseren?"

**Body**:
```
Vertel ons in een paar woorden wat herhalend werk je weg wilt hebben.
Voorbeelden:

[Card] Mijn inkomende facturen wil ik automatisch in mijn Excel
[Card] Elke maandagochtend een overzicht van de week
[Card] Standaardvragen van klanten automatisch beantwoorden
[Card] Belangrijke mails apart van ruis
[Card] Anders — typ hieronder
```

**Input field** at bottom: large textarea — "Wat wil je laten regelen?"
**CTA**: `[Verder →]`

#### 4. Intent parsing (loading state, ~3-5 seconds)

**Title**: "Een momentje, we kijken wat het beste past..."
**Animation**: simple progress indicator
**Behind the scenes**: AI parses intent → matches template → returns confidence + draft config

#### 5. Template match confirmation

**Title**: "We denken dat dit past:"

**Card**: name + description of matched template
- e.g., "**Documenten naar spreadsheet** — Inkomende facturen verwerken we automatisch en zetten we in je Google Sheet of Excel."

**CTA**:
- `[Ja, ga verder →]` (primary)
- `[Nee, kies zelf]` (secondary — shows all 5 templates)

#### 6. Conversational configuration

This is a chat-like interface. Bot asks questions, user answers. 3-5 questions max per template.

**Layout**: Messages stack vertically. Bot messages left-aligned, user-input right-aligned.

**Example (docs-to-spreadsheet)**:

```
[Bot] Top! Eerst even waar de facturen vandaan komen. Krijg je ze
      meestal als bijlage in een e-mail, of staan ze in een map?
[Buttons] Via e-mail • In een map op Drive/OneDrive

[User clicks "Via e-mail"]

[Bot] Welke mailbox?
[Buttons] Gmail koppelen • Outlook koppelen

[User clicks Gmail → OAuth flow opens in new tab/popup]
[After OAuth: returns]

[Bot] Gekoppeld als hans@drukkerijhans.nl. Naar welk Sheet/Excel
      moet het?
[Buttons] Google Sheet kiezen • Excel Online kiezen

[User picks → file picker opens]

[Bot] Top. Welke gegevens uit de factuur wil je in het Sheet?
[Suggestions, checkable] Leverancier ✓ Datum ✓ Bedrag ✓ BTW ✓
                          Factuurnummer ✓ + Aanpassen

[User confirms]

[Bot] Klaar om aan te zetten? We draaien hem eerst eenmalig om te
      kijken of alles goed gaat.
[Buttons] Test eerst • Meteen aanzetten
```

#### 7. Test run (optional but recommended)

**Title**: "We proberen het eenmalig..."
**Animation**: progress indicator
**Result shown**: what the workflow did
  - "Gevonden: 3 facturen in je inbox van afgelopen 7 dagen"
  - "Verwerkt: Acme Metaal BV, €1.247,50 — Factuurdatum 12 mei"
  - "Toegevoegd aan Sheet 'Inkomende facturen 2026'"

**CTA**: `[Goed zo, zet hem aan →]` or `[Iets aanpassen]`

#### 8. Activated

**Title**: "Klaar. Vanaf nu loopt het automatisch."

**Body**: "Zodra er een nieuwe factuur in je inbox komt, regelen wij het. Je krijgt een mail als er iets niet duidelijk is."

**CTA**: `[Naar mijn dashboard →]`

#### 9. Dashboard (empty for first-time user, but with one automation)

**Title**: "Jouw automatiseringen"

**Cards**: list of automations.

```
┌─────────────────────────────────────────────────────────┐
│ 📄 Inkomende facturen → Google Sheet                    │
│ Actief • Laatste keer: vandaag 14:23 • 3 verwerkt       │
│                                  [Bekijken] [Pauzeren]  │
└─────────────────────────────────────────────────────────┘
```

**CTA bottom**: `[+ Nieuwe automatisering]`

### Edge cases for this flow

| Case | Handling |
|---|---|
| User types vague intent ("iets met mail") | AI asks clarifying question instead of guessing |
| OAuth pop-up blocked | Show clear "open this link in new tab" fallback |
| OAuth denied by user | Show "Geen probleem — kies een andere methode" + restart |
| Test run finds 0 items | "Geen voorbeelden gevonden. Wil je toch al aanzetten?" |
| User abandons mid-flow | Save draft, can resume from dashboard later |
| Browser refresh during flow | Restore state from server (saved as draft) |
| Slow network | Skeleton states for slow loads; never blank screens |

---

## Flow 2: Returning user creates 2nd+ automation

**Goal**: User who already has 1+ automations creates another.
**Target time**: Under 5 minutes (faster than first time — onboarding already known).
**Entry**: Dashboard → `[+ Nieuwe automatisering]`

### Difference from Flow 1

- Skip welcome screen
- Don't show all 5 templates by default — show same input field at top of dashboard
- Reuse existing OAuth connections where possible (e.g., already-connected Gmail)
- Show "Slimmer" suggestions based on previous automations

---

## Flow 3: Automation runs successfully (no user action)

This is the happy path of an automation that's already running.

```
1. Scheduled time / event trigger
2. n8n executes workflow
3. Workflow completes
4. n8n webhooks our app
5. Our app updates `runs` table
6. User sees: dashboard shows updated "last run" time + items processed
7. (No notification by default — only on errors)
```

User-visible: their work happens. Period. No interruption.

---

## Flow 4: Automation fails — graceful handling

**Goal**: User finds out, can fix it without panic.

### Steps

#### 1. Backend detects failure

n8n reports error → our app stores it → translates n8n error to user-friendly Dutch.

#### 2. Notification email (optional, default ON)

**Subject**: "Je automatisering '[name]' heeft een probleem"

**Body**:
```
Hoi [voornaam],

Je automatisering "[name]" werkte deze keer niet helemaal goed.

Het probleem: [user-friendly Dutch description]

Wat we hebben gedaan: [retry, gepauzeerd, etc.]

Wat jij kunt doen: [concrete action with link]

Bekijk in je dashboard: [link]

Groet,
Repeat
```

#### 3. Dashboard shows status

Card shows status: `⚠ Probleem` (orange, not red)
Click → detail view with the problem + action

#### 4. Action page

Title: clear what's wrong + what to do
Example: "Je Gmail-koppeling is verlopen"
Body: "Dit gebeurt af en toe als veiligheidsmaatregel."
CTA: `[Opnieuw verbinden]` (single button, primary action)

#### 5. After fix

"Bedankt! Je automatisering staat weer aan."

### Edge cases

- Multiple failures in quick succession: bundle into one email (don't spam)
- User doesn't fix for 7 days: gentle reminder email
- User doesn't fix for 30 days: pause automation, send "we paused this" email

---

## Flow 5: User pauses / deletes automation

### Pause

1. Dashboard → click automation → `[Pauzeren]`
2. Confirmation: "Weet je het zeker? Je kunt 'm later weer aanzetten."
3. Confirm → status changes to "Gepauzeerd"
4. Card on dashboard now shows pause icon + `[Hervatten]`

### Delete

1. Dashboard → automation detail → `[Verwijderen]` (in danger zone at bottom)
2. Confirmation modal: "Weet je het zeker? Dit kan niet ongedaan gemaakt."
3. Optional reason ("Waarom verwijder je het? — Optioneel" — for our learning)
4. Confirm → soft-delete in DB, deactivated in n8n
5. Toast: "Verwijderd. Geen rij meer op het dashboard."

---

## Flow 6: User reconnects expired OAuth

**Goal**: User reconnects Gmail/Outlook/etc. that has expired.
**Entry**: From error notification or dashboard prompt.

### Steps

1. Click `[Opnieuw verbinden]`
2. OAuth flow opens (popup or full-page redirect)
3. User authenticates
4. Return to app
5. "Verbonden! Je automatiseringen draaien weer."
6. (Behind scenes) n8n credentials updated, paused automations auto-resumed

### Edge cases

- User uses different account than original: warn "Dit is een ander account dan voorheen ([oude-email]). Doorgaan?"
- OAuth fails: clear error + retry button
- User cancels: return to error state, offer help

---

## Flow 7: Browse + activate a different template (mid-tenure)

**Goal**: User who's used Repeat for a while wants to try another template.
**Entry**: From dashboard → `[+ Nieuwe automatisering]` → `[Zelf kiezen uit voorbeelden]`

### Steps

1. Template gallery — 5 cards, each with:
   - Name + tagline
   - 1-line description
   - "Geschikt voor: [use case]"
   - `[Kies dit voorbeeld →]`

2. User picks → enter conversational config (Flow 1, step 6 onwards)

---

## Layouts and shared components

### Top navigation (authenticated)

- Left: "Repeat" wordmark (clickable → dashboard)
- Center: Tabs — "Automatiseringen" | "Verbindingen" | "Instellingen"
- Right: Avatar (user menu)

### Empty states

Every list/dashboard has an empty state:
- Friendly illustration (line art, not photo)
- Headline ("Nog geen automatiseringen.")
- Helper text ("Klik hieronder om je eerste te maken.")
- CTA button

### Loading states

- For data loads <300ms: nothing (no spinner)
- For 300-1000ms: skeleton placeholder
- For >1000ms: explicit loader with message ("Een momentje...")

### Error states

- Inline next to field for validation errors
- Toast for transient errors ("Even niet gelukt, probeer opnieuw.")
- Full-page only for catastrophic (auth failure, etc.)

### Modals / dialogs

- Use sparingly
- Always with explicit close (X) and cancel button
- Confirmation modals for destructive actions only

---

## Accessibility baseline (PoC minimum)

- All interactive elements keyboard-navigable
- Focus indicators visible (Tailwind default `focus:ring`)
- `<button>` for buttons, `<a>` for navigation (no clickable divs)
- Form labels associated correctly
- Color contrast ≥ 4.5:1 for normal text
- Headings hierarchical (h1 → h2 → h3)
- Images have meaningful alt text

Don't aim for WCAG AAA in PoC. AA-compatible is the target.

---

## Mobile considerations

PoC: works on mobile (responsive Tailwind), but optimized for desktop.

- Mobile breakpoint: ≥640px
- Tablet: ≥768px
- Desktop: ≥1024px

Mobile-specific:
- Hamburger menu instead of horizontal tabs
- Stacked layouts instead of side-by-side
- Larger touch targets (44×44px min)
- OAuth flows tested on mobile especially (often fail there)

---

## Future flows (post-PoC, design later)

- Team collaboration (multiple users per account)
- Notification preferences
- Billing / subscription management
- Audit log for user (who did what)
- Templates marketplace / sharing
- Workflow forking / customization beyond conversation
- API access for advanced users
