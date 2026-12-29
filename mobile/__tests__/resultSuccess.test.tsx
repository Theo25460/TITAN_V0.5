/* F7: a success is seen before it is read. A record: its very large amber figure, a summit above the others. A week kept: its summit.
   An ordinary session and a first one: nothing. 400 ms at most, and no movement when the phone asks for none. */
import { act, render, screen } from "@testing-library/react-native";
import { AccessibilityInfo, Animated, StyleSheet } from "react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { setLocaleForTests } from "../src/i18n";
import { colors, motion, textStyles } from "../src/theme/tokens";

const mock = { logs: [] as Record<string, unknown>[], target: 7, archived: [] as Record<string, unknown>[], complete: true };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), usePreventRemove: jest.fn(), useNavigation: () => ({ navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn() }) }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", isDiscovery: false }) }));
jest.mock("../src/data/hooks", () => ({
  useLogs: () => ({ logs: mock.logs, active: mock.logs, confirmed: mock.logs, archived: mock.archived, coverage: { complete: mock.complete } }),
  useProfile: () => ({ data: { level: 1, xp: 0, username: null } }),
  usePrefs: () => ({ weeklyGoalSessions: mock.target, cadencePauses: [] }),
  useSocial: () => ({ data: undefined }),
  useAdventure: () => ({ data: { owner: "owner-a", selected_world: null, level: 1, xp: 0, campaigns: [] }, isFetchedAfterMount: true, isFetching: false, isError: false }),
  useAdventureAction: () => ({ mutateAsync: jest.fn(async () => ({})) }),
  syncNow: jest.fn(async () => undefined),
}));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [], sending: false }), discard: jest.fn(), retryItem: jest.fn() }));
jest.mock("../src/data/receipts", () => ({ useReceipt: () => ({ log_id: "now", xp: 0, credits: 0, requested_xp: 0, level_after: 1, xp_after: 0, leveled_up: 0, reward_held: false }) }));
jest.mock("../src/data/api", () => ({ ...jest.requireActual("../src/data/api"), momentShare: jest.fn() }));
jest.mock("../src/ads/useSessionInterstitial", () => ({ useSessionInterstitial: () => async () => false }));
jest.mock("../src/lib/review", () => ({ maybeAskForReview: jest.fn(async () => false) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/network", () => ({ ...jest.requireActual("../src/lib/network"), useOnline: () => true }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { SessionResultScreen } = require("../src/screens/session/SessionResultScreen");
const { SummitRange } = require("../src/components/SummitRange");
/* eslint-enable @typescript-eslint/no-require-imports */

// The application writes the zone of the phone on every session it records (toPayload). Without it a session is read on the clock of Paris, and on a
// phone in UTC the week kept was the next one, on Sunday from 23:00 (22:00 in summer).
const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const run = (days: number, km: number, min: number) => { const d = new Date(Date.now() - days * 86400000).toISOString(), id = days ? `d${days}` : "now"; return { id, client_event_id: id, sport: "running", date: d, created_at: d, val: km, unit: "km", xp: 0, syncStatus: "confirmed", details: { duration: min, timezone } }; };
const nav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), setOptions: jest.fn(), setParams: jest.fn(), dispatch: jest.fn() };
const wrap = (node: React.ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider>{node}</ToastProvider></SafeAreaProvider>
  </QueryClientProvider>
);
const result = () => wrap(<SessionResultScreen navigation={nav} route={{ key: "r", name: "SessionResult", params: { eventId: "now" } }} />);
const BEFORE = [run(60, 14.2, 86), run(39, 9.4, 58), run(32, 8, 46)];
const hidden = { includeHiddenElements: true };
beforeEach(() => { setLocaleForTests("fr"); mock.target = 7; mock.archived = []; mock.complete = true; });

// F39 (changed on purpose): the amber is on the figure and the mountain, over the ground of the screen. Every result has a large figure now; the one of a record stays larger than any other.
test("a record: its amber figure on the ground of the screen, and one summit more", async () => {
  mock.logs = [...BEFORE, run(0, 15.8, 98)];
  render(result());
  await act(async () => {});
  expect(StyleSheet.flatten(screen.getByTestId("result-success-record").props.style).backgroundColor).toBe(colors.bg);
  expect(screen.getByTestId("result-measure").props.accessibilityLabel).toBe("Distance, 15,8 km");
  expect(StyleSheet.flatten(screen.getByText(/^15,8/).props.style)).toMatchObject({ fontSize: textStyles.figureGiant.fontSize, color: colors.am });
  expect(screen.getByTestId("result-summit", hidden)).toBeTruthy();
});

test("an ordinary session and a first one celebrate nothing", async () => {
  for (const logs of [[...BEFORE, run(0, 8.2, 60)], [run(0, 5, 31)]]) {
    mock.logs = logs;
    const view = render(result());
    await act(async () => {});
    expect(screen.queryByTestId(/^result-success-/)).toBeNull();
    expect(screen.queryByTestId("result-summit", hidden)).toBeNull();
    expect(StyleSheet.flatten(screen.getByText(/^(8,2|5)/).props.style).fontSize).toBeLessThan(textStyles.figureGiant.fontSize);
    view.unmount();
  }
});

test("the very first session is said, only when the whole journal is known and holds no other", async () => {
  const said = async (logs: Record<string, unknown>[], archived: Record<string, unknown>[] = [], complete = true) => {
    Object.assign(mock, { logs, archived, complete });
    const view = render(result());
    await act(async () => {});
    const found = screen.queryByText("Ta première séance est enregistrée.") !== null;
    view.unmount();
    return found;
  };
  expect(await said([run(0, 5, 31)])).toBe(true);
  expect(await said([run(0, 5, 31)], [], false)).toBe(false);
  expect(await said([run(0, 5, 31)], [run(50, 3, 20)])).toBe(false);
  expect(await said([run(50, 6, 40), run(0, 5, 31)])).toBe(false);
});

// F39 (changed on purpose): an ordinary session keeps the colour of its sport, the one of the start. Amber stays for a record alone.
test("the week kept puts its summit, on the colour of the sport", async () => {
  mock.logs = [...BEFORE, run(0, 8.2, 60)];
  mock.target = 1;
  render(result());
  await act(async () => {});
  expect(StyleSheet.flatten(screen.getByTestId("result-success-semaine").props.style).backgroundColor).toBe(colors.tintEndurance);
  expect(screen.getByTestId("result-range-semaine", hidden)).toBeTruthy();
});

test("a session refused or corrected while the screen is open takes its success back", async () => {
  mock.logs = [...BEFORE, run(0, 15.8, 98)];
  const view = render(result());
  await act(async () => {});
  expect(screen.getByTestId("result-success-record")).toBeTruthy();
  for (const log of [{ ...run(0, 15.8, 98), syncStatus: "error" }, run(0, 1.58, 12)]) {
    mock.logs = [...BEFORE, log];
    view.rerender(result());
    await act(async () => {});
    expect(screen.queryByTestId("result-success-record")).toBeNull();
    expect(screen.queryByTestId("result-summit", hidden)).toBeNull();
  }
});

test("the summit moves once, for 400 ms at most; with « reduce motion » it is already there", async () => {
  const timing = jest.spyOn(Animated, "timing"), range = [{ k: 0, x: 0, y: 40, l: 100, h: 60, dernier: false }, { k: 1, x: 90, y: 0, l: 160, h: 100, dernier: true }];
  const ty = () => StyleSheet.flatten(screen.getByTestId("result-summit", hidden).props.style).transform[0].translateY;
  const moving = render(<SummitRange range={range} kind="record" width={390} height={150} />);
  expect(timing).toHaveBeenCalledTimes(1);
  expect(timing.mock.calls[0]![1].duration).toBe(motion.ridge);
  expect(motion.ridge).toBeLessThanOrEqual(400);
  moving.unmount();
  timing.mockClear();
  const add = (AccessibilityInfo.addEventListener as jest.Mock).mock?.calls.find(([name]) => name === "reduceMotionChanged");
  expect(add).toBeTruthy();
  act(() => add![1](true));
  try {
    render(<SummitRange range={range} kind="record" width={390} height={150} />);
    expect(timing).not.toHaveBeenCalled();
    expect(ty()).toBe(0);
  } finally { act(() => add![1](false)); timing.mockRestore(); }
});
