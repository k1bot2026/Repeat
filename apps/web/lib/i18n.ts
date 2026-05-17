/**
 * Dutch UI strings for Repeat.
 * ALL user-facing text must come from this file — never inline Dutch in JSX.
 *
 * Usage: import { t } from "@/lib/i18n"; then use t.app.title, etc.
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
    analyzing: "Even kijken wat het beste past...",
    confirmTemplate: "We denken dat dit past: %s. Klopt?",
    configuring: "Bijna klaar! Nog een paar vragen...",
    done: "Klaar! Je automatisering is ingesteld.",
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
} as const;

export type I18nKey = typeof t;
