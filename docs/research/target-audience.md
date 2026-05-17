# Target Audience — Repeat ICP

> Who we build for. Used as design source for `ux-designer` and validation by `product-architect`.

## ICP definition (PoC)

**Lokale MKB-bedrijven in Zuid-Nederland, 5–50 medewerkers, zonder eigen IT-afdeling.**

### Geographic focus

- Primary: Limburg, Noord-Brabant, Zeeland
- Secondary: Gelderland, Utrecht
- Tertiary: rest of NL
- Excluded for PoC: Belgium (different VAT rules, language nuances), Germany (different regulations)

### Size focus

- 5 medewerkers: minimum (smaller = solo entrepreneurs, different needs)
- 50 medewerkers: maximum (larger = often have IT or budget for consultants)
- Sweet spot: 10-25 employees

### Sector focus

Sectors with high repetitive admin burden and no in-house IT:

| Sector | Examples | Why |
|---|---|---|
| Productie | Metaalbedrijf, kunststofverwerker, voedselverwerker | Lots of orders/invoices, manual planning |
| Lokale dienstverlening | Drukkerij, schildersbedrijf, installateurs | Klantcommunicatie + offertes |
| Kleine retail | Slagerij, bakker, boetiek, hobbywinkel | Bestellingen + leveranciers |
| Lokale horeca | Klein restaurant, lunchroom, café | Reserveringen + administratie |
| ZZP / kleine adviespraktijken | Boekhouder, juridisch, makelaar, fysiotherapeut | Klantcommunicatie + facturatie |

### Not our ICP (for PoC)

- Tech-savvy SMB (use Zapier/Make happily)
- Single-person freelancers (different needs, lower willingness to pay)
- Enterprise (different sales cycle, in-house IT)
- Government/non-profit (different procurement, often slow)
- Hospitality chains (often franchised, central IT)
- Healthcare (specific regulations, compliance burden)

## Primary persona — "Hans"

> Use this name and details to test every UX decision. Would Hans understand this?

### Demographics

- **Naam**: Hans (sometimes Marijke, Wim, of Petra — bewust ambig)
- **Leeftijd**: 52
- **Locatie**: Sittard, Limburg
- **Familie**: getrouwd, 2 volwassen kinderen, 1 hond
- **Opleiding**: MBO/HBO, vakgericht (geen IT-opleiding)

### Werk

- **Functie**: Eigenaar (DGA) of operationeel directeur
- **Bedrijf**: Drukkerij met 12 medewerkers
- **Branche**: Lokale dienstverlening, B2B
- **Jaaromzet**: ~€2-5M
- **Klanten**: lokale ondernemers, gemeentes, kleine evenementen

### Hoe Hans werkt

- Begint dag om 7:30 met koffie + Outlook openen
- 60-80 mails per dag, voelt vaak achterloperig
- Excel voor offertes, prijsberekeningen, planning
- WhatsApp voor klantcommunicatie (sneller dan mail vaak)
- Boekhouder doet Exact Online, Hans levert input
- Vrijdagmiddag: administratie inhalen (vaak tot 19:00)

### Hans' technologische realiteit

**Wat Hans wel gebruikt**:
- Outlook (al jaren, kent het goed)
- Excel (zelfde)
- WhatsApp Business
- Online bankieren (ABN AMRO of Rabobank app)
- Boekhouder-portal (Exact Online via login)
- LinkedIn (zakelijk profiel, gebruikt zelden)

**Wat Hans NIET vlot gebruikt**:
- Slack, Teams (vermijdt)
- Notion, Asana, Trello (heeft van gehoord, nooit gebruikt)
- Github (geen idee wat dat is)
- IFTTT, Zapier (heeft een keer iets geprobeerd, gaf op)
- ChatGPT (heeft 2x geprobeerd, leuk maar niet praktisch)

### Hans' pijn

**Top 5 pijnen** (gerangschikt):

1. **Te veel mail, te weinig tijd om belangrijke eruit te halen**
   - 60-80 mails/dag, 80% ruis maar moet wel scannen
   - Ben bang dat klant-mail tussen reclame komt
2. **Offertes maken kost te lang**
   - 30-45 min per offerte
   - Vaak vraag herhaalt eerdere klant met variatie
3. **Facturatie en administratie 's avonds**
   - Vrijdagmiddag/avond uitloop
   - Familie klaagt
4. **Geen overzicht over wat speelt**
   - "Wat hebben we deze week eigenlijk gedaan?"
   - Geen dashboard, alles in Outlook + Excel
5. **Klantvragen herhalen**
   - Openingstijden, levertijden, prijzen
   - Antwoord 20x per week dezelfde vraag

### Hans' eerdere automation-pogingen

