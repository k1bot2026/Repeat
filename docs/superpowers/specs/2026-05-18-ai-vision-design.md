# Repeat AI Vision — 18 mei 2026

> Strategisch ankerdocument voor het AI-vlak van Repeat. Niet een implementatie-spec; een lens waardoor toekomstige feature-beslissingen worden getoetst op passendheid binnen ons bredere AI-perspectief. Levensduur: revise quarterly tot Phase-3 voltooid is, dan jaarlijks.

**Status**: vastgesteld 2026-05-18 — Phase-1 in afronding (week 4 van 12).
**Eigenaar**: founder.
**Volgende revisie**: einde Phase-1 (week 4) of bij significant AI-richting wijziging.

---

## 1. Context — wie zijn we in het AI-landschap?

Repeat staat op het kruispunt van vier categorieën, en we zijn geen van vier:

| | Wat ze zijn | Wat ze niet doen |
|---|---|---|
| **ChatGPT / Claude.ai** | Algemene AI-chat | Geen automatisering (chat blijft chat) |
| **n8n / Make / Zapier** | Workflow-engines met AI-nodes | Vereisen technische gebruiker; AI is tool, geen begeleider |
| **Custom GPTs** | Persoonlijke AI-assistenten | Geen workflow-uitvoering, geen integraties met live data |
| **Zapier Central / Make AI** | Workflow-engines met AI-builder | Engelstalig, gericht op US SMB, geen Dutch-SME-domein |

Repeat = de **Nederlandse vertaler tussen plain Nederlands en uitvoerbare automatiseringen**. Niet onze AI-modellen onderscheiden ons — die kopen we van Anthropic via Bedrock. Onze edge zit in *specialisatie op de Nederlandse niet-technische ondernemer*: jargon ("bonnetjes", "factuurtjes", "ruis"), dialect, vertrouwen, EU-data, plain-Dutch errors, en de overtuiging dat een 55-jarige bakker zich nooit dom mag voelen.

Dat heeft consequenties voor onze AI-strategie. We bouwen geen nieuwe modellen, geen nieuwe workflow-engine. We **orkestreren** AI-capaciteiten van anderen tot een ervaring die voor onze doelgroep voelt alsof er een persoonlijke assistent meekijkt. Onze AI-keuzes worden gestuurd door drie principes:

1. **AI dat ze niet ziet** is meer waard dan AI dat ze actief moet aansturen.
2. **Output in plat Nederlands** is een hard requirement, geen feature.
3. **Fouten zijn momenten van waarde** — als AI uitlegt waarom iets stuk is en het oplost, is dat het verschil tussen "weer kapot" en "AI lost het op".

---

## 2. De vijf AI-surfaces

De plekken in de productervaring waar AI een rol speelt. Elke surface is een aparte productbeslissing met eigen risico's, eigen eval, eigen succes-metric.

### A. Begrijpen — *intent → template*

**Wat**: User typt in plat Nederlands wat ze willen; AI mapt dat op één van onze templates en vult de configuratie alvast in.
**Status**: ✅ TASK-026 — Sonnet 4.5, 21-case eval, target ≥80% pass-rate.
**Risico**: AI matcht confident verkeerd → user heeft slechte ervaring meteen na signup. Mitigatie: confidence-thresholds (0.5/0.7) + escape hatch naar template-lijst.
**Success-metric**: % users die het AI-voorstel accepteren zonder terug te gaan naar de catalog (target Phase-1: >60%).

### B. Configureren — *AI vult details in*

**Wat**: Tijdens setup vult AI de details in op basis van enkele user-voorbeelden — classificatie-categorieën, regelmatige afzenders, dagindeling.
**Status**: 🟡 Half — TASK-026 levert basis-prefill vanuit intent; geen progressieve suggesties tijdens het invullen.
**Risico**: User vertrouwt prefill blind en mist edge-cases. Mitigatie: laat user altijd reviewen vóór activeren (TASK-023 detail-page is de safe gate).
**Success-metric**: gemiddelde onboarding-tijd <15 min (huidige roadmap doel).

### C. Opereren — *AI legt fouten uit en stelt fixes voor*

