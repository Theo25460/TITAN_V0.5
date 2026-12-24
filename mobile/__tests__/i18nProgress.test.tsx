/* C2 i18n — the Progress domain in English and German: Journal, Progress (weekly recap) and Records render in the chosen
   language, with the calendar and numbers of that language, and without the French texts of the screens. Synthetic data only. */
import { fireEvent, render, screen } from "@testing-library/react-native";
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
const { localDisplay } = require("../src/components/DisciplineAnalysisCard");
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

/** French texts of these screens that must never remain once English or German is chosen. */
const FRENCH = [/Cette semaine/, /séances?\b/, /Voir toutes les séances/, /Plus longue distance/, /Tous les sports/, /Tendances/, /Ma semaine, mon chapitre/, /Pas encore de record/, /octobre/];
const noFrench = () => {
  for (const re of FRENCH) expect(screen.queryAllByText(re)).toHaveLength(0);
};

beforeAll(() => {
  jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance", "hrtime"] });
});
afterAll(() => jest.useRealTimers());
afterEach(() => setLocaleForTests("fr"));

describe("English", () => {
  beforeEach(() => setLocaleForTests("en"));

  test("Journal: English labels and an English calendar month", () => {
    journal();
    expect(screen.getAllByText("All sports").length).toBeGreaterThan(0);
    // The month sections follow the English calendar (« October 2026 », never « octobre 2026 »).
    expect(screen.getAllByText(/October 2026/).length).toBeGreaterThan(0);
    noFrench();
  });

  test("Progress: the weekly recap is in English", () => {
    show(<ProgressScreen />);
    expect(screen.getAllByText("This week").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/\bsessions?\b/).length).toBeGreaterThan(0);
    noFrench();
  });

  test("Records: English record names", () => {
    show(<RecordsScreen />);
    expect(screen.getByText("Longest distance")).toBeTruthy();
    noFrench();
  });
});

describe("German", () => {
  beforeEach(() => setLocaleForTests("de"));

  test("Journal: German labels and a German calendar month", () => {
    journal();
    expect(screen.getAllByText("Alle Sportarten").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Oktober 2026/).length).toBeGreaterThan(0);
    noFrench();
  });

  test("Progress: the weekly recap is in German, with « Einheit » for a session", () => {
    show(<ProgressScreen />);
    expect(screen.getAllByText("Diese Woche").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Einheit(en)?\b/).length).toBeGreaterThan(0);
    noFrench();
    // « Tes questions » in German. The analysis readings further down stay the website module's French (reported, not checked here).
    fireEvent.press(screen.getByText("Trends"));
    expect(screen.getByText("Wohin geht meine Zeit?")).toBeTruthy();
    expect(screen.queryByText(/Où va mon temps/)).toBeNull();
  });

  test("Records: German record names", () => {
    show(<RecordsScreen />);
    expect(screen.getByText("Längste Distanz")).toBeTruthy();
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