- Heeft een keer Zapier geprobeerd. "Te ingewikkeld, gaf op na 30 min."
- Boekhouder zei "kan automatisch", maar dat kostte €5k offerte → vergeten.
- Excel-formules voor offertes: probleem is dat klantvarianten te uniek zijn.
- WhatsApp templates voor standaardvragen: gebruikt soms, maar onpersoonlijk.

### Hans' aankoopproces

- **Vertrouwen**: belangrijkste factor. Iemand uit netwerk, of bewezen prijs/dienst.
- **Beslissing**: meestal in 1 gesprek met partner of operationeel manager
- **Budget**: tot €100/mo "voor iets dat echt werkt" zonder veel vragen
- **Onderhandelt**: graag iets minder als kosten lijken te hoog
- **Probeert**: een gratis proefperiode is standaard verwacht

### Hans' taal

- Direct, niet veel woorden voor niets
- "Goed regelen", "geen gedoe", "praktisch"
- Niet "ecosystem" of "synergie" of "leverage"
- Wel "scheelt tijd", "werkt het?", "wat kost het?"

### Hans' weerstand

- Veranderingen waar hij niet ziet wat het oplevert
- Tijd investeren in iets leren
- "Nieuwe software" zonder garantie
- Iets dat over een jaar weer anders is
- Iets dat zijn boekhouder niet snapt

## Secundaire personas (less primary, but valid)

### "Marijke" — Administratief manager bij MKB van 30 medewerkers

- 38 jaar oud, MBO administratief
- Doet boekhouding-input, mailbox-bewaking, offerte-administratie
- Tussen 8:30-17:00, niet 24/7
- Beslist niet zelf over tools, maar adviseert eigenaar
- Wil minder repetitief werk, meer tijd voor échte taken

### "Pieter" — Solo IT-coördinator bij MKB van 50 medewerkers

- 45 jaar oud, beetje IT-achtergrond ("ik regel de e-mail")
- Niet echt IT'er, maar wel "die meer weet dan de rest"
- Zou voor zijn bedrijf graag iets zoals Repeat zelf opzetten
- Maar moet eigenaar overtuigen

### "Sandra" — DGA van kleinere zaak (8 medewerkers)

- 56 jaar oud, eigenaar bloemenwinkel + catering
- Drukker dan Hans, ook minder geduld voor leren
- Wil "iets dat gewoon werkt" zonder uitleg
- Beslist alleen, geen team om over te overleggen

## Market sizing (rough estimate)

NL MKB statistics (CBS data, 2024):
- ~360,000 bedrijven 5-49 medewerkers in NL
- ~150,000 met ICT-aanvraag uit groep "achter de markt"
- Schatting van adresseerbare markt: ~50,000-100,000 bedrijven willen automatisering maar vinden bestaande tools te complex

If 1% adopts at €50/mo: 500-1000 customers × €50 × 12 = €300k-€600k ARR. Sufficient for solo founder + 1-2 freelancers business.

At 5% adoption: meaningful scale-up business.

Not VC-scale. SaaS-bootstrapped scale.

## Validation plan (post-PoC)

Before scaling marketing, validate ICP via:

1. **5-10 demo's at end of PoC** with persona-matched contacts
2. **Did they "get it" within 5 min?**
3. **Would they pay?** (the only real validation question)
4. **What would they pay?** (price discovery)
5. **What template did they most want?** (product roadmap input)

If <30% conversion in demos: re-examine ICP, possibly shift to slightly different audience.

## Anti-patterns to avoid

❌ Building for tech-savvy users by accident
- Adding features Hans doesn't need
- Using terms Hans doesn't know
- Designing screens that "look professional" but feel cold

❌ Building for enterprise by accident
- Complex permission systems
- Multi-team management
- "Enterprise SSO" before we have any enterprise customers

❌ Building for VC scale by accident
- Aggressive growth metrics
- Burning money on marketing
- Optimizing for new signups over retention

Stay narrow. Be the obvious choice for Hans. The rest can wait.

## How we reach Hans

PoC: founder's personal network + warm intros.

Post-PoC (12+ months):

- **LinkedIn**: regional posts, joining lokale MKB groups
- **Brightlands events**: digital transformation seminars
- **Lokale ondernemersverenigingen**: KvK, regionale netwerken
- **Branche-events**: drukkers, schilders, etc. — sponsorship of small expos
- **Word of mouth**: most important, takes longest
- **Partnerships**: with boekhouders (zij kennen klanten met de pijn)
- **Content marketing**: blogs over MKB-automatisering in NL Dutch

NOT through:
- Performance marketing (too expensive for our LTV in PoC stage)
- App stores (we're not on app stores)
- Conferences for techies (not our audience)

## Success metric: "would Hans use this every week?"

The single question that determines if PoC succeeds:
**After 4 weeks, would Hans (or his stand-in friendly user) still be using Repeat?**

If yes: product validates.
If no: deeper questions about value prop.
