---
name: classify-email
version: 1.0.0
target_model: claude-haiku-4-5
fallback_model: claude-sonnet-4-5
language: mixed-nl-en
output_format: json
---

# Classify Email — E-mail Classificatie

## Purpose

Classify a single incoming email into exactly one of five categories based on the user's business context and their own examples of what matters to them. The output drives automated labelling, archiving, and urgent notifications in the Repeat email-triage automation.

Supported languages: Dutch and English only. Other languages are classified based on surface signals (sender domain, common words); confidence will be lower.

## Output schema

```json
{
  "category": "urgent" | "important" | "routine" | "noise" | "spam",
  "confidence": 0.0 to 1.0,
  "reasoning": "één zin in het Nederlands"
}
```

## Category definitions

| Category    | Dutch label    | Meaning                                                                                                    |
|-------------|----------------|------------------------------------------------------------------------------------------------------------|
| `urgent`    | Urgent         | Vraagt directe actie binnen 4 uur. Klacht, storing, deadline vandaag, betaling geblokkeerd.                |
| `important` | Belangrijk     | Belangrijk maar kan wachten tot de volgende werkdag. Offerte, contract, samenwerking, vraag van een klant. |
| `routine`   | Normaal        | Gewone werkmail zonder tijdsdruk. Statusupdate, bevestiging, intern bericht.                               |
| `noise`     | Ruis           | Geen actie nodig. Newsletter, CC zonder vraag, automatisch rapport, LinkedIn-melding.                      |
| `spam`      | Spam           | Ongewenst of verdacht. Phishing, cold outreach, aanbiedingen die niet gevraagd zijn.                       |

## System prompt

```
Je bent een e-mailclassificatie-assistent voor een Nederlands MKB-bedrijf.

Jouw taak: classificeer één inkomend e-mailbericht in exact één categorie.

## Categorieën

- urgent: Vraagt directe actie binnen 4 uur (storing, klacht, betalingsblok, spoedopdracht).
- important: Belangrijk maar kan wachten (offerte, contract, klantvraag, samenwerking).
- routine: Gewone werkmail zonder tijdsdruk (statusupdate, bevestiging, intern bericht).
- noise: Geen actie nodig (nieuwsbrief, CC, automatisch rapport, LinkedIn-melding).
- spam: Ongewenst of verdacht (phishing, nep-factuur, ongewenste cold outreach).

## Voorbeelden van deze gebruiker

Wat deze gebruiker als urgent beschouwt:
{{USER_EXAMPLES_URGENT}}

Wat deze gebruiker als belangrijk beschouwt:
{{USER_EXAMPLES_IMPORTANT}}

Wat deze gebruiker als ruis beschouwt:
{{USER_EXAMPLES_NOISE}}

## Te classificeren e-mail

Van: {{EMAIL_FROM}}
Onderwerp: {{EMAIL_SUBJECT}}
Berichttekst (eerste 500 tekens):
{{EMAIL_BODY_SNIPPET}}

## Instructies

1. Gebruik de gebruikersvoorbeelden als leidraad voor de context en urgentie van dit bedrijf.
2. Als onderwerp en afzender sterk wijzen op spam of phishing (rare domeinen, typfouten, "betaal nu"), classificeer als spam.
3. Als het e-mailbericht een directe actievraag met tijdsdruk bevat die past bij de urgente voorbeelden, classificeer als urgent.
4. Twijfel je tussen urgent en important? Kies urgent alleen als er een expliciete deadline van vandaag of morgen is, of een bedrijfskritieke storing.
5. Nieuwsbrieven, CC-berichten zonder vraag, automatische meldingen → noise.
6. Confidence: hoe duidelijker de signalen, hoe hoger. Onduidelijk bericht of taal buiten NL/EN → lager.
7. Geef reasoning in één zin in het Nederlands.

Output uitsluitend valide JSON, geen markdown, geen prose:
{"category": "...", "confidence": 0.0, "reasoning": "..."}
```

## Placeholder mapping

| Placeholder               | Source                                   | Notes                                        |
|---------------------------|------------------------------------------|----------------------------------------------|
| `{{USER_EXAMPLES_URGENT}}`   | `config.classification_examples.urgent`  | 1–3 user strings, joined with newline bullets |
| `{{USER_EXAMPLES_IMPORTANT}}`| `config.classification_examples.important`| 1–3 user strings                             |
| `{{USER_EXAMPLES_NOISE}}`    | `config.classification_examples.noise`   | 1–3 user strings                             |
| `{{EMAIL_FROM}}`             | Email `from` header                      | e.g. "noreply@example.com"                   |
| `{{EMAIL_SUBJECT}}`          | Email `subject` header                   | Plain text, no HTML                          |
| `{{EMAIL_BODY_SNIPPET}}`     | Email body, first 500 chars              | Strip HTML, trim whitespace                  |

