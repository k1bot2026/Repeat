/**
 * Dutch UI strings for Repeat.
 * ALL user-facing text must come from this file — never inline Dutch in JSX.
 *
 * Usage: import { t } from "@/lib/i18n"; then use t.app.title, etc.
 *
 * Namespace notes:
 *   t.automation  — singular: status labels, timestamps (legacy, kept for compat)
 *   t.automations — plural: dashboard list, empty states, errors (added TASK-022)
 *   t.templates   — template catalog strings (added TASK-022)
 */
export const t = {
  app: {
    title: "Repeat",
    tagline: "Automatiseer wat herhaalt. Zonder IT'er.",
    description:
      "Automatiseer je herhalende taken zonder technische kennis. Repeat doet het voor je.",
  },
  nav: {
    automations: "Automatiseringen",
    settings: "Instellingen",
    logout: "Uitloggen",
  },
  cta: {
    addAutomation: "Nieuwe automatisering",
    save: "Opslaan",
    cancel: "Annuleren",
    learnMore: "Meer weten",
    getStarted: "Aan de slag",
    back: "Terug",
    next: "Volgende",
    confirm: "Bevestigen",
    delete: "Verwijderen",
    edit: "Bewerken",
    pause: "Pauzeren",
    resume: "Hervatten",
  },
  errors: {
    generic: "Er ging iets mis. Probeer het nog eens.",
    network: "Geen verbinding. Check je internet.",
    auth: "Je bent uitgelogd. Log opnieuw in.",
    notFound: "Pagina niet gevonden.",
    forbidden: "Je hebt geen toegang tot deze pagina.",
    validation: "Controleer je invoer en probeer het opnieuw.",
  },
  automation: {
    statusActive: "Actief",
    statusPaused: "Gepauzeerd",
    statusError: "Probleem",
    statusDraft: "Concept",
    lastRun: "Laatste keer gedraaid",
    nextRun: "Volgende keer",
    neverRun: "Nog niet gedraaid",
    created: "Aangemaakt",
    noAutomations: "Je hebt nog geen automatiseringen.",
    noAutomationsDescription:
      "Maak je eerste automatisering aan om repetitieve taken over te laten aan Repeat.",
  },
  onboarding: {
    title: "Wat wil je automatiseren?",
    placeholder:
      "Beschrijf in je eigen woorden wat je wilt automatiseren. Bijvoorbeeld: 'Elke maandag een overzicht van nieuwe bestellingen.'",
    analyzing: "Een momentje, we kijken wat het beste past...",
    confirmTemplate: "We denken dat dit past: %s. Klopt?",
    configuring: "Bijna klaar! Nog een paar vragen...",
    done: "Klaar! Je automatisering is ingesteld.",
    // TASK-026 additions — /welkom page + IntentResult component
    welcomeTitle: "Welkom! Wat wil je automatiseren?",
    welcomeIntro:
      "Vertel ons in een paar woorden wat herhalend werk je weg wilt hebben.",
    exampleCardsTitle: "Voorbeelden:",
    inputPlaceholder: "Wat wil je laten regelen?",
    submit: "Verder",
    weThinkThisFits: "We denken dat dit past:",
    weThinkUncertain: "We denken:",
    matchConfident: "We denken dat dit past: %s. Doorgaan?",
    matchUncertain: "We denken %s, maar weten het niet zeker.",
    confirmContinue: "Ja, doorgaan →",
    pickSomethingElse: "Iets anders",
    noMatch:
      "We weten niet zeker wat het beste past. Kies zelf uit de lijst.",
    notYetAvailable: "%s werkt nog niet — we werken eraan.",
    startOver: "Begin opnieuw",
    thinkingError:
      "Even niet gelukt. Probeer het over een paar tellen opnieuw.",
  },
  settings: {
    title: "Instellingen",
    connections: "Koppelingen",
    account: "Account",
    notifications: "Meldingen",
    noConnections: "Geen koppelingen.",
    connectionActive: "Verbonden",
    connectionExpired: "Verlopen",
    reconnect: "Opnieuw verbinden",
  },
  connections: {
    connectGmail: "Verbind je Gmail",
    connected: "Gmail succesvol verbonden.",
    errors: {
      stateMismatch: "Ongeldige sessie. Probeer opnieuw te verbinden.",
      tokenExchange: "Kon geen verbinding maken met Google. Probeer het opnieuw.",
      fetchUserInfo: "Kon je Google-account niet ophalen. Probeer het opnieuw.",
      saveConnection: "Kon de verbinding niet opslaan. Probeer het opnieuw.",
      n8nCredential: "Kon de verbinding niet configureren. Neem contact op met support.",
      refreshFailed: "Je Gmail-verbinding is verlopen. Log opnieuw in om verder te gaan.",
      unknown: "Er ging iets mis bij het verbinden. Probeer het opnieuw.",
    },
  },
  runs: {
    title: "Geschiedenis",
    statusRunning: "Bezig",
    statusSuccess: "Geslaagd",
    statusFailed: "Mislukt",
    statusCancelled: "Gestopt",
    duration: "Duur",
    itemsProcessed: "Verwerkt",
    // TASK-024 additions
    updatedAt: "Bijgewerkt om",
    refresh: "Ververs",
    refreshFailed: "Kon de geschiedenis niet ophalen.",
    itemsProcessedSingular: "%s e-mail verwerkt",
    itemsProcessedPlural: "%s e-mails verwerkt",
    emptyActive:
      "Deze automatisering heeft nog niet gedraaid. We laten het zien zodra dat gebeurt.",
    emptyInactive: "Activeer de automatisering om hem te laten draaien.",
    failedFallback: "Mislukt — bekijk de details",
  },
  auth: {
    signIn: "Inloggen",
    signUp: "Registreren",
    signOut: "Uitloggen",
    email: "E-mailadres",
    password: "Wachtwoord",
    name: "Naam",
    emailPlaceholder: "jij@bedrijf.nl",
    passwordPlaceholder: "Minimaal 8 tekens",
    namePlaceholder: "Jan de Vries",
    continueWithGoogle: "Doorgaan met Google",
    orDivider: "of",
    alreadyHaveAccount: "Al een account?",
    noAccountYet: "Nog geen account?",
    signInLink: "Log hier in",
    signUpLink: "Registreer hier",
    signingIn: "Bezig met inloggen...",
    signingUp: "Bezig met registreren...",
    errors: {
      invalidCredentials: "Wachtwoord onjuist of e-mailadres onbekend.",
      emailInUse: "Dit e-mailadres is al in gebruik.",
      googleFailed: "Inloggen via Google mislukt — probeer het opnieuw.",
      generic: "Er ging iets mis. Probeer het nog eens.",
      emailRequired: "E-mailadres is verplicht.",
      emailInvalid: "Voer een geldig e-mailadres in.",
      passwordRequired: "Wachtwoord is verplicht.",
      passwordTooShort: "Wachtwoord moet minimaal 8 tekens zijn.",
      nameRequired: "Naam is verplicht.",
      nameTooShort: "Naam moet minimaal 2 tekens zijn.",
    },
    pageTitle: {
      signIn: "Inloggen bij Repeat",
      signUp: "Account aanmaken bij Repeat",
    },
  },
  // ---------------------------------------------------------------------------
  // automations — dashboard list, empty states, error codes (TASK-022)
  // Note: t.automation (singular) is kept for backwards compat with status labels.
  // ---------------------------------------------------------------------------
  automations: {
    pageTitle: "Jouw automatiseringen",
    empty: {
      title: "Je hebt nog geen automatiseringen",
      description:
        "Klik hieronder om je eerste automatisering in te stellen. Het duurt maar een paar minuten.",
      cta: "Begin met je eerste",
    },
    card: {
      lastRun: "Laatste keer gedraaid",
      neverRun: "Nog niet gedraaid",
      created: "Aangemaakt op",
      viewDetail: "Bekijken",
    },
    statusBadge: {
      active: "Actief",
      inactive: "Inactief",
      draft: "Concept",
      error: "Probleem",
      paused: "Gepauzeerd",
    },
    addNew: "Nieuwe automatisering",
    errors: {
      MISSING_CONNECTION:
        "Eerst even je e-mail koppelen. We hebben toegang nodig om mails te lezen en labels te plaatsen.",
      TEMPLATE_CONFIG_INVALID: "De instellingen zijn ongeldig. Controleer je invoer en probeer het opnieuw.",
      TEMPLATE_NOT_FOUND: "Dit sjabloon bestaat niet. Probeer een ander sjabloon.",
      N8N_ERROR: "De automatiseringsmotor werkt even niet. Probeer het later opnieuw.",
      INTERNAL_ERROR: "Er ging iets mis. Probeer het nog eens.",
      UNAUTHORIZED: "Je bent uitgelogd. Log opnieuw in.",
      generic: "Er ging iets mis bij het aanmaken. Probeer het nog eens.",
    },
  },

  // ---------------------------------------------------------------------------
  // templates — catalog + per-template strings (TASK-022)
  // ---------------------------------------------------------------------------
  templates: {
    catalogTitle: "Wat wil je laten regelen?",
    catalogDescription:
      "Kies een voorbeeld dat bij je past. We stellen alles samen in.",
    comingSoon: "Binnenkort",
    available: "Kies dit",
    email_triage: {
      name: "E-mailtriage",
      description: "Houd je inbox overzichtelijk — automatisch.",
      detail:
        "Repeat leest je e-mails, herkent wat urgent is, en houdt je inbox opgeruimd. Geen gedoe, wel overzicht.",
    },
    invoice_processing: {
      name: "Factuurverwerking",
      description: "Inkomende facturen automatisch verwerken.",
    },
    weekly_summary: {
      name: "Weekoverzicht",
      description: "Elke week een overzicht van wat er speelde.",
    },
    faq_responder: {
      name: "Standaardvragen",
      description: "Veelgestelde klantvragen automatisch beantwoorden.",
    },
    appointment_reminder: {
      name: "Afspraakherinneringen",
      description: "Klanten automatisch herinneren aan hun afspraak.",
    },
  },

  // ---------------------------------------------------------------------------
  // emailTriageForm — config form for the email-triage template (TASK-022)
  // ---------------------------------------------------------------------------
  emailTriageForm: {
    pageTitle: "E-mailtriage instellen",
    pageDescription:
      "Vertel ons hoe je inbox er nu uit ziet, dan zorgen wij voor de rest.",
    sections: {
      mailbox: "Je e-mailaccount",
      examples: "Voorbeelden per categorie",
      examplesHint:
        "Geef voor elke categorie 1 tot 3 voorbeelden van e-mailonderwerpen of afzenders. Dit helpt ons jouw inbox te begrijpen.",
      archiveNoise: "Ruis archiveren",
      notification: "Meldingen",
      summary: "Samenvatting",
    },
    fields: {
      mailbox: "E-mailprovider",
      mailboxGmail: "Gmail",
      mailboxOutlook: "Outlook (binnenkort beschikbaar)",
      account: "Ingelogd als",
      accountNotConnected: "Nog niet verbonden",
      connectGmail: "Verbind je Gmail",
      examplesUrgent: "Urgente e-mails",
      examplesUrgentPlaceholder: "Bijv. 'bestelling geannuleerd' of 'klacht'",
      examplesImportant: "Belangrijke e-mails",
      examplesImportantPlaceholder: "Bijv. 'nieuwe bestelling' of 'offerte'",
      examplesNoise: "Ruis / onbelangrijk",
      examplesNoisePlaceholder: "Bijv. 'nieuwsbrief' of 'promotie'",
      addExample: "Voorbeeld toevoegen",
      removeExample: "Verwijderen",
      archiveNoise: "Ruis automatisch archiveren",
      archiveNoiseDescription:
        "E-mails die als ruis worden herkend, worden automatisch gearchiveerd.",
      notificationEnabled: "Meldingen inschakelen",
      notificationType: "Via welk kanaal?",
      notificationTypeEmail: "E-mail",
      notificationTypeWhatsapp: "WhatsApp",
      notificationDestination: "Waarheen?",
      notificationDestinationPlaceholderEmail: "jij@bedrijf.nl",
      notificationDestinationPlaceholderWhatsapp: "+31612345678",
      notificationOnlyUrgent: "Alleen melden bij urgente e-mails",
      summaryEnabled: "Dagelijkse of wekelijkse samenvatting",
      summaryFrequency: "Hoe vaak?",
      summaryFrequencyDaily: "Dagelijks",
      summaryFrequencyWeekly: "Wekelijks",
      summaryTime: "Hoe laat?",
      summaryDayOfWeek: "Op welke dag?",
      summaryDayMonday: "Maandag",
      summaryDayTuesday: "Dinsdag",
      summaryDayWednesday: "Woensdag",
      summaryDayThursday: "Donderdag",
      summaryDayFriday: "Vrijdag",
      summaryDaySaturday: "Zaterdag",
      summaryDaySunday: "Zondag",
    },
    callout: {
      noGmailTitle: "Verbind eerst je Gmail",
      noGmailDescription:
        "We hebben toegang tot je Gmail nodig om e-mails te kunnen sorteren. Klik hieronder om te verbinden.",
      noGmailButton: "Gmail verbinden",
    },
    validation: {
      exampleRequired: "Voer minimaal één voorbeeld in.",
      exampleTooMany: "Maximaal 3 voorbeelden per categorie.",
      destinationRequired: "Voer een bestemming in.",
      timeFormat: "Tijd moet in HH:MM formaat zijn, bijv. '08:00'.",
    },
    submit: "Automatisering aanmaken",
    submitting: "Aanmaken...",
    successTitle: "Aangemaakt",
  },

  // ---------------------------------------------------------------------------
  // automationDetail — placeholder detail page (TASK-022)
  // Kept for backwards compat; TASK-023 replaces the placeholder with real page.
  // ---------------------------------------------------------------------------
  automationDetail: {
    placeholderTitle: "Aangemaakt",
    placeholderDescription:
      "Je automatisering is ingesteld. De detailpagina met testrun-preview is binnenkort beschikbaar.",
    backToDashboard: "Terug naar overzicht",
  },

  // ---------------------------------------------------------------------------
  // automations.detail — real detail page (TASK-023)
  // Added as a nested namespace under automations to follow TASK-022 convention.
  // ---------------------------------------------------------------------------
} as const;

