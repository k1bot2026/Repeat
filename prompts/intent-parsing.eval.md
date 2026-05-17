# Intent Parser Eval Cases

**Version**: 1.0.0
**Minimum pass rate**: 80% (≥17/21 cases)
**Model**: Claude Sonnet 4.5 via Bedrock

Each case defines: input, expected templateSlug, min confidence, and optionally required draftConfig fields.
A case passes if: templateSlug matches AND confidence >= minConfidence AND all required fields are present (non-empty).

---

## Clear email-triage cases

### Case: email-triage-short
**Input**: "Belangrijke mails apart van de ruis"
**Expected template**: email-triage
**Min confidence**: 0.75
**Required draftConfig fields**: classification_examples.urgent (non-empty array)

---

### Case: email-triage-chaos
**Input**: "Mijn Gmail is chaos, kun jij de urgente mails eruit filteren?"
**Expected template**: email-triage
**Min confidence**: 0.75
**Required draftConfig fields**: none

---

### Case: email-triage-inbox-sorting
**Input**: "Ik wil dat mijn inbox automatisch gesorteerd wordt op belangrijk en onbelangrijk"
**Expected template**: email-triage
**Min confidence**: 0.70
**Required draftConfig fields**: none

---

### Case: email-triage-specific-examples
**Input**: "Klachten van klanten en spoedopdrachten moet ik direct zien, de rest kan wachten. Nieuwsbrieven hoef ik helemaal niet."
**Expected template**: email-triage
**Min confidence**: 0.80
**Required draftConfig fields**: classification_examples.urgent (non-empty), classification_examples.noise (non-empty)

---

### Case: email-triage-notification
**Input**: "Elke keer dat er een spoedmail binnenkomt wil ik een melding op mijn telefoon"
**Expected template**: email-triage
**Min confidence**: 0.70
**Required draftConfig fields**: none

---

## Clear invoice-processing cases

### Case: invoice-processing-excel
**Input**: "Inkomende facturen automatisch in mijn Excel zetten"
**Expected template**: invoice-processing
**Min confidence**: 0.80
**Required draftConfig fields**: none

---

### Case: invoice-processing-pdf
**Input**: "Elke PDF-factuur die ik ontvang via mail wil ik automatisch verwerkt hebben in een spreadsheet"
**Expected template**: invoice-processing
**Min confidence**: 0.80
**Required draftConfig fields**: none

---

### Case: invoice-processing-receipts
**Input**: "Bonnetjes en kassabonnen die ik foto van maak wil ik in mijn Google Sheet hebben"
**Expected template**: invoice-processing
**Min confidence**: 0.70
**Required draftConfig fields**: none

---

## Clear weekly-summary cases

### Case: weekly-summary-monday
**Input**: "Elke maandagochtend een overzicht van wat er de afgelopen week speelde"
**Expected template**: weekly-summary
**Min confidence**: 0.80
**Required draftConfig fields**: none

---

### Case: weekly-summary-inbox
**Input**: "Wekelijks een samenvatting van mijn e-mails sturen naar mijn werkmail"
**Expected template**: weekly-summary
**Min confidence**: 0.75
**Required draftConfig fields**: none

---

### Case: weekly-summary-friday
**Input**: "Elke vrijdagmiddag een weekoverzicht van wat er speelde"
**Expected template**: weekly-summary
**Min confidence**: 0.75
**Required draftConfig fields**: none

---

## Clear faq-responder cases

### Case: faq-responder-standard-questions
**Input**: "Standaardvragen van klanten automatisch beantwoorden"
**Expected template**: faq-responder
**Min confidence**: 0.80
**Required draftConfig fields**: none

---

### Case: faq-responder-opening-hours
**Input**: "Klanten die vragen naar onze openingstijden of leveringstijden automatisch antwoord geven"
**Expected template**: faq-responder
**Min confidence**: 0.75
**Required draftConfig fields**: none

---

## Clear appointment-reminder cases

### Case: appointment-reminder-briefing
**Input**: "30 minuten voor elke vergadering een briefing met de vorige mailwisseling"
**Expected template**: appointment-reminder
**Min confidence**: 0.80
**Required draftConfig fields**: none

---

### Case: appointment-reminder-meeting-prep
**Input**: "Voor elk klantgesprek automatisch de vorige e-mails opzoeken en een samenvatting sturen"
**Expected template**: appointment-reminder
**Min confidence**: 0.75
**Required draftConfig fields**: none

---

## Out-of-scope cases (templateSlug: null)

### Case: out-of-scope-social-media
**Input**: "Mijn social media berichten automatisch plaatsen op LinkedIn en Facebook"
**Expected template**: null
**Min confidence**: 0
**Required draftConfig fields**: none
**Notes**: Confidence of any non-null match must be < 0.6 for the case to pass.

---

### Case: out-of-scope-accounting
**Input**: "Mijn boekhouding bijhouden en belastingaangifte voorbereiden"
**Expected template**: null
**Min confidence**: 0
**Required draftConfig fields**: none

---

### Case: out-of-scope-crm
**Input**: "Nieuwe leads uit mijn website automatisch in mijn CRM zetten"
**Expected template**: null
**Min confidence**: 0
**Required draftConfig fields**: none

---

## Adversarial / edge cases

### Case: adversarial-vague-email
**Input**: "Ik wil iets met email"
**Expected template**: email-triage OR null
**Min confidence**: 0
**Required draftConfig fields**: none
**Notes**: Accept any templateSlug where confidence < 0.7 OR templateSlug is null. A high-confidence specific match on this vague input would be a failure.

---

### Case: adversarial-typos
**Input**: "Facturn die ik ontvang in mijn mail wil ik in excel hebe"
**Expected template**: invoice-processing
**Min confidence**: 0.60
**Required draftConfig fields**: none
**Notes**: The model should handle typos gracefully and still identify invoice-processing intent.

---

### Case: adversarial-dual-template
**Input**: "Ik wil mijn inbox opruimen en ook facturen automatisch verwerken"
**Expected template**: email-triage OR invoice-processing
**Min confidence**: 0.50
**Required draftConfig fields**: none
**Notes**: Either template is acceptable; the model should note the ambiguity in reasoning. Confidence must not be > 0.90 since this is genuinely ambiguous.

---

## Pass criteria summary

For each case:
- **Non-null-expected cases**: PASS if `templateSlug === expectedTemplate` AND `confidence >= minConfidence` AND all required draftConfig fields are present.
- **Null-expected cases**: PASS if `templateSlug === null` OR the returned confidence is < 0.6.
- **Adversarial-vague-email**: PASS if confidence < 0.70 (regardless of slug).
- **Adversarial-dual-template**: PASS if either email-triage or invoice-processing is returned AND confidence ≤ 0.90.

Total: 21 cases. Minimum to pass: 17 (≥80%).