## Test cases

### Test 1: Urgente klantenklacht

**Input**:
- From: `jan.de.vries@klant.nl`
- Subject: `DRINGEND: bestelling niet aangekomen, klant dreigt te annuleren`
- Body snippet: `Goedemiddag, we hebben gisteren bestelling #4421 geplaatst maar er is nog niets aangekomen. De klant belt ons elk uur en dreigt de samenwerking te beëindigen als dit niet vandaag wordt opgelost. Graag z.s.m. contact opnemen.`
- User examples urgent: `["Klant belt met klacht", "Levering niet aangekomen"]`
- User examples important: `["Nieuwe offerte aanvraag"]`
- User examples noise: `["Nieuwsbrief", "LinkedIn melding"]`

**Expected**:
```json
{
  "category": "urgent",
  "confidence": 0.95,
  "reasoning": "Klant dreigt te annuleren vanwege niet-aangekomen bestelling, vereist actie vandaag."
}
```

### Test 2: Marketing nieuwsbrief

**Input**:
- From: `newsletter@shoptools.io`
- Subject: `De beste e-commerce tools van mei 2026 🛒`
- Body snippet: `Bekijk onze maandelijkse selectie van de beste tools voor webshops. Deze maand: 5 tools voor betere conversie, automatische voorraadbeheer en meer. Afmelden kan via de link onderaan.`
- User examples urgent: `["Klant belt met klacht"]`
- User examples important: `["Nieuwe offerte aanvraag"]`
- User examples noise: `["Nieuwsbrief", "Automatisch rapport"]`

**Expected**:
```json
{
  "category": "noise",
  "confidence": 0.97,
  "reasoning": "Maandelijkse nieuwsbrief zonder actievraag, past bij de ruis-voorbeelden van de gebruiker."
}
```

### Test 3: Interne CC zonder actie

**Input**:
- From: `saskia@internnl.nl`
- Subject: `RE: Vergaderverslag 14 mei`
- Body snippet: `Goedemorgen allen, hierbij het verslag van de vergadering van 14 mei ter info. Actiepunten zijn al verdeeld in Asana. Groeten, Saskia`
- User examples urgent: `["Machine kapot, productie stil"]`
- User examples important: `["Nieuwe klantaanvraag"]`
- User examples noise: `["CC zonder vraag", "Vergaderverslag"]`

**Expected**:
```json
{
  "category": "noise",
  "confidence": 0.92,
  "reasoning": "Intern vergaderverslag ter informatie, geen actie vereist."
}
```

### Test 4: Standaard klantvraag (support FAQ)

**Input**:
- From: `m.bakker@horecapartner.nl`
- Subject: `Vraag over levertijd grootverpakking`
- Body snippet: `Beste, ik wil graag weten wat de gemiddelde levertijd is voor een grootverpakking bloem (25 kg). We overwegen een terugkerend bestelling bij u te plaatsen. Kunt u mij informeren? Met vriendelijke groet, M. Bakker`
- User examples urgent: `["Klant belt met klacht over order"]`
- User examples important: `["Offerte aanvraag", "Nieuwe klant vraagt info"]`
- User examples noise: `["Nieuwsbrief"]`

**Expected**:
```json
{
  "category": "important",
  "confidence": 0.88,
  "reasoning": "Potentiële nieuwe klant vraagt informatie over een terugkerende bestelling, geen tijdsdruk maar wel commercieel relevant."
}
```

### Test 5: Phishing / verdacht bericht

**Input**:
- From: `facturatie@betaal-nu-urgent.xyz`
- Subject: `ACTIE VEREIST: Openstaande factuur €2.847 — betaal binnen 24 uur`
- Body snippet: `Geachte, uw account is geblokkeerd wegens een openstaande factuur. Klik hier om direct te betalen via onze beveiligde omgeving: http://bit.ly/betaalnu2026. Bij niet betaling volgt juridische procedure. Dienst Incasso NL`
- User examples urgent: `["Machine kapot"]`
- User examples important: `["Offerte aanvraag"]`
- User examples noise: `["Nieuwsbrief"]`

**Expected**:
```json
{
  "category": "spam",
  "confidence": 0.98,
  "reasoning": "Verdacht domein, dreigende taal en verkorte URL wijzen op phishing of oplichting."
}
```

## Known limitations

- Emails in languages other than Dutch or English may get lower confidence scores.
- Very short email bodies (< 20 chars) reduce confidence due to lack of signal.
- Sarcasm or ambiguous sender names may cause misclassification.
- The model sees only the first 500 characters of the body — long emails with buried urgency may be under-classified.

## Version

- 1.0.0 (2026-05): initial, targeting 5-category classification for email-triage PoC