// Re-export the full t object with the detail namespace merged in.
// Extending via module augmentation keeps the "as const" inference on the base.
// We use a plain object union approach: extend the automations key externally.

/**
 * Additional detail-page strings (TASK-023).
 * Accessed via tDetail.* in the detail page and components.
 * Kept separate from the main `t` to avoid restructuring the frozen const.
 */
export const tDetail = {
  backToDashboard: "← Terug naar overzicht",
  createdOn: "Aangemaakt op",
  configSection: "Instellingen",
  fields: {
    mailbox: "E-mailbox",
    examples: "Voorbeelden",
    archiveNoise: "Ruis archiveren",
    notification: "Melding",
    summary: "Overzicht",
    yes: "Ja",
    no: "Nee",
    off: "Uit",
    emailTo: "E-mail naar",
    whatsappTo: "WhatsApp naar",
    everyWeekAt: "Elke week om",
    everyDayAt: "Elke dag om",
    examplesCount: (n: number) => `${n} voorbeeld${n === 1 ? "" : "s"}`,
    urgent: "Urgent",
    important: "Belangrijk",
    noise: "Ruis",
    configUnavailable:
      "Configuratie kan nog niet worden weergegeven voor dit template.",
  },
  actions: {
    activate: "Activeren",
    deactivate: "Deactiveren",
    delete: "Verwijderen",
    activated: "Je automatisering staat aan.",
    deactivated: "Je automatisering staat uit.",
    deleted: "Automatisering verwijderd.",
  },
  errors: {
    activateFailed:
      "Kon de automatisering niet starten. Probeer het opnieuw.",
    deactivateFailed: "Kon de automatisering niet stoppen.",
    deleteFailed: "Verwijderen lukte niet. Probeer het nog eens.",
  },
  deleteDialog: {
    title: "Zeker weten?",
    body: "Dit verwijdert de automatisering en alle bijbehorende uitvoeringen. Dit kan niet ongedaan worden gemaakt.",
    cancel: "Annuleren",
    confirm: "Ja, verwijderen",
  },
} as const;

export type I18nKey = typeof t;