**Wat**: Als een automatisering faalt, krijgt user niet alleen "kon de mail niet plaatsen" maar "Je Gmail-token is verlopen — AI denkt dat dit komt doordat je vorige week opnieuw bent ingelogd op je telefoon. Wil je nu opnieuw koppelen?" Inclusief one-click fix-actie.
**Status**: ❌ Niets. TASK-025 vertaalt foutcodes naar statische Dutch copy, maar het is geen AI-uitleg.
**Risico**: AI verzint redenen die niet kloppen → user verliest vertrouwen. Mitigatie: AI mag alleen uitleggen wanneer error-pattern bekend is uit corpus; anders default copy.
**Success-metric**: % gefaalde runs waarbij user binnen 24u zelf de fix uitvoert (vs support contact). Target ≥70%.

### D. Adapteren — *learning loop*

**Wat**: User corrigeert een AI-beslissing (markeert "ruis" als "belangrijk"). Het systeem onthoudt: deze afzender + dit onderwerp + deze user = belangrijk. Volgende keer beter. Geen herconfiguratie nodig.
**Status**: ❌ Niets. Classifier zendt user-voorbeelden in elke prompt, maar er is geen state.
**Risico**: D is technisch significant: data-model voor corrections, feedback-UI, training-data-flywheel, observability. En het is privacy-gevoelig (deze data is impliciete training-data per user). Mitigatie: per-user lokaal hou (Postgres rij per user), nooit cross-user aggregeren zonder expliciete toestemming.
**Success-metric**: percentage correctheid stijgt over tijd per user. Target maand 6: >5% nauwkeurigheidswinst tov week 1.

### E. Componeren — *AI bouwt nieuwe templates*

**Wat**: User wil iets dat niet matcht met de 5 templates. AI bouwt een nieuwe template-recipe (n8n JSON met juiste nodes, prompts, koppelingen). Wij valideren en activeren.
**Status**: ❌ Niets. Templates zijn vandaag statisch + handgemaakt.
**Risico**: Hoogste van alle vijf. n8n JSON is brittle, AI hallucineert nodes die niet bestaan, integraties krijgen verkeerde scopes, security-implicaties (extra OAuth-permissies). Mitigatie: niet generatief vóór Phase-2 voltooid; eerst echte gebruikers en hun gemiste use-cases observeren; misschien semi-generatief (AI stelt voor, mens approved).
**Success-metric**: post-PoC: ≥20% van actieve automatiseringen begint als AI-gegenereerd recipe (vs. uit catalog).

### Aparte categorie: *AI binnen onze outputs (AI inside templates)*

Een orthogonale categorie naast A-E: dit is geen UX-surface, maar AI-nodes die LEVEN binnen de n8n-workflow die wij genereren. Voorbeelden: de classifier inside email-triage (TASK-019, Haiku), de extractor inside invoice (Phase-2, Sonnet), de summarisator inside weekly-summary (Phase-2, Haiku), de FAQ-agent inside FAQ-responder (Phase-2, Sonnet). Status: ✅ classifier shipt; rest komt per template. Risico: model-keuze per stap matters (Haiku vs Sonnet — kosten vs accuracy trade-off). Success-metric: per-template eval-suite met ≥80% pass voor het Phase-2 template ships. Deze categorie wordt apart benoemd omdat de gebruiker er nooit direct mee interacteert — het is de motor onder de motorkap, geen UI.

---

## 3. De zesde surface: conversationele architect

A+B+E gefuseerd tot één multi-turn dialoog. In plaats van "AI matcht template → form invullen → activeren", wordt het: **AI gaat in gesprek over wat de gebruiker echt nodig heeft, en bouwt onderweg de automatisering**.

```
User:    Ik krijg veel klantvragen en het kost me een uur per dag.
AI:      Wat voor soort vragen vooral? Komen ze via mail, telefoon, WhatsApp?
User:    Mail, meestal over openingstijden en bestelstatus.
AI:      Hebben die antwoorden een vaste vorm of moet je echt per klant kijken?
User:    Openingstijden is altijd hetzelfde, bestelstatus moet ik echt opzoeken.
AI:      Ok, dan stel ik voor: een bot die mail leest, de "vaste antwoord"-vragen
         direct beantwoordt met jouw woorden, en de echte vragen doorzet naar
         jou met een samenvatting. Klinkt dat als wat je wil?
User:    Ja maar het moet wel klinken als ik schrijf, niet als een robot.
AI:      Klopt. Geef me drie voorbeelden van mails die je zelf hebt beantwoord
         de afgelopen week, dan train ik de toon daarop.
```

Verschil met laag A: laag A is single-shot, mapt op een **bestaand** template. De architect kan combineren, splitsen, een **nieuw** recipe maken, en kalibreren op samples die de user geeft.

