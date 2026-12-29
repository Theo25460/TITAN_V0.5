/* L9 (ENT-05, ENT-06, NAV-12, ABO-05, TXT-03): the entry of the application. One picture, one title, two buttons; no visit, no promise, no
   word cut at the largest text size of the phone, in the three languages. The real navigator decides what a phone opens on. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as fs from "fs";
import * as path from "path";
import { StyleSheet, Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { CATALOGS } from "../src/i18n/messages";
import { setLocaleForTests, t } from "../src/i18n";
import { familyOf, wordWidth } from "../src/ui/letters";

const mockServer = jest.fn();
const mockFlags = jest.fn(async () => ({}) as Record<string, boolean>);
const mockAuth = { status: "signedOut", owner: null, notice: null as string | null, clearNotice: jest.fn(), startDiscovery: jest.fn(async () => undefined), signUp: jest.fn(), signIn: jest.fn() };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/api", () => new Proxy({}, { get: (_t, name) => (name === "__esModule" ? false : name === "fetchPublicFlags" ? () => mockFlags() : (...args: unknown[]) => mockServer(name, ...args)) }));
jest.mock("../src/data/auth", () => ({ useAuth: () => mockAuth, useOwner: () => null }));
jest.mock("../src/data/ReminderSync", () => ({ ReminderSync: () => null }));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RootNavigator } = require("../src/navigation/RootNavigator");
const { WelcomeScreen } = require("../src/screens/auth/WelcomeScreen");
const { SignupScreen } = require("../src/screens/auth/SignupScreen");
const { LoginScreen } = require("../src/screens/auth/LoginScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const LANGS = ["fr", "en", "de"] as const;
const nav = { navigate: jest.fn(), replace: jest.fn() };
const metrics = (width: number) => ({ frame: { x: 0, y: 0, width, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } });
const phone = (width: number, fontScale: number) => jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width, height: 844, scale: 2, fontScale });
const welcome = (width = 390) => render(<SafeAreaProvider initialMetrics={metrics(width)}><WelcomeScreen navigation={nav as never} route={{} as never} /></SafeAreaProvider>);
const flat = (children: unknown): string => (Array.isArray(children) ? children.map(flat).join("") : typeof children === "string" || typeof children === "number" ? String(children) : "");
/** Every text on the screen, once: a text inside another is read with it. */
const texts = () => screen.UNSAFE_getAllByType(Text).map((n) => ({ said: flat(n.props.children), props: n.props })).filter((x) => x.said.trim());

beforeEach(async () => { jest.clearAllMocks(); mockAuth.notice = null; mockFlags.mockResolvedValue({}); await AsyncStorage.clear(); });
afterEach(() => { jest.restoreAllMocks(); setLocaleForTests("fr"); });

const MENTION = "Relief EU-DEM, Copernicus";
describe("ENT-05: a mountain, a title, two buttons", () => {
  test("the words of the mission, and where each button leads", async () => {
    welcome();
    await act(async () => {});
    expect(screen.getByLabelText("Tous tes sports. Un seul carnet.")).toBeTruthy();
    // F39 (changed on purpose): the view is computed from open terrain, whose licence asks for its mention on the image.
    expect(texts().map((x) => x.said)).toEqual(["TITAN", MENTION, "Tous tes sports.\nUn seul carnet.", "Créer mon compte", "J’ai déjà un compte"]);
    fireEvent.press(screen.getByTestId("welcome-signup"));
    expect(nav.navigate).toHaveBeenLastCalledWith("Signup");
    fireEvent.press(screen.getByTestId("welcome-login"));
    expect(nav.navigate).toHaveBeenLastCalledWith("Login");
  });

  test.each(LANGS)("%s: twenty words at most, with « Essayer sans compte » too", async (lang) => {
    setLocaleForTests(lang);
    mockFlags.mockResolvedValue({ "auth.anonymous": true });
    welcome();
    await screen.findByTestId("welcome-discovery");
    // The mention of the terrain is not a word of ours: what TITAN says still holds in twenty.
    const words = texts().map((x) => x.said).filter((x) => x !== MENTION).join(" ").split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));
    expect({ lang, words: words.length, ok: words.length <= 20 }).toEqual({ lang, words: words.length, ok: true });
  });

  test.each(LANGS)("%s: each sentence of the title starts its own line, and is read as one", async (lang) => {
    setLocaleForTests(lang);
    welcome();
    await act(async () => {});
    const title = screen.getByTestId("welcome-title");
    expect(title.props.accessibilityLabel).toBe(t("auth.welcome.title"));
    expect(flat(title.props.children).split("\n")).toEqual(t("auth.welcome.title").split(/(?<=\.) /));
  });

  test("a message about the account is still read, before the buttons", async () => {
    mockAuth.notice = t("auth.notice.expired");
    welcome();
    await act(async () => {});
    expect(screen.getByRole("alert")).toHaveTextContent(/Ta session a expiré/);
  });
});

