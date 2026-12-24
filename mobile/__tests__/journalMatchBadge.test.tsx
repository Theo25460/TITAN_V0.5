/* E4.1 — V162-06: the Android journal list carries the website's link badges (js/app/matches.js badge()): « À vérifier » when a
   linked import waits for confirmation, « Séparée », « N sources ». One titan_session_matches_v1 call for the whole list. */
import { render, screen, waitFor } from "@testing-library/react-native";
import type { TrainingLog } from "../src/core/types";

const mockState: { logs: TrainingLog[] } = { logs: [] };
const mockMatches = jest.fn();
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, isFetching: false, error: null, refetch: jest.fn() });
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), sessionMatches: (...a: unknown[]) => mockMatches(...a) }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() }) }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  const { Progress } = jest.requireActual("../src/core");
  return { ...actual, useLogs: () => ({ ...mockQ(mockState.logs), logs: mockState.logs, active: Progress.activeLogs(mockState.logs), archived: [], pending: [], confirmed: mockState.logs, coverage: null }) };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { JournalScreen } = require("../src/screens/progress/JournalScreen");
const { matchBadge } = require("../src/lib/matchBadge");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { QueryClient, QueryClientProvider } = require("@tanstack/react-query");
/* eslint-enable @typescript-eslint/no-require-imports */

const id = (i: number) => `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`;
const row = (i: number, date: string): TrainingLog => ({ id: id(i), user_id: "owner-a", sport: "running", category: "cardio", unit: "min", val: 30, xp: 10, revision: 1, archived_at: null, date, details: { duration: 30 }, syncStatus: "confirmed" }) as TrainingLog;
const link = (o: object) => ({ source: "strava", external_id: "x", status: "linked", log_id: id(0), ...o });
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const show = () => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <SafeAreaProvider initialMetrics={metrics}>
      <JournalScreen navigation={{ navigate: jest.fn(), setParams: jest.fn(), setOptions: jest.fn() }} route={{ key: "j", name: "Journal", params: {} }} />
    </SafeAreaProvider>
  </QueryClientProvider>,
);

beforeEach(() => { mockMatches.mockReset(); mockState.logs = [row(1, "2026-11-16T08:00:00Z"), row(2, "2026-11-17T08:00:00Z"), row(3, "2026-11-18T08:00:00Z")]; });

const rangee = (i: number) => String(screen.getByTestId(`seance-${id(i)}`).props.accessibilityLabel);

test("the list shows « À vérifier », « Séparée » and « 2 sources » from one call", async () => {
  mockMatches.mockResolvedValue([
    link({ linked_log_id: id(1), needs_review: true }),
    link({ external_id: "y", status: "imported", log_id: id(2) }),
    link({ external_id: "z", linked_log_id: id(3) }),
  ]);
  show();
  // What waits for the athlete stands out under the row; the other two are a detail of it.
  await waitFor(() => expect(screen.getByText("À vérifier")).toBeTruthy());
  expect(rangee(1)).toMatch(/, À vérifier$/);
  expect(rangee(2)).toMatch(/^Course à pied, .+, Séparée, 30/);
  expect(rangee(3)).toMatch(/^Course à pied, .+, 2 sources, 30/);
  expect(mockMatches).toHaveBeenCalledTimes(1);
  expect(mockMatches.mock.calls[0][0]).toBe("owner-a");
  expect(mockMatches.mock.calls[0][1]).toBeUndefined();
});

test("no link, no badge; an unreadable answer shows nothing", async () => {
  mockMatches.mockRejectedValue(new Error("offline"));
  show();
  await waitFor(() => expect(mockMatches).toHaveBeenCalled());
  for (const i of [1, 2, 3]) expect(rangee(i)).not.toMatch(/vérifier|Séparée|sources/);
  expect(matchBadge(id(9), [link({ linked_log_id: id(1) })])).toBeNull();
  expect(matchBadge(undefined, [link({})])).toBeNull();
});
