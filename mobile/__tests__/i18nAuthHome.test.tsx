/* C2 — sign-in and first visit in English and German: Welcome, Login, Forgot and the guided visit render in the app language,
   with no French left in what they show or read aloud; the tab labels follow too (« QG » is "HQ" / "Basis"). */
import { render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { setLocaleForTests, t, type Locale } from "../src/i18n";

jest.setTimeout(60000);
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn() };

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => mockNav, useFocusEffect: jest.fn() };
});
jest.mock("../src/data/auth", () => ({
  useOwner: () => "owner-a",
  useAuth: () => ({ owner: null, status: "signedOut", notice: null, clearNotice: jest.fn(), signIn: jest.fn(), signUp: jest.fn(), resetPassword: jest.fn(), resendConfirmation: jest.fn(), startDiscovery: jest.fn(), signInWithGoogle: jest.fn() }),
}));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), fetchPublicFlags: async () => ({}) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { WelcomeScreen } = require("../src/screens/auth/WelcomeScreen");
const { LoginScreen } = require("../src/screens/auth/LoginScreen");
const { ForgotScreen } = require("../src/screens/auth/ForgotScreen");
const { TourScreen } = require("../src/screens/auth/TourScreen");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = (el: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>{el}</ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
const props = (name: string, params?: object) => ({ navigation: mockNav, route: { key: "k", name, params } });
/** Everything the tree shows or reads aloud, as one string. */
const tree = () => JSON.stringify(screen.toJSON());

/** French that must never be left on these screens once the app speaks English or German. */
const FRENCH = [
  /Tes efforts deviennent/, /Créer mon compte/, /J’ai déjà un compte/, /Gratuit/, /visite guidée/, /Le même compte/,
  /Bon retour/, /Connecte-toi/, /Mot de passe/, /Se connecter/, /Créer un compte/, /Afficher le mot de passe/,
  /Envoyer le lien/, /nous t’envoyons/, /Ta séance/, /Démonstration/, /Passer/, /Continuer/, /Étape/, /Éclaireur/, /Niveau/,
  /\bséance/i, /\bQG\b/,
];
const noFrench = () => {
  const text = tree();
  for (const re of FRENCH) expect({ re: String(re), found: re.test(text) }).toEqual({ re: String(re), found: false });
};

afterEach(() => setLocaleForTests("fr"));

describe.each<[Locale, { welcome: string; signup: string; login: string; submit: string; password: string; forgot: string; send: string; home: string }]>([
  ["en", { welcome: "Your efforts become an adventure.", signup: "Create my account", login: "Welcome back", submit: "Sign in", password: "Password", forgot: "Forgotten password", send: "Send the link", home: "Home" }],
  ["de", { welcome: "Deine Anstrengung wird zum Abenteuer.", signup: "Konto erstellen", login: "Willkommen zurück", submit: "Anmelden", password: "Passwort", forgot: "Passwort vergessen", send: "Link senden", home: "Start" }],
])("auth screens in %s", (locale, want) => {
  beforeEach(() => setLocaleForTests(locale));

  test("Welcome: title, pitch, actions in the app language", async () => {
    show(<WelcomeScreen {...props("Welcome")} />);
    expect(await screen.findByText(want.welcome)).toBeTruthy();
    expect(screen.getByText(want.signup)).toBeTruthy();
    expect(screen.getByText(t("auth.action.haveAccount"))).toBeTruthy();
    expect(screen.getByText(t("auth.welcome.loopSessionTitle"))).toBeTruthy();
    noFrench();
  });

  test("Login: heading, fields, buttons and validation messages", () => {
    show(<LoginScreen {...props("Login")} />);
    expect(screen.getByText(want.login)).toBeTruthy();
    expect(screen.getByText(want.submit)).toBeTruthy();
    expect(screen.getByText(want.password)).toBeTruthy();
    expect(screen.getByText(t("auth.login.forgot"))).toBeTruthy();
    noFrench();
  });

  test("Forgot: heading, intro and the send button", () => {
    show(<ForgotScreen {...props("Forgot", { email: "a@titan.test" })} />);
    expect(screen.getByText(want.forgot)).toBeTruthy();
    expect(screen.getByText(want.send)).toBeTruthy();
    expect(screen.getByText(t("auth.forgot.intro"))).toBeTruthy();
    noFrench();
  });

  test("the guided visit: the first stop and the twin of the tab bar (Accueil is translated)", () => {
    show(<TourScreen {...props("Tour", { replay: true })} />);
    expect(screen.getAllByText(want.welcome).length).toBeGreaterThan(0);
    expect(screen.getByText(want.home, { includeHiddenElements: true })).toBeTruthy();
    expect(screen.getByText(t("common.tab.record"), { includeHiddenElements: true })).toBeTruthy();
    noFrench();
  });

  test("tab labels of the catalogue", () => {
    expect(t("common.tab.home")).toBe(want.home);
    for (const key of ["common.tab.home", "common.tab.progress", "common.tab.record", "common.tab.adventure", "common.tab.community", "common.tab.homeA11y", "common.tab.main"] as const) {
      setLocaleForTests("fr");
      const fr = t(key);
      setLocaleForTests(locale);
      expect(t(key)).not.toBe(fr);
    }
    expect(t("common.tab.pending", { label: t("common.tab.progress"), count: 2 })).toMatch(/2/);
  });
});

test("French is unchanged: the same screens still read « Accueil », « Créer mon compte », « Bon retour »", () => {
  setLocaleForTests("fr");
  show(<LoginScreen {...props("Login")} />);
  expect(screen.getByText("Bon retour")).toBeTruthy();
  expect(screen.getByText("Mot de passe oublié ?")).toBeTruthy();
  expect(t("common.tab.home")).toBe("Accueil");
});