describe("ENT-06: no word is cut at the largest text size", () => {
  // AX5, the largest size of an iPhone, is 310 % of the body text. A word is cut when it is wider than its line.
  test.each(LANGS.flatMap((lang) => [320, 360, 390, 412].map((width) => [lang, width] as const)))("%s, %i dp", async (lang, width) => {
    setLocaleForTests(lang);
    phone(width, 3.1);
    mockFlags.mockResolvedValue({ "auth.anonymous": true });
    welcome(width);
    await screen.findByTestId("welcome-discovery");
    for (const { said, props } of texts()) {
      if (said === "TITAN") continue; // the logotype: one word of 5 letters beside its mark
      const { fontSize, fontFamily } = StyleSheet.flatten(props.style) as { fontSize: number; fontFamily: string };
      const grown = Math.min(3.1, props.maxFontSizeMultiplier ?? Infinity);
      const title = props.testID === "welcome-title";
      // The width of each letter, read in the font files of the application (ui/letters.ts).
      const wide = Math.max(...said.split(/[ \n]+|(?<=-)/).map((w) => wordWidth(w, familyOf(fontFamily)))) * fontSize * grown;
      const room = width - 2 * 20 - (title ? 0 : 2 * 12);
      expect({ said, cut: wide > room + 0.5 }).toEqual({ said, cut: false });
      expect(props.numberOfLines).toBeUndefined();
    }
  });
});

describe("NAV-12: no guided visit", () => {
  const openApp = async () => {
    render(<SafeAreaProvider initialMetrics={metrics(390)}><NavigationContainer><RootNavigator /></NavigationContainer></SafeAreaProvider>);
    await waitFor(() => expect(screen.getByTestId("welcome-signup")).toBeTruthy());
  };
  test.each([["a new phone", null], ["a visit an older version left in the middle", { seen: false, step: 2 }], ["a visit already seen", { seen: true, step: 0 }]])("%s opens on Bienvenue", async (_name, stored) => {
    if (stored) await AsyncStorage.setItem("titan.first-visit.v1", JSON.stringify(stored));
    await openApp();
    expect(screen.queryByTestId("tour")).toBeNull();
    expect(screen.queryByText(/visite/i)).toBeNull();
    // Nothing is created by opening: no server call but the public switches, no account, no session.
    expect(mockServer).not.toHaveBeenCalled();
    expect(mockAuth.startDiscovery).not.toHaveBeenCalled();
  });

  test("no screen leads to a visit nor to a guide any more", () => {
    const src = path.join(__dirname, "../src");
    const files = (fs.readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f)).map((f) => [f, fs.readFileSync(path.join(src, f), "utf8")] as const);
    expect(files.filter(([, s]) => /navigate\("Tour"|<TourScreen|<GuideScreen|from "[^"]*(?:TourScreen|GuideScreen|firstVisit)"/.test(s)).map(([f]) => f)).toEqual([]);
    // L10: the route kept for the old guide is gone too; its link opens Aide (portes.test.tsx).
    expect(files.find(([f]) => f.endsWith("RootNavigator.tsx"))![1]).not.toMatch(/name="Guide"/);
  });
});

describe("ABO-05 and TXT-03: the entry promises nothing", () => {
  test("« sans publicité » is said by the TITAN+ offer only; the privacy page states a fact about a build without ads", () => {
    // « Aucune publicité disponible pour le moment » (a bonus asked and not found) promises nothing.
    const NO_ADS = /sans (?:aucune )?publicité|aucune publicité(?! disponible)|\bno ads\b|ad-free|without ads|werbefrei|ohne Werbung|keine Werbung/i;
    for (const lang of LANGS) {
      const keys = Object.entries(CATALOGS[lang]).filter(([, v]) => NO_ADS.test(JSON.stringify(v))).map(([k]) => k);
      expect(keys.filter((k) => !/^(?:profil\.offre\.|settings\.plus\.|settings\.privacy\.(?:noAds|ads))/.test(k))).toEqual([]);
    }
  });

  // The header of the navigator already says « Connexion » and « Créer un compte », as the title of the website does.
  test.each(LANGS)("%s: the sign-in and sign-up screens open on their first field, their title is said once, in the header", async (lang) => {
    setLocaleForTests(lang);
    for (const [Screen, first] of [[LoginScreen, t("auth.field.email")], [SignupScreen, t("auth.signup.name")]] as const) {
      const view = render(<SafeAreaProvider initialMetrics={metrics(390)}><Screen navigation={nav as never} route={{} as never} /></SafeAreaProvider>);
      await act(async () => {});
      expect(texts()[0]!.said).toBe(first);
      view.unmount();
    }
  });

  test("no slogan at the entry: Bienvenue and the sign-up form", async () => {
    render(<SafeAreaProvider initialMetrics={metrics(390)}><SignupScreen navigation={nav as never} route={{} as never} /></SafeAreaProvider>);
    await act(async () => {});
    expect(texts().map((x) => x.said).join(" ")).not.toMatch(/publicité|Rejoins TITAN|aventure/i);
    for (const lang of LANGS) {
      const all = Object.entries(CATALOGS[lang]).filter(([k]) => k.startsWith("auth.")).map(([, v]) => JSON.stringify(v)).join(" ");
      expect(all).not.toMatch(/deviennent une aventure|become an adventure|wird zum Abenteuer|Rejoins TITAN|Join TITAN/i);
    }
  });
});