**Waarom dit de "wow" is voorbij template-matching**: een Nederlandse bakker voelt dat hij wordt **begrepen**, niet gevraagd om uit een dropdown te kiezen. Het sluit de gap tussen "ik heb een vaag idee van wat ik wil" en "een werkende automatisering" zonder dat de user technisch wordt.

**Randvoorwaarden**:
- **Eval is moeilijker**: er is geen ground-truth template om tegen te matchen. We meten user-tevredenheid + behoud-na-7-dagen.
- **Fallback verplicht**: na 3 dialoog-rondes zonder voortgang, escape naar template-catalog.
- **Escape naar mens**: bij hoge complexiteit, "wil je dat een Repeat-medewerker meekijkt?" (post-PoC).
- **Eval framework moet bestaan vóór bouw**: anders bouwen we blind.

**Wanneer matcht vs. ontwerpt de AI**: heuristiek — als de top-template ≥0.7 confidence heeft, matchen (huidige flow); anders architect. Toolbox-architectuur, niet exclusief.

**Tijdshorizon**: niet vóór Phase-3, mogelijk post-PoC. Architect zonder D (learning) en E (template-gen) onderbouwing is niet stabiel.

---

## 4. Tijdshorizon roadmap

### Phase-1 (week 1-4) — *nu, in afronding*

- **A. Begrijpen**: ✅ shipt (TASK-026). Eval pass-rate ≥80% nog te bevestigen.
- **B. Configureren**: 🟡 basis-prefill vanuit intent. Geen progressieve suggesties.
- **B. AI inside outputs**: ✅ email-triage classifier (Haiku, TASK-019).
- Demo-gate: 5x foutloos signup → /welkom → activeren → run zien.

### Phase-2 (week 5-8) — *core product*

- **B verdiepen**: AI suggereert classificatie-categorieën tijdens setup op basis van laatste 50 mails.
- **C starten**: AI legt top-10 errors uit in plat Nederlands (combinatie van error-pattern + Sonnet uitleg, met fallback naar statische dictionary).
- **AI inside outputs**: invoice-extractie (Sonnet voor OCR-parsing van PDF/foto), weekly-summary (Haiku voor summarisatie).
- Eval framework live: per template een eval-suite, draaien voor elke prompt-wijziging.

### Phase-3 (week 9-12) — *demo-ready*

- **C polish**: AI-uitleg consistent en correct getest tegen real-world error patterns.
- **Observability**: dashboard met tokens/user/template/dag, latency p50/p95, fallback rates.
- **Prompt-management**: versie-controle op prompts, A/B framework, rollback-pad.
- **AI Act compliance check**: documenteer per surface de risicoklasse (zie sectie 5).
- Demo aan 5-10 friendly contacts.

### Post-PoC (maand 4-9)

- **D. Learning loop**: data-model voor corrections, feedback-UI in de detail-page, weekly aggregation per user. Niet cross-user.
- **E. Template-generation (semi)**: AI stelt nieuwe template-recipes voor → mens valideert vóór activeren.
- **Architect-prototype**: multi-turn dialoog voor de bovenste 5-10% complexe gevallen die buiten templates vallen.

### 2027+

- **E. Volledig generatief**: AI bouwt + valideert + activeert nieuwe templates zelfstandig (met sandboxing).
- **Architect productie**: vervangt single-shot intent matcher voor users die het prefereren.
- **Multimodaal**: voice input, image input (mogelijk).

---

## 5. Dependencies & infra

Cross-cutting infrastructuur waarvan elke surface afhankelijk is:

**Eval-framework**: per AI-surface een test-suite met ≥20 cases. Draait niet in standaard CI (te duur), wel manueel vóór prompt-wijzigingen en wekelijks geautomatiseerd. TASK-026 heeft de eerste set (intent-parser, 21 cases). Volgende: classifier (TASK-019), per nieuwe template.

**Token-cost observability**: per user per template per dag in pino logs, geaggregeerd in Grafana. Maakt het mogelijk om Haiku-vs-Sonnet routing-beslissingen evidence-based te nemen. Doel Phase-2: kost per actieve automatisering <€0.10/maand.

**Privacy / PII**: user-input bevat business-data. We **loggen nooit raw input/output**, alleen metadata (latency, tokens, decisie). Sonnet/Haiku via Bedrock Frankfurt (EU residency). Documenteren per surface welk type data wordt verzonden in `docs/08-compliance.md`.

