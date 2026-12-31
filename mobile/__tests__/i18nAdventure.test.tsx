/* C2 — the adventure in English and German: screen chrome, world and chapter names, the narrative of the first world.
   Texts of the website catalogues that have no key yet keep their French (explicit fallback, listed in the C2 report). */
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { setLocaleForTests } from "../src/i18n";
import { textIn } from "../test-fixtures/adventure";
import { REFERENCE_NOW } from "../test-fixtures/data";

jest.setTimeout(60000);
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn() };
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, error: null, refetch: jest.fn() });
const mockMutation = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false });

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => mockNav, useIsFocused: () => true, usePreventRemove: jest.fn() };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  const { Progress } = jest.requireActual("../src/core");
  const { adventure, archived, atelier, goals, logs, profile } = jest.requireActual("../test-fixtures/data");
  return {
    ...actual,
    useProfile: () => mockQ(profile),
    usePrefs: () => actual.prefsOf(profile),
    useLogs: () => ({ ...mockQ(logs), logs, active: Progress.activeLogs(logs), archived, pending: [], confirmed: logs }),
    useGoals: () => mockQ(goals),
    useAdventure: () => mockQ(adventure),
    useAtelier: () => mockQ(atelier),
    useSavePrefs: mockMutation,
    useAdventureAction: mockMutation,
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { AdventureScreen } = require("../src/screens/adventure/AdventureScreen");
const { WorldScreen } = require("../src/screens/adventure/WorldScreen");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
const access = require("../src/lib/adventureAccess");
const campaigns = require("../src/core/web/adventure-campaigns.js");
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
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), reset: jest.fn(), dispatch: jest.fn() };
const props = (params: object) => ({ navigation: nav, route: { key: "k", name: "World", params } });

beforeAll(() => {
  jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance", "hrtime"] });
});
afterAll(() => { jest.useRealTimers(); });
afterEach(() => setLocaleForTests("fr"));

/** French texts of the same screens (screens.test.tsx), which must not remain once the language changes. */
const FRENCH = [/La vallée de l’Aube/, /Le carnet du passeur/, /balise/i, /Fermé pour/, /jours? de sport/, /Nouvelle séance/, /Changer de monde/, /Quêtes? de la semaine/];

const CASES = [
  {
    locale: "en" as const,
    world: "Valley of Dawn", chapter: "The guide’s notebook", ready: /Everything is ready for beacon 3\./, count: "2 beacons of 9", worlds: "Change world",
    tiles: ["Valley of Dawn, 2 of 9", "Tidal Archipelago, 8 of 9", "Obsidian Forges, Closed for now", "Citadel of Auroras, Closed for now"],
    guardian: "The Guardian of the Currents", left: /2 more days of sport, with a note of at least 10 characters\./, record: "New session",
  },
  {
    locale: "de" as const,
    world: "Tal der Morgenröte", chapter: "Das Notizbuch des Pfadführers", ready: /Alles ist bereit für Leuchtfeuer 3\./, count: "2 von 9 Leuchtfeuern", worlds: "Welt wechseln",
    tiles: ["Tal der Morgenröte, 2 von 9", "Gezeiten-Archipel, 8 von 9", "Obsidianschmieden, Gerade geschlossen", "Zitadelle der Polarlichter, Gerade geschlossen"],
    guardian: "Die Wächterin der Strömungen", left: /Noch 2 Sporttage mit einer Notiz von mindestens 10 Zeichen\./, record: "Neue Einheit",
  },
];
const ordinary = (x: string) => x.replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "");

describe.each(CASES)("adventure in $locale", (c) => {
  test("Adventure screen: chrome, world name and beacon name are translated", () => {
    setLocaleForTests(c.locale);
    show(<AdventureScreen />);
    const main = within(screen.getByTestId("adventure-main"));
    expect(main.getByText(c.chapter)).toBeTruthy();
    expect(textIn("adventure-main")).toMatch(c.ready);
    expect(textIn("adventure-head")).toBe(`${c.world} | ${c.count}`);
    fireEvent.press(screen.getByRole("button", { name: c.worlds }));
    expect(["aube", "marees", "forge", "aurores"].map((id) => screen.getByTestId(`world-${id}`).props.accessibilityLabel)).toEqual(c.tiles);
    for (const fr of FRENCH) expect(screen.queryAllByText(fr)).toHaveLength(0);
  });

  test("World screen: the mission, the guardian and a beacon's story are translated", () => {
    setLocaleForTests(c.locale);
    show(<WorldScreen {...props({ id: "marees" })} />);
    expect(screen.getByText(c.guardian)).toBeTruthy();
    expect(textIn("adventure-main")).toMatch(c.left);
    expect(screen.getByRole("button", { name: c.record })).toBeTruthy();
    fireEvent(screen.getByTestId("adventure-map"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 760 } } });
    fireEvent.press(screen.getByTestId("beacon-1"));
    const { CATALOGS } = require("../src/i18n/messages");
    expect(textIn("beacon-sheet")).toContain(ordinary(CATALOGS[c.locale]["adventure.chapter.marees-1.story"]));
    for (const fr of FRENCH) expect(screen.queryAllByText(fr)).toHaveLength(0);
  });

  test("an untranslated website text keeps its French, explicitly; the worlds 2 to 4 are translated (E3, REPO-C2-03)", () => {
    setLocaleForTests(c.locale);
    // A text with no key keeps the French it was given…
    expect(access.storyText("adventure.web.campaigns.no-such-arc.title", "Texte sans clé")).toBe("Texte sans clé");
    const locale = access.webLocale(campaigns, access.WEB_PREFIX.campaigns);
    expect(locale).toBe(c.locale);
    // …and the narratives of the second to fourth worlds now have their English and German.
    expect(campaigns.t("marees-arc1.title", {}, locale)).toBe(c.locale === "en" ? "The blurred chart" : "Die verwischte Karte");
    expect(campaigns.t("forge-arc1.guardian.name", {}, locale)).toBe(c.locale === "en" ? "The Ember Smith" : "Der Glutschmied");
    expect(campaigns.t("aurores-arc1.title", {}, locale)).toBe(c.locale === "en" ? "The overcast sky" : "Der bedeckte Himmel");
    // …while the shared encounter texts of the same module are in the app language.
    expect(campaigns.t("phase.observe", {}, locale)).toBe(c.locale === "en" ? "Observe" : "Beobachten");
    // A Codex text with a key is translated; the French table of the module is never modified.
    expect(access.rankName(1, "Éclaireur")).toBe(c.locale === "en" ? "Scout" : "Kundschafter");
    expect(campaigns.strings.fr["phase.observe"]).toBe("Observer");
  });
});

