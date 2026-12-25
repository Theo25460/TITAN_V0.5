/* AUD-23: a week that was held, the common quest and the world goal on the phone — read from the server's RPCs, joined on purpose. The quests
   of the week and of the month, the season and the titles are proven in Aventure: adventureMap (« three quests at most »), adventureNotebook
   (« the season », « badges »). */
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { Text } from "react-native";
import { Alone, plain } from "../test-fixtures/stack";
import { EventsScreen, EventsTeaser, useEventsTeaser } from "../src/screens/community/EventsScreen";

const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
const mockNet = { online: true };
jest.mock("../src/lib/network", () => ({ useOnline: () => mockNet.online, isOnline: () => mockNet.online }));

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } };
const today = new Date().toISOString().slice(0, 10);
let data: Record<string, unknown>;
const calls: [string, unknown][] = [], goes: unknown[][] = [];
const page = () => show(<Alone screen={EventsScreen as never} navigate={(...a) => void goes.push(a)} />);
const names = () => calls.map(([n]) => n);
const slow = { timeout: 10_000 };
jest.setTimeout(30_000);

function show(ui: React.ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
}

beforeEach(() => {
  calls.length = 0; goes.length = 0; mockNet.online = true;
  data = {
    // B2 FF-05: the common quest and the world goal each sit behind their server flag (closed by default).
    titan_feature_flags_v1: { flags: { "screens.commonquest": true, "screens.worldgoal": true } },
    titan_common_quest_v1: { id: "q1", title: "Le relais du dimanche", detail: "Chaque jour compte.", weekStart: today, endsAt: new Date(Date.now() + 3 * 86400000).toISOString(), target: 1500, minutes: 420, members: 7, joined: false, mine: 0, state: "open" },
    titan_cadence_week_status_v1: { current: { week: today, days: 1, target: 3, held: false, claimed: false, reward: 50 }, previous: { week: "2026-11-09", days: 3, target: 3, held: true, claimed: false, reward: 50 } },
    titan_world_goal_v1: { id: "g1", title: "L’ascension de l’hiver", detail: null, startsOn: today, endsOn: today, levels: [5000, 15000, 40000], minutes: 6200, members: 40, joined: true, mine: 180, level: 1, state: "open" },
  };
  mockRpc.mockImplementation((name: string, args: unknown) => ({
    setHeader: () => {
      calls.push([name, args]);
      return Promise.resolve(name in data ? { data: data[name], error: null } : { data: { ok: true }, error: null });
    },
  }));
});

test("what can be collected, then what can be joined, and only the first has the full button", async () => {
  page();
  expect(await screen.findByText("Semaine dernière tenue", undefined, slow)).toBeTruthy();
  expect(plain(screen.getByTestId("held-2026-11-09").findAllByType("Text" as never).map((x) => x.props.children))).toMatch(/3 jours actifs sur 3/);
  expect(await screen.findByText("Le relais du dimanche", undefined, slow)).toBeTruthy();
  expect(screen.getByText("L’ascension de l’hiver")).toBeTruthy();
  expect(within(screen.getByTestId("world-goal")).getByText(/Premier palier atteint/)).toBeTruthy();
  expect(screen.getByTestId("leave-world-goal")).toBeTruthy();
});

test("joining the common quest and leaving the world goal call the server, and only what changed is read again", async () => {
  page();
  fireEvent.press(await screen.findByTestId("join-common-quest", undefined, slow));
  await waitFor(() => expect(calls).toContainEqual(["titan_common_quest_join_v1", { p_quest: "q1", p_join: true }]), slow);
  await waitFor(() => expect(names().filter((n) => n === "titan_common_quest_v1")).toHaveLength(2), slow);
  expect(names().filter((n) => n === "titan_world_goal_v1")).toHaveLength(1);
  await waitFor(() => expect(screen.getByTestId("leave-world-goal").props.accessibilityState?.disabled).toBeFalsy(), slow);
  fireEvent.press(screen.getByTestId("leave-world-goal"));
  await waitFor(() => expect(calls).toContainEqual(["titan_world_goal_join_v1", { p_goal: "g1", p_join: false }]), slow);
});

test("the page reads what it shows and nothing more: not the quests, the season nor the titles, which are in Aventure", async () => {
  page();
  await screen.findByTestId("common-quest", undefined, slow);
  await screen.findByTestId("world-goal", undefined, slow);
  expect(names().sort()).toEqual(["titan_cadence_week_status_v1", "titan_common_quest_v1", "titan_feature_flags_v1", "titan_world_goal_v1"]);
  for (const id of ["season", "quest-week", "quest-month", "expedition-archive"]) expect(screen.queryByTestId(id)).toBeNull();
});

test("a missing RPC only hides its part; a failure is said, with a way to try again", async () => {
  mockRpc.mockImplementation((name: string) => ({
    setHeader: () => Promise.resolve(name === "titan_world_goal_v1" ? { data: null, error: { code: "PGRST202", message: "Could not find the function" } } : name === "titan_common_quest_v1" ? { data: null, error: { message: "boom" } } : { data: data[name], error: null }),
  }));
  page();
  expect(await screen.findByText("Réessayer", undefined, slow)).toBeTruthy();
  expect(screen.getByText("Semaine dernière tenue")).toBeTruthy();
  expect(screen.queryByTestId("world-goal")).toBeNull();
});

