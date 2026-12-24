/* C2 i18n — the Progress domain in English and German: Journal, Progress (weekly recap) and Records render in the chosen
   language, with the calendar and numbers of that language, and without the French texts of the screens. Synthetic data only. */
import { act, render, screen } from "@testing-library/react-native";
import type { ReactElement } from "react";
import { setLocaleForTests } from "../src/i18n";
import { REFERENCE_NOW } from "../test-fixtures/data";

const mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn() });
const mockMutation = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false });

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, usePreventRemove: jest.fn() }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", email: "a@titan.test", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  const { Progress } = jest.requireActual("../src/core");
  const { adventure, archived, atelier, goals, logs, profile, social } = jest.requireActual("../test-fixtures/data");
  return {
    ...actual,
    useProfile: () => mockQ(profile),
    usePrefs: () => actual.prefsOf(profile),
    useLogs: () => ({ ...mockQ(logs), logs, active: Progress.activeLogs(logs), archived, pending: [], confirmed: logs }),
    useGoals: () => mockQ(goals),
    useAdventure: () => mockQ(adventure),
    useAtelier: () => mockQ(atelier),
    useSocial: () => mockQ(social),
    useSavePrefs: mockMutation,
    useSaveGoal: mockMutation,
    useAdventureAction: mockMutation,
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { JournalScreen } = require("../src/screens/progress/JournalScreen");
const { ProgressScreen } = require("../src/screens/progress/ProgressScreen");
const { RecordsScreen } = require("../src/screens/progress/RecordsScreen");
const { localDisplay } = require("../src/screens/progress/DisciplineScreen");
const { MomentsScreen } = require("../src/screens/progress/MomentsScreen");
const { WeekRecap } = require("../src/components/WeekRecap");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
/* eslint-enable @typescript-eslint/no-require-imports */

jest.setTimeout(60000);
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = (el: ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SafeAreaProvider initialMetrics={metrics}>
        <ToastProvider>{el}</ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
const journal = () => show(<JournalScreen navigation={mockNav} route={{ key: "j", name: "Journal", params: {} }} />);

/** Every word on screen, written or read aloud, without the non-breaking spaces. */
const words = () => {
  const read = (n: unknown): string => {
    if (typeof n === "string") return n;
    if (Array.isArray(n)) return n.map(read).join(" ");
    if (!n || typeof n !== "object") return "";
    const { props, children } = n as { props?: { accessibilityLabel?: string }; children?: unknown };
    return `${props?.accessibilityLabel ?? ""} ${read(children)}`;
  };
  return read(screen.toJSON()).replace(/[\u00a0\u202f]/g, " ").replace(/\u2060/g, "").replace(/ +/g, " ");
};
/** French words of these screens that must never remain once English or German is chosen. */
const FRENCH = /Cette semaine|séances?\b|Plus longue|Tous (les|tes) sports|semaines?\b|par (semaine|mois|an)\b|Autres mesures|Encore|octobre|Depuis|chapitre|[«»]/;
const noFrench = () => { expect(words()).not.toMatch(FRENCH); expect(words()).not.toMatch(/[{}]|undefined|NaN/); };

beforeAll(() => {
  jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance", "hrtime"] });
});
afterAll(() => jest.useRealTimers());
afterEach(() => setLocaleForTests("fr"));

const SCREENS = {
  en: { sessions: /All sports.*October/, stats: /You were active \d+ weeks? out of 12.*Totals.*Other measures/, records: /Longest distance/, moments: /On foot/, recap: /This week.*\bsessions?\b/ },
  de: { sessions: /Alle Sportarten.*Oktober/, stats: /von 12.*Weitere Werte/, records: /Längste Distanz/, moments: /Zu Fuß/, recap: /Diese Woche.*Einheit(en)?\b/ },
} as const;
describe.each(["en", "de"] as const)("Progrès in %s", (lang) => {
  beforeEach(() => setLocaleForTests(lang));
  test.each([
    ["sessions", () => journal()],
    ["stats", () => show(<ProgressScreen />)],
    ["records", () => show(<RecordsScreen />)],
    ["moments", () => show(<MomentsScreen />)],
    ["recap", () => show(<WeekRecap />)],
  ] as const)("%s: its own words, no French left", async (id, open) => {
    open();
    await act(async () => {});
    expect(words()).toMatch(SCREENS[lang][id]);
    noFrench();
  });
});

describe("numbers written by the website module", () => {
  test("French figures take the separators of the language, French stays as written", () => {
    expect(localDisplay("1\u202f234,5 kg")).toBe("1\u202f234,5 kg");
    setLocaleForTests("en");
    expect(localDisplay("1\u202f234,5 kg")).toBe("1,234.5 kg");
    expect(localDisplay("3 séances")).toBe("3 sessions");
    setLocaleForTests("de");
    expect(localDisplay("1\u202f234,5 kg")).toBe("1.234,5 kg");
    expect(localDisplay("1 séance")).toBe("1 Einheit");
  });
});