**Prompt-management**: prompts leven nu als `.md` files in `prompts/`. Phase-3 verschuift naar DB-backed met versie-controle, A/B veld, en rollback-pad. Reden: wanneer we 6 surfaces hebben kan een prompt-wijziging cross-impact hebben.

**Feedback infra voor D**: event-log table `ai_feedback` met `(user_id, surface, ai_output, user_correction, timestamp)`. Per-user aggregation pipeline (cron, BullMQ). Niet cross-user — geen training-data flywheel zonder explicit consent.

**AI Act compliance** (zie sectie 7 voor de open vraag):
- A. Begrijpen — laag risico (text classification, herstelbaar door user)
- B. Configureren — laag risico (suggestie, user valideert)
- C. Opereren — laag risico (uitleg, geen besluit)
- D. Adapteren — middel risico (impliciete persoonlijke profilering — DPIA nodig)
- E. Componeren — hoog risico (autonome code-generatie met security-implicaties — extra review verplicht)

---

## 6. Non-goals

Wat we expliciet **niet** doen in dit vision-window:

- **Eigen modellen trainen of fine-tunen**. We zijn een orchestrator, niet een model-bedrijf.
- **Multimodaal** (voice, image-input, video). Tekst-only voor Phase-1 t/m Phase-3.
- **Multi-language**. Alleen Nederlands. Engels-voor-Belgen mogelijk in 2027 als data toelaat.
- **AI training op user data**. Bedrock-hosted modellen, geen klant-specifieke fine-tunes.
- **Eigen workflow-engine bouwen**. n8n blijft de motor.
- **Conversational config in Phase-1**. Form-MVP is bewust gekozen — multi-turn dialoog (de architect-surface in sectie 3) is verschoven naar post-PoC zodra eval-framework + D/E genoeg grond geven om er stabiel op te bouwen.
- **Cross-user learning**. D is per-user. Federated learning is niet binnen scope vóór 2027.
- **AI agents als losse subscription**. Architect en agents blijven embedded in automatiseringen, geen standalone product.

---

## 7. Open strategische vragen

Vragen waar we vandaag bewust geen antwoord op geven, maar die de roadmap kunnen herijken:

**Wanneer wordt surface C een apart product?** "AI legt fouten uit" kan groeien tot "AI is je standby-engineer voor automatiseringen". Wordt dat een aparte SKU (Repeat Plus) of blijft het altijd embedded in elke automatisering?

**Hoe verkopen we agents (architect-output) als ze er zijn?** Per agent een abonnement (€10/maand per agent)? Geïncludeerd in basis-prijs? Pay-per-use (kosten doorberekend)? Beïnvloedt onze pricing model voor 2027.

**Eval-pass-rate als kwaliteitsgate**: als we van 1 surface (A) naar 6 surfaces groeien, en elke eval ≥80% moet halen — wie bewaakt de cumulatieve regressie? Is dat een tier-1 task (cronjob) of een rol (DRI per surface)?

**AI Act risicoklasse drempel**: D + E samen kunnen ons over de "high-risk AI system" drempel duwen onder de AI Act. Strategische vraag: blijven we bewust beneden de drempel (= D blijft per-user-lokaal, E blijft mens-in-loop), of stappen we expliciet in de high-risk categorie met bijbehorende compliance-overhead?

**Token-cost upper bound voor PoC**: als kosten/automatisering >€1/maand wordt, valt de business case weg voor ons doelsegment. Wanneer prikken we het in en herzien we model-keuzes?

**Plat-Nederlands ceiling**: hoe goed wordt Sonnet/Haiku ooit in Brabants dialect, oudere zakelijke schrijfstijl, of de specifieke Nederlandse SME-jargon (BTW-aangifte, btw-nummer, kvk)? Wanneer wordt een Nederlandse fine-tune nodig — of nooit?

---

## Hoe dit document te gebruiken

- **Bij elke nieuwe AI-task**: check tegen sectie 2 (welke surface raak je?) en sectie 6 (raak je een non-goal?).
- **Bij scope-conflict**: refereer aan sectie 4 (zit het in de juiste phase?).
- **Bij prioriteringsdiscussie**: refereer aan sectie 1 (sluit het aan bij onze positionering?).
- **Bij quarterly review**: herzie sectie 7 (zijn de open vragen geëvolueerd?), sectie 4 (zit roadmap nog?).

Niet hoofd-document voor implementatie. Voor concrete tasks: dat blijft `backlog/tier-X/TASK-XXX.md` met deze vision-doc als kader.