test("every French text of the adventure modules has its English and German (E3, REPO-C2-03)", () => {
  const { CATALOGS } = require("../src/i18n/messages");
  const missing: string[] = [];
  for (const [name, file] of [["campaigns", "adventure-campaigns"], ["quests", "adventure-quests"], ["branches", "adventure-branches"], ["guardian", "adventure-guardian"], ["consequence", "adventure-consequence"], ["chronicles", "adventure-chronicles"]] as const) {
    const mod = require(`../src/core/web/${file}.js`) as { strings: Record<string, Record<string, string>> };
    for (const key of Object.keys(mod.strings.fr)) {
      if (/^\{\w+\}((?: · |, )\{\w+\})*$/.test(mod.strings.fr[key]!)) continue; // a pure template is the same in every language
      for (const lang of ["en", "de"]) if (!(`adventure.web.${name}.${key}` in CATALOGS[lang])) missing.push(`${lang}:${name}.${key}`);
    }
  }
  expect(missing).toEqual([]);
});

test("on iPhone, the French of the modules never names the other platform (App Store rule 2.3.10)", () => {
  const { Platform } = require("react-native");
  const os = Platform.OS;
  Platform.OS = "ios";
  try {
    setLocaleForTests("fr");
    const NAMES = ["campaigns", "quests", "branches", "guardian", "consequence", "chronicles"] as const;
    for (const name of NAMES) {
      const mod = require(`../src/core/web/adventure-${name}.js`) as { strings: Record<string, Record<string, string>> };
      expect(access.webLocale(mod, access.WEB_PREFIX[name])).toBe(access.IOS_FR);
      expect(JSON.stringify(mod.strings[access.IOS_FR])).not.toMatch(/Android/);
      // Since the shorter texts of L5, no sentence needs the exchange: the table of the website is said as it is.
      expect(mod.strings[access.IOS_FR]).toEqual(mod.strings.fr);
    }
    // The exchange stays, for a sentence that would name the other platform again; the module's own table is never modified.
    const again = { strings: { fr: { x: "Ton choix est gardé sur le Web comme sur Android." } } as Record<string, Record<string, string>> };
    expect(access.webLocale(again, "x.")).toBe(access.IOS_FR);
    expect(again.strings[access.IOS_FR]!.x).toBe("Ton choix est gardé sur le Web comme dans l’application.");
    expect(again.strings.fr!.x).toContain("sur le Web comme sur Android");
  } finally {
    Platform.OS = os;
    setLocaleForTests("fr");
  }
});

test("French stays the website text, byte for byte", () => {
  setLocaleForTests("fr");
  show(<AdventureScreen />);
  expect(screen.getByText("Le carnet du passeur")).toBeTruthy();
  expect(textIn("adventure-main")).toMatch(/Tout est réuni pour la balise 3\./);
  expect(access.rankName(1, "Éclaireur")).toBe("Éclaireur");
});

// Three portraits a row on a 360-point phone: a tile is 107 points wide, twelve letters of the name's type. A longer word leaves its tile.
test("a portrait's name keeps words that fit its tile, in the three languages", () => {
  const adventure = require("../src/i18n/messages/adventure").default; // eslint-disable-line @typescript-eslint/no-require-imports
  const longs = (["fr", "en", "de"] as const).flatMap((l) => Object.entries(adventure[l] as Record<string, string>).filter(([k]) => /^adventure\.avatar\.\w+\.name$/.test(k)).flatMap(([k, v]) => v.split(/\s/).filter((mot) => mot.length > 12).map((mot) => `${l} ${k} ${mot}`)));
  expect(longs).toEqual([]);
});
