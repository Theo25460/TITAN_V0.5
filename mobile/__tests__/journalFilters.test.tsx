/* B2 SIM-10 — Journal on Android: the filters in force are shown, each removable on its own, and all at once from two.
   Synthetic sessions only; the real screen, the real shared rules. */
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { TrainingLog } from "../src/core/types";

const mockState: { logs: TrainingLog[]; archived: TrainingLog[] } = { logs: [], archived: [] };
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn() });
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() }) }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  const { Progress } = jest.requireActual("../src/core");
  return {
    ...actual,
    useLogs: () => ({ ...mockQ(mockState.logs), logs: mockState.logs, active: Progress.activeLogs(mockState.logs), archived: mockState.archived, pending: [], confirmed: mockState.logs, coverage: null }),
    useProfile: () => mockQ({ id: "owner-a", is_elite: false }),
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { JournalScreen } = require("../src/screens/progress/JournalScreen");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const row = (i: number, sport: string, date: string, o: Partial<TrainingLog> = {}): TrainingLog => ({
  id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`, user_id: "owner-a", sport, category: "cardio", unit: "min", val: 30, xp: 10, revision: 1, archived_at: null, date, details: { duration: 30 }, ...o,
}) as TrainingLog;
const show = (params: object, nav: object) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <SafeAreaProvider initialMetrics={metrics}>
        <JournalScreen navigation={nav} route={{ key: "j", name: "Journal", params }} />
      </SafeAreaProvider>
    </QueryClientProvider>,
  );

beforeEach(() => {
  mockState.logs = [row(1, "running", "2026-11-16T08:00:00Z"), row(2, "yoga", "2026-11-17T08:00:00Z"), row(3, "running", "2026-11-03T08:00:00Z")];
  mockState.archived = [row(9, "cycling", "2026-10-01T08:00:00Z", { archived_at: "2026-11-01T08:00:00Z" })];
});

test("no filter, no filter bar", () => {
  show({}, { navigate: jest.fn(), setParams: jest.fn() });
  expect(screen.queryByTestId("journal-active-filters")).toBeNull();
});

test("a sport filter is named and removed by itself", () => {
  show({}, { navigate: jest.fn(), setParams: jest.fn() });
  fireEvent.press(screen.getByLabelText("Course à pied"));
  expect(screen.getByTestId("journal-active-filters")).toBeTruthy();
  expect(screen.getByText(/^1 filtre actif · 2 séances affichées$/)).toBeTruthy();
  expect(screen.getByLabelText("Retirer le filtre sport : Course à pied")).toBeTruthy();
  expect(screen.queryByTestId("journal-clear-all")).toBeNull();
  fireEvent.press(screen.getByTestId("journal-clear-sport"));
  expect(screen.queryByTestId("journal-active-filters")).toBeNull();
});

test("the week and the sport: each one leaves alone, « Tout effacer » removes both", () => {
  const setParams = jest.fn();
  const weekStart = Date.parse("2026-11-16T00:00:00Z");
  show({ weekStart }, { navigate: jest.fn(), setParams });
  fireEvent.press(screen.getByLabelText("Yoga"));
  expect(screen.getByText(/^2 filtres actifs · 1 séance affichée$/)).toBeTruthy();
  expect(screen.getByLabelText(/^Retirer le filtre semaine du /)).toBeTruthy();
  // Removing the sport keeps the week.
  fireEvent.press(screen.getByTestId("journal-clear-sport"));
  expect(setParams).not.toHaveBeenCalled();
  expect(screen.getByText(/^1 filtre actif · 2 séances affichées$/)).toBeTruthy();
  // Removing the week asks the navigator to drop it, nothing else.
  fireEvent.press(screen.getByTestId("journal-clear-week"));
  expect(setParams).toHaveBeenCalledWith({ weekStart: undefined });
  // Both again, then all at once.
  fireEvent.press(screen.getByLabelText("Yoga"));
  fireEvent.press(screen.getByTestId("journal-clear-all"));
  expect(setParams).toHaveBeenCalledTimes(2);
  expect(screen.getByText(/^1 filtre actif · 2 séances affichées$/)).toBeTruthy(); // the week param is the navigator's: still set in this test
});

test("the archives are a filter too, and leaving them returns to the journal", () => {
  show({}, { navigate: jest.fn(), setParams: jest.fn() });
  fireEvent.press(screen.getByLabelText("Archives (1)"));
  expect(screen.getByLabelText("Retirer le filtre archives")).toBeTruthy();
  expect(screen.getByText(/^1 filtre actif · 1 séance affichée$/)).toBeTruthy();
  fireEvent.press(screen.getByTestId("journal-clear-archives"));
  expect(screen.queryByTestId("journal-active-filters")).toBeNull();
  expect(screen.getByLabelText("Journal (3)").props.accessibilityState).toMatchObject({ selected: true });
});

test("E4.1 (E2 R-30): an applied filter is never cut — its label may wrap within the row", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { setLocaleForTests } = require("../src/i18n");
  setLocaleForTests("de");
  try {
    show({ weekStart: Date.parse("2026-11-16T00:00:00Z") }, { navigate: jest.fn(), setParams: jest.fn() });
    const chip = screen.getByTestId("journal-clear-week");
    const texts = chip.findAll((n: { type: unknown; props: { numberOfLines?: number; children?: unknown } }) => n.type === "Text" && typeof n.props.children === "string");
    expect(texts.length).toBeGreaterThan(0);
    for (const x of texts) expect(x.props.numberOfLines).toBeUndefined();
  } finally { setLocaleForTests("fr"); }
});