test("nothing for now: one sentence, and the challenges a tap away; offline, it does not say « nothing »", async () => {
  Object.assign(data, { titan_common_quest_v1: null, titan_world_goal_v1: null, titan_cadence_week_status_v1: null });
  const view = page();
  expect(await screen.findByText("Rien en ce moment.", undefined, slow)).toBeTruthy();
  fireEvent.press(screen.getByText("Voir les défis"));
  expect(goes).toEqual([["Tabs", { screen: "Community", params: { vue: "defis" } }]]);
  view.unmount();
  mockNet.online = false;
  mockRpc.mockImplementation(() => ({ setHeader: () => Promise.resolve({ data: null, error: { message: "Failed to fetch" } }) }));
  page();
  expect(await screen.findByText("Impossible de lire ta semaine.", undefined, slow)).toBeTruthy();
  expect(screen.queryByText("Rien en ce moment.")).toBeNull();
});

test("the QG teaser points at what can be claimed first: a held week, then the common quest, never what the page does not show", async () => {
  const onPress = jest.fn();
  show(<EventsTeaser onPress={onPress} />);
  fireEvent.press(await screen.findByTestId("events-teaser"));
  expect(screen.getByText(/Semaine tenue : récupère \+50 crédits/)).toBeTruthy();
  expect(onPress).toHaveBeenCalled();
  expect(names()).not.toContain("titan_periodic_quests_v1");
  expect(names()).not.toContain("titan_season_v1");
});

test("a held week is claimed once for 50 credits (AUD-25)", async () => {
  page();
  const button = await screen.findByTestId("claim-held-2026-11-09", undefined, slow);
  expect(button.props.accessibilityLabel ?? plain(screen.getByText(/Récupérer/).props.children)).toMatch(/Récupérer \+50.crédits/);
  data.titan_cadence_week_status_v1 = { ...(data.titan_cadence_week_status_v1 as object), previous: { week: "2026-11-09", days: 3, target: 3, held: true, claimed: true, reward: 50 } };
  fireEvent.press(button); fireEvent.press(button);
  await waitFor(() => expect(screen.queryByTestId("claim-held-2026-11-09")).toBeNull(), slow);
  expect(calls.filter(([n]) => n === "titan_cadence_week_claim_v1")).toEqual([["titan_cadence_week_claim_v1", { p_week: "2026-11-09" }]]);
});

test("FF-05: with their flags closed (the default), the common quest and the world goal are neither shown nor read", async () => {
  data.titan_feature_flags_v1 = { flags: {} };
  const view = page();
  expect(await screen.findByText("Semaine dernière tenue", undefined, slow)).toBeTruthy();
  expect(screen.queryByText("Le relais du dimanche")).toBeNull();
  expect(screen.queryByText("L’ascension de l’hiver")).toBeNull();
  expect(names()).not.toContain("titan_common_quest_v1");
  expect(names()).not.toContain("titan_world_goal_v1");
  view.unmount();
  // One flag open shows its part alone.
  data.titan_feature_flags_v1 = { flags: { "screens.worldgoal": true } };
  page();
  expect(await screen.findByText("L’ascension de l’hiver", undefined, slow)).toBeTruthy();
  expect(screen.queryByText("Le relais du dimanche")).toBeNull();
});

test("FF-05: the QG teaser never announces a closed common quest", async () => {
  data.titan_feature_flags_v1 = { flags: {} };
  data.titan_cadence_week_status_v1 = null;
  const view = show(<EventsTeaser onPress={jest.fn()} />);
  await waitFor(() => expect(calls.some(([n]) => n === "titan_feature_flags_v1")).toBe(true));
  await waitFor(() => expect(names()).toContain("titan_cadence_week_status_v1"));
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("events-teaser")).toBeNull();
  view.unmount();
  data.titan_feature_flags_v1 = { flags: { "screens.commonquest": true } };
  show(<EventsTeaser onPress={jest.fn()} />);
  expect(await screen.findByText("Quête commune : Le relais du dimanche")).toBeTruthy();
});

// E4.1 (REPO-B1-19): the QG showed the teaser and, just under it, a second door to the same events page. It now shows one or
// the other, from the same answer (useEventsTeaser), as HomeScreen does.
test("Accueil has one events door: the teaser when there is something to say, otherwise the plain row", async () => {
  function Door() {
    const teaser = useEventsTeaser();
    return teaser ? <EventsTeaser onPress={jest.fn()} /> : <Text testID="qg-events">Événements</Text>;
  }
  show(<Door />);
  expect(await screen.findByTestId("events-teaser")).toBeTruthy();
  expect(screen.queryByTestId("qg-events")).toBeNull();
  const src = require("fs").readFileSync(require("path").join(__dirname, "../src/screens/home/HomeScreen.tsx"), "utf8"); // eslint-disable-line @typescript-eslint/no-require-imports
  expect(src).toMatch(/eventsTeaser \? <EventsTeaser[\s\S]{0,200}: <Access last icon="flag"[\s\S]{0,300}testID="qg-events"/);
});
