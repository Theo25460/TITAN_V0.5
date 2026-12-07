/* C2 — the adventure in English and German: screen chrome, world and chapter names, the narrative of the first world.
   Texts of the website catalogues that have no key yet keep their French (explicit fallback, listed in the C2 report). */
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { setLocaleForTests } from "../src/i18n";
import { REFERENCE_NOW } from "../test-fixtures/data";

jest.setTimeout(60000);
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn() };
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, error: null, refetch: jest.fn() });
const mockMutation = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false });

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => {
  const actual = jest.requireActual("@react-navigation/native");
  return { ...actual, useNavigation: () => mockNav, usePreventRemove: jest.fn() };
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
const FRENCH = [/La vallée de l’Aube/, /Le carnet du passeur/, /À la clé/, /Disponibilité à confirmer/, /insignes sur/, /Les ronces du passeur/, /Enregistrer une séance/, /Chapitre 3/];

const CASES = [
  {
    locale: "en" as const,
    world: "The Valley of Dawn", chapter: "The guide’s notebook", reward: /The reward: a badge and the title “Storyteller”/, unconfirmed: "Availability to be confirmed",
    badges: "2 badges out of 36", obstacle: "The guide’s brambles", detail: "The nine chapters in detail", earned: "Badge · Bridge builder",
    tile: /Chapter 3 of 9, beacon ready to light, current world/, guardian: "The Guardian of the Currents", record: "Record a session",
  },
  {
    locale: "de" as const,
    world: "Das Tal der Morgenröte", chapter: "Das Notizbuch des Pfadführers", reward: /Als Lohn: ein Abzeichen und der Titel „Erzähler“/, unconfirmed: "Verfügbarkeit noch offen",
    badges: "2 Abzeichen von 36", obstacle: "Die Dornen des Pfadführers", detail: "Die neun Kapitel im Detail", earned: "Abzeichen · Brückenbauer",
    tile: /Kapitel 3 von 9, Leuchtfeuer bereit zum Entzünden, aktuelle Welt/, guardian: "Die Wächterin der Strömungen", record: "Einheit erfassen",
  },
];

describe.each(CASES)("adventure in $locale", (c) => {
  test("Adventure screen: chrome, world name and chapter name are translated", () => {
    setLocaleForTests(c.locale);
    show(<AdventureScreen />);
    const main = within(screen.getByTestId("adventure-main"));
    expect(main.getByText(new RegExp(`${c.world} · ${c.locale === "en" ? "chapter" : "Kapitel"} 3/9`))).toBeTruthy();
    expect(main.getByText(c.chapter)).toBeTruthy();
    expect(main.getByText(c.reward)).toBeTruthy();
    expect(screen.getAllByText(c.unconfirmed).length).toBe(2);
    expect(screen.getByText(c.badges)).toBeTruthy();
    expect(screen.getByTestId("world-aube").props.accessibilityLabel).toMatch(c.tile);
    for (const fr of FRENCH) expect(screen.queryAllByText(fr)).toHaveLength(0);
  });

  test("World screen: the first world's obstacle, path and badges are translated", () => {
    setLocaleForTests(c.locale);
    show(<WorldScreen {...props({ id: "aube" })} />);
    expect(screen.getAllByText(new RegExp(c.world)).length).toBeGreaterThan(0);
    expect(screen.getByText(c.obstacle)).toBeTruthy();
    fireEvent.press(screen.getByText(c.detail));
    expect(screen.getByText(c.earned)).toBeTruthy();
    for (const fr of FRENCH) expect(screen.queryAllByText(fr)).toHaveLength(0);
    show(<WorldScreen {...props({ id: "marees" })} />);
    expect(screen.getAllByText(c.guardian).length).toBe(2);
    expect(screen.getByText(c.record)).toBeTruthy();
  });

  test("an untranslated website text keeps its French, explicitly", () => {
    setLocaleForTests(c.locale);
    // The narrative of the second-world arc (adventure-campaigns.js, "marees-arc1.*") has no key yet: it stays in French…
    expect(access.storyText("adventure.web.campaigns.marees-arc1.title", "La carte brouillée")).toBe("La carte brouillée");
    const locale = access.webLocale(campaigns, access.WEB_PREFIX.campaigns);
    expect(locale).toBe(c.locale);
    expect(campaigns.t("marees-arc1.title", {}, locale)).toBe("La carte brouillée");
    // …while the shared encounter texts of the same module are in the app language.
    expect(campaigns.t("phase.observe", {}, locale)).toBe(c.locale === "en" ? "Observe" : "Beobachten");
    // A Codex text with a key is translated; the French table of the module is never modified.
    expect(access.rankName(1, "Éclaireur")).toBe(c.locale === "en" ? "Scout" : "Kundschafter");
    expect(campaigns.strings.fr["phase.observe"]).toBe("Observer");
  });
});

test("French stays the website text, byte for byte", () => {
  setLocaleForTests("fr");
  show(<AdventureScreen />);
  expect(screen.getByText(/À la clé : un insigne et le titre « Conteur »/)).toBeTruthy();
  expect(access.rankName(1, "Éclaireur")).toBe("Éclaireur");
});
