export type AppLocale = "da" | "en";

export const DEFAULT_LOCALE: AppLocale = "da";

const messages = {
  da: {
    login: {
      heading: "Velkommen tilbage",
      accountCreated: "Konto oprettet. Log ind herunder.",
      invited: "Du er inviteret. Log ind for at acceptere invitationen.",
      loginFailed: "Login fejlede. Prøv igen.",
      wrongCredentials: "Forkert email eller adgangskode",
      email: "Email",
      password: "Adgangskode",
      loginButton: "Log ind",
      loginLoading: "Logger ind...",
      or: "Eller",
      missingAccount: "Mangler du en konto?",
      buyOrCreate: "Opret konto fra invitation",
      backToFrontpage: "Tilbage til forsiden",
      loading: "Indlæser...",
    },
    dashboard: {
      title: "Dine projekter",
      subtitle: "Her kan du oprette og administrere dine video-projekter.",
      noProjects: "Ingen projekter fundet",
      noProjectsSubtitle: "Opret dit første projekt for at komme i gang.",
    },
  },
  en: {
    login: {
      heading: "Welcome back",
      accountCreated: "Account created. Log in below.",
      invited: "You are invited. Log in to accept the invitation.",
      loginFailed: "Login failed. Please try again.",
      wrongCredentials: "Wrong email or password",
      email: "Email",
      password: "Password",
      loginButton: "Log in",
      loginLoading: "Logging in...",
      or: "Or",
      missingAccount: "Need an account?",
      buyOrCreate: "Create account from invitation",
      backToFrontpage: "Back to front page",
      loading: "Loading...",
    },
    dashboard: {
      title: "Your projects",
      subtitle: "Create and manage your video projects here.",
      noProjects: "No projects found",
      noProjectsSubtitle: "Create your first project to get started.",
    },
  },
} as const;

export function getMessages(locale: AppLocale = DEFAULT_LOCALE) {
  return messages[locale] ?? messages.da;
}
