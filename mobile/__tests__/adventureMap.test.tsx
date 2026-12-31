/* L5 — the Aventure tab on Android and iOS: the map of one world, one mission, one button. The data layer is the real one; the server
   below follows the rules of the website's fake (tests/e2e/_aventure.mjs): a start, a claim, the world in front, the quests, the places. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";
import type { ReactTestInstance } from "react-test-renderer";
import { opened, textIn } from "../test-fixtures/adventure";
import { REFERENCE_NOW, logs } from "../test-fixtures/data";
import { Carte, Codex } from "../src/core";
import { setLocaleForTests } from "../src/i18n";
import { IconButton, TARGET } from "../src/ui/Button";
import { ScreenHead } from "../src/ui/Rows";
import { loadQueue } from "../src/data/queue";

type Part = { id: string; tier: string; chapter: number; route: string; started_at: string | null; completed_at: null; target: number; effort_target: number; evidence: { days: number; effort: number; source_ids: string[] } };
const part = (id: string, chapter = 0, o: Partial<Part> = {}): Part => ({ id, tier: "free", chapter, route: "rhythm", started_at: chapter ? "2026-11-01T08:00:00Z" : null, completed_at: null, target: chapter ? 3 : 0, effort_target: 0, evidence: { days: 0, effort: 0, source_ids: [] }, ...o });
const snap = (campaigns: Part[], o: object = {}) => ({ version: 2, owner: "owner-a", generated_at: "2026-11-15T18:00:00Z", level: 4, xp: 820, credits: 10, next_level_xp: 3027, plus: true, avatar: "keeper", selected_world: "aube", revision: 5, campaigns, rewards: [], ...o });
const four = (...given: Part[]) => ["aube", "marees", "forge", "aurores"].map((id) => given.find((x) => x.id === id) ?? part(id));
const week = (o: object = {}) => ({ kind: "constancy", scope: "week", period_start: "2026-11-09", target: { days: 3, sessions: 3 }, progress: { days: 1, sessions: 1 }, complete: false, claimed: false, ...o });
const month = (o: object = {}) => ({ kind: "multisport", scope: "month", period_start: "2026-11-01", target: { days: 6, sports: 3 }, progress: { days: 2, sports: 2 }, complete: false, claimed: false, ...o });
const PLACES = [["a", 10000, "aube", "La première trace"], ["b", 30000, "aube", "Le refuge des cèdres"], ["d", 1000000, "marees", "Les cartes des marées"]] as const;
const places = (totalSteps: number, found: number) => ({ version: 1, owner: "owner-a", configVersion: 1, totalSteps, goal: 30000000, today: null, discoveries: PLACES.map(([id, steps, world, name], i) => ({ id, steps, world, name, story: `Récit de ${name}.`, kind: "milestone", earnedAt: i < found ? "2026-11-05T12:00:00Z" : null })), career: { level: 4, milestones: [] } });

const mockServer = { snapshot: null as unknown as ReturnType<typeof snap>, quests: null as unknown, places: null as unknown, fail: {} as Record<string, string>, calls: [] as [string, Record<string, unknown>][] };
function mockServe(name: string, args: Record<string, unknown>) {
  const s = mockServer; s.calls.push([name, args]);
  const code = s.fail[args.p_action as string] ?? s.fail[name];
  if (code) return { data: null, error: { message: code, code } };
  const data = (x: unknown) => ({ data: JSON.parse(JSON.stringify(x)), error: null });
  switch (name) {
    case "titan_adventure_snapshot": return data(s.snapshot);
    case "titan_adventure_action": {
      const c = s.snapshot.campaigns.find((x) => x.id === args.p_world)!;
      if (args.p_action === "start" && !c.chapter) Object.assign(c, { chapter: 1, target: 1, route: args.p_route, started_at: new Date().toISOString() });
      if (args.p_action === "claim" && c.evidence.days >= c.target) { (s.snapshot.rewards as object[]).push({ world: c.id, chapter: c.chapter, earned_at: "2026-11-15T18:00:00Z" }); Object.assign(c, { chapter: c.chapter + 1, evidence: { days: 0, effort: 0, source_ids: [] } }); }
      if (args.p_action === "select" || args.p_action === "start") s.snapshot.selected_world = c.id;
      s.snapshot.revision += 1;
      return data(s.snapshot);
    }
    case "titan_periodic_quests_v1": return data(s.quests);
    case "titan_periodic_quest_claim_v1": (s.quests as Record<string, { claimed: boolean }>)[args.p_scope as string]!.claimed = true; return data({ ok: true });
    case "titan_journey_snapshot_v1": return data(s.places);
    case "titan_journey_sync_v1": s.places = places((s.places as { totalSteps: number }).totalSteps, PLACES.filter(([, steps]) => steps <= (s.places as { totalSteps: number }).totalSteps).length); return data(s.places);
    case "titan_adventure_campaign_snapshot_v1": return data({ version: 1, owner: "owner-a", world: args.p_world, active: false, chapter: 1, target: 15, days: 0, effort: 0, milestones: [], rewards: [], familyTitles: [] });
    case "titan_adventure_quests_v1": return data({ contract: 1, owner: "owner-a", clues: [], chains: [] });
    default: return { data: null, error: { message: `Could not find the function public.${name}`, code: "PGRST202" } };
  }
}
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: (name: string, args: Record<string, unknown>) => ({ setHeader: () => Promise.resolve(mockServe(name, args ?? {})) }),
} }));
const mockNav = { navigate: jest.fn(), goBack: jest.fn() };
let mockFocused = true, mockOnline = true;
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, useIsFocused: () => mockFocused }));
let mockOwner = "owner-a";
jest.mock("../src/data/auth", () => ({ useOwner: () => mockOwner, useAuth: () => ({ status: "signedIn", owner: mockOwner }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockOnline, isOnline: () => mockOnline, onReconnect: () => () => undefined }));
jest.mock("../src/lib/motion", () => ({ useReducedMotion: () => true, reducedMotion: () => true }));
let mockLogs: unknown[] = [];
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  return { ...actual, useLogs: () => ({ data: mockLogs, logs: mockLogs, active: mockLogs, archived: [], pending: [], confirmed: mockLogs }), usePrefs: () => actual.prefsOf(null) };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { AdventureScreen } = require("../src/screens/adventure/AdventureScreen");
const { ToastProvider } = require("../src/components/Toast");
const { WorldScreen, SentiersScreen } = require("../src/screens/adventure/WorldScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const sent = (name: string) => mockServer.calls.filter(([n]) => n === name);
const asked = () => sent("titan_adventure_action").map(([, a]) => [a.p_action, a.p_world, a.p_action === "claim" ? a.p_chapter : a.p_route]);
const FRAME = { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 760 } } };
/** The phone gives the sizes: the map then draws itself. */
const laid = async () => { await act(async () => { fireEvent(screen.getByTestId("adventure-map"), "layout", FRAME); }); };
async function show(ui = <AdventureScreen />) { const view = opened(ui); await screen.findByTestId(/^mission-(ferme|preparation|choix|fini|pret|depart|encours)$/); await laid(); return view; }

beforeAll(() => { jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance"] }); });
afterAll(() => { jest.useRealTimers(); });
beforeEach(async () => {
  await AsyncStorage.clear(); await loadQueue("owner-a");
  Object.assign(mockServer, { snapshot: snap(four(part("aube", 4, { evidence: { days: 1, effort: 60, source_ids: [] } }))), quests: { version: 1, week: week(), month: month(), souvenirs: { weeks: 0, months: 0 } }, places: places(12000, 1), fail: {}, calls: [] });
  mockFocused = true; mockOnline = true; mockLogs = []; mockOwner = "owner-a"; mockNav.navigate.mockClear(); mockNav.goBack.mockClear();
});
afterEach(() => setLocaleForTests("fr"));

test("one world, one mission, one button: what to do is one sentence, with one counter", async () => {
  await show();
  expect(textIn("adventure-head")).toBe("La vallée de l’Aube | 3 balises sur 9");
  const mission = within(screen.getByTestId("adventure-main"));
  expect(mission.getByText(Codex.worlds[0]!.chapters[3]!.name)).toBeTruthy();
  expect(mission.getByText(/^Encore 2 jours de sport pour la balise 4\.$/)).toBeTruthy();
  expect(mission.getAllByRole("progressbar")).toHaveLength(1);
  expect(mission.getByRole("progressbar").props.accessibilityValue).toEqual({ min: 0, max: 3, now: 1 });
  expect(mission.getAllByRole("button").map((b) => b.props.testID)).toEqual(["mission-session", "mission-quests"]);
  fireEvent.press(mission.getByTestId("mission-session"));
  expect(mockNav.navigate).toHaveBeenCalledWith("NewSession");
  // Nothing was asked of the server but readings.
  expect(asked()).toEqual([]);
});

test("the map takes the screen: nine beacons, 48 points or more each, none over another, and only the one in progress is large", async () => {
  await show();
  const box = (n: number) => StyleSheet.flatten(screen.getByTestId(`beacon-${n}`).props.style) as { left: number; top: number; width: number; height: number };
  for (const width of [320, 360, 390, 412]) {
    await act(async () => { fireEvent(screen.getByTestId("adventure-map"), "layout", { nativeEvent: { layout: { width, height: 640 } } }); });
    const all = Array.from({ length: 9 }, (_, i) => box(i + 1));
    for (const [i, a] of all.entries()) {
      expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(TARGET);
      expect(a.left).toBeGreaterThanOrEqual(0); expect(a.left + a.width).toBeLessThanOrEqual(width);
      for (const b of all.slice(i + 1)) {
        const centres = Math.hypot(a.left + a.width / 2 - b.left - b.width / 2, a.top + a.height / 2 - b.top - b.height / 2);
        expect(centres).toBeGreaterThan(24 + 24 * 0.75); // two discs of 48 never hide the middle of one another
      }
    }
  }
  // A beacon to come is read, not opened; the lit ones and the one in progress open their sheet.
  expect(screen.getByTestId("beacon-5").props.accessibilityLabel).toBe("Balise 5, à venir");
  expect(screen.getByTestId("beacon-5").props.accessibilityRole).toBe("image");
  expect(screen.getByTestId("beacon-4").props.accessibilityLabel).toMatch(/^Balise 4, .*, en cours$/);
  // The first three paths are walked, the others are still to walk.
  expect(screen.queryAllByTestId(/^world-path-earned-/)).toHaveLength(3);
});

test("on a tablet the path takes the height of the screen, and the mission covers none of its beacons", async () => {
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions");
  for (const [width, height] of [[700, 900], [768, 936], [834, 1024], [1024, 1278], [1112, 746]] as const) {
    phone.mockReturnValue({ width, height, scale: 2, fontScale: 1 });
    const view = await show();
    const layout = (id: string, size: object) => act(async () => { fireEvent(screen.getByTestId(id), "layout", { nativeEvent: { layout: size } }); });
    await layout("adventure-map", { width, height }); await layout("adventure-head", { width, height: 95 }); await layout("adventure-main", { width: 380, height: 280 });
    const aside = StyleSheet.flatten(screen.getByTestId("adventure-main").props.style) as { width: number; right: number; bottom: number };
    const box = (n: number) => StyleSheet.flatten(screen.getByTestId(`beacon-${n}`).props.style) as { left: number; top: number; width: number; height: number };
    for (let n = 1; n <= 9; n++) {
      const b = box(n), over = b.left + b.width > width - aside.right - aside.width && b.top + b.height > height - aside.bottom - 280;
      expect([width, n, over, b.top >= 95, b.top + b.height <= height]).toEqual([width, n, false, true, true]);
    }
    expect(box(1).top - box(9).top).toBeGreaterThan(height * 0.55);
    view.unmount();
  }
  phone.mockRestore();
});

test("a lit beacon says when and with which session, the one in progress what is missing; no story names a gain", async () => {
  mockLogs = [logs[0]];
  mockServer.snapshot = snap(four(part("aube", 2, { target: 3, evidence: { days: 0, effort: 0, source_ids: [] } })), { rewards: [{ world: "aube", chapter: 1, earned_at: "2026-11-10T08:00:00Z", source_ids: [String(logs[0]!.id)] }] });
  await show();
  fireEvent.press(screen.getByTestId("beacon-1"));
  expect(textIn("beacon-sheet")).toMatch(/Allumée le 10 novembre 2026/);
  fireEvent.press(screen.getByTestId("beacon-session-1"));
  expect(mockNav.navigate).toHaveBeenCalledWith("SessionDetail", { id: String(logs[0]!.id) });
  fireEvent.press(screen.getByTestId("beacon-2"));
  expect(textIn("beacon-sheet")).toMatch(/Bouge 3 jours pour la balise 2\./);
  for (const w of Codex.worlds) for (const c of w.chapters) { expect(c.story).not.toMatch(/\bXP\b|crédit|disponib/i); expect(c.practice).not.toMatch(/\bXP\b|crédit/i); }
});

test("the guardian keeps the same sheet, with a name and no picture; it asks for one thing on the map and says both, one line each, in its sheet", async () => {
  mockServer.snapshot = snap(four(part("marees", 9, { target: 3, effort_target: 150, evidence: { days: 2, effort: 20, source_ids: [] } })), { selected_world: "marees" });
  await show();
  const mission = within(screen.getByTestId("adventure-main"));
  expect(mission.getByText("La Gardienne des courants")).toBeTruthy(); expect(mission.UNSAFE_queryAllByProps({ resizeMode: "cover", testID: "mission-guardian" })).toHaveLength(0);
  expect(mission.getByText(/^Encore 130 min d’effort pour la balise 9\.$/)).toBeTruthy();
  expect(mission.getAllByRole("progressbar")).toHaveLength(1);
  fireEvent.press(screen.getByTestId("beacon-9"));
  expect(textIn("beacon-conditions")).toMatch(/2 jours sur 3[\s\S]*20 min sur 150/);
});

test("a new account: the adventure starts by itself at the first opening, once; the mission says what the next session does", async () => {
  mockServer.snapshot = snap(four(), { level: 1, xp: 0, plus: false });
  opened(<AdventureScreen />);
  await waitFor(() => expect(asked()).toEqual([["start", "aube", "rhythm"]]));
  await screen.findByTestId("mission-depart");
  expect(textIn("adventure-main")).toMatch(/Ta prochaine séance compte pour la première balise\./);
  await act(async () => { await new Promise((go) => setTimeout(go, 30)); });
  expect(asked()).toHaveLength(1);
});

test("a start that fails holds nothing back: the session button stays, and the next opening asks again", async () => {
  mockServer.snapshot = snap(four(), { level: 1, xp: 0 }); mockServer.fail = { start: "NETWORK" };
  const first = opened(<AdventureScreen />);
  await waitFor(() => expect(textIn("adventure-main")).toMatch(/L’aventure n’a pas encore démarré\. Ta prochaine séance la lancera\./));
  expect(screen.getByTestId("mission-session")).toBeTruthy();
  await laid();
  // La première balise est mise en avant avant même le départ, comme sur le site ; elle s'ouvre (F39).
  expect(screen.getByTestId("beacon-1").props.accessibilityRole).toBe("button");
  expect(screen.getByTestId("beacon-2").props.accessibilityRole).toBe("image");
  fireEvent.press(screen.getByTestId("beacon-1"));
  expect(await screen.findByTestId("beacon-sheet")).toBeTruthy();
  first.unmount(); mockServer.fail = {};
  opened(<AdventureScreen />);
  await screen.findByTestId("mission-depart");
});

describe("a start that keeps failing (F1)", () => {
  /** The real waits are 30 seconds, 2 minutes and 10 minutes: each one is noted here, then shortened. */
  let wait: jest.SpyInstance<number, [number]>, real: number[] = [];
  const rest = (ms: number) => act(async () => { await new Promise((go) => setTimeout(go, ms)); });
  const shorten = (ms: number) => { const attente = Carte.attente; real = []; wait = jest.spyOn(Carte, "attente").mockImplementation((n) => { real.push(attente(n)); return ms; }); };
  beforeEach(() => { mockServer.snapshot = snap(four(), { level: 1, xp: 0 }); mockServer.fail = { start: "NETWORK" }; });
  afterEach(() => wait.mockRestore());

  test("it is asked again by itself after 30 seconds, 2 minutes, then every 10 minutes, and stops once the adventure has begun", async () => {
    shorten(40);
    opened(<AdventureScreen />);
    // The tries follow each other every 45 ms or so, and waitFor looks every 50 ms: it can see three, then five. So never « exactly four » here.
    await waitFor(() => expect(asked().length).toBeGreaterThanOrEqual(4));
    expect(real.slice(0, 3)).toEqual([30_000, 120_000, 600_000]);
    expect(new Set(real.slice(2))).toEqual(new Set([600_000]));
    expect(asked().every((a) => a.join() === "start,aube,rhythm")).toBe(true);
    mockServer.fail = {};
    await screen.findByTestId("mission-depart");
    const n = asked().length;
    await rest(120);
    expect(asked()).toHaveLength(n);
    expect(screen.queryByTestId("mission-restart")).toBeNull();
  });

  test("« Réessayer » asks at once, one call per gesture; without a gesture nothing leaves before its turn", async () => {
    shorten(600_000);
    opened(<AdventureScreen />);
    const again = await screen.findByTestId("mission-restart");
    await rest(80);
    expect(asked()).toHaveLength(1);
    expect(screen.getByTestId("mission-session")).toBeTruthy();
    fireEvent.press(again); fireEvent.press(again);
    await waitFor(() => expect(asked()).toHaveLength(2));
    await rest(80);
    expect(asked()).toHaveLength(2);
    mockServer.fail = {};
    fireEvent.press(screen.getByTestId("mission-restart"));
    await screen.findByTestId("mission-depart");
  });

  test("a screen that is no longer in front, or offline, asks for nothing", async () => {
    shorten(40);
    const view = opened(<AdventureScreen />);
    await screen.findByTestId("mission-restart");
    mockOnline = false;
    view.rerender(<AdventureScreen />);
    await rest(20);
    const n = asked().length;
    await rest(150);
    expect(asked()).toHaveLength(n);
    expect(screen.queryByTestId("mission-restart")).toBeNull();
    view.unmount();
    await rest(100);
    expect(asked()).toHaveLength(n);
  });
});

test("a beacon that is ready lights by itself, once, on the full-screen moment; a refusal brings the button back", async () => {
  mockServer.snapshot = snap(four(part("aube", 4, { evidence: { days: 3, effort: 90, source_ids: [] } })));
  await show();
  expect(await screen.findByTestId("beacon-moment")).toBeTruthy();
  expect(asked()).toEqual([["claim", "aube", 4]]);
  await act(async () => { fireEvent.press(screen.getByTestId("beacon-continue")); });
  expect(screen.queryByTestId("beacon-moment")).toBeNull();
  expect(textIn("adventure-head")).toMatch(/4 balises sur 9/);
  screen.unmount();
  mockServer.calls = []; mockServer.fail = { claim: "QUEST_INCOMPLETE" };
  mockServer.snapshot = snap(four(part("aube", 4, { evidence: { days: 3, effort: 90, source_ids: [] } })));
  await show();
  expect(await screen.findByTestId("mission-refusal")).toBeTruthy(); expect(screen.queryByTestId("beacon-moment")).toBeNull();
  expect(asked()).toHaveLength(1);
  mockServer.fail = {};
  await act(async () => { fireEvent.press(screen.getByTestId("mission-light")); });
  expect(await screen.findByTestId("beacon-moment")).toBeTruthy();
});

test("three quests at most; a finished one gives its badge by itself, once", async () => {
  mockServer.quests = { version: 1, week: week({ complete: true, progress: { days: 3, sessions: 3 } }), month: month(), souvenirs: { weeks: 0, months: 0 } };
  await show();
  await waitFor(() => expect(sent("titan_periodic_quest_claim_v1").map(([, a]) => a.p_scope)).toEqual(["week"]));
  await waitFor(() => expect(sent("titan_periodic_quests_v1")).toHaveLength(2));
  fireEvent.press(screen.getByTestId("mission-quests"));
  const rows = within(screen.getByTestId("quests-sheet")).getAllByTestId(/^quest-/);
  expect(rows.length).toBeGreaterThan(1); expect(rows.length).toBeLessThanOrEqual(3);
  expect(textIn("quest-semaine")).toMatch(/Gagné/);
  expect(sent("titan_periodic_quest_claim_v1")).toHaveLength(1);
});

test("« Changer de monde »: the worlds begun first, the others as shapes; a tap shows the map at once, and the server keeps the choice", async () => {
  mockServer.snapshot = snap(four(part("aube", 4, { evidence: { days: 1, effort: 60, source_ids: [] } }), part("marees", 2)));
  await show();
  fireEvent.press(screen.getByTestId("map-worlds"));
  const all = screen.getAllByTestId(/^world-(aube|marees|forge|aurores)$/).map((w) => w.props.accessibilityLabel);
  expect(all.map((x: string) => x.split(",")[0])).toEqual(["La vallée de l’Aube", "L’archipel des Marées", "Les forges d’Obsidienne", "La citadelle des Aurores"]);
  await act(async () => { fireEvent.press(screen.getByTestId("world-marees")); });
  expect(textIn("adventure-head")).toMatch(/^L’archipel des Marées/);
  expect(asked()).toEqual([["select", "marees", "rhythm"]]);
  expect(screen.queryByTestId("world-aube")).toBeNull();
});

test("a new world asks one question with two answers, no rules", async () => {
  await show(<WorldScreen navigation={mockNav} route={{ key: "k", name: "World", params: { id: "marees" } }} />);
  const mission = within(screen.getByTestId("mission-choix"));
  expect(mission.getAllByRole("button").map((b) => b.props.accessibilityLabel)).toEqual([expect.stringMatching(/^Régularité\. /), expect.stringMatching(/^Observation\. /)]);
  await act(async () => { fireEvent.press(mission.getAllByRole("button")[1]!); });
  expect(asked()).toEqual([["start", "marees", "journal"]]);
  fireEvent.press(screen.getByTestId("map-back"));
  expect(mockNav.goBack).toHaveBeenCalled();
});

test("the places found on foot are dots on the map; the next one opens their sheet, and no total of a year is said", async () => {
  await show();
  expect(screen.getAllByTestId("map-found-place")).toHaveLength(1);
  fireEvent.press(screen.getByTestId("map-places"));
  const said = textIn("places-sheet");
  expect(said).toMatch(/Le refuge des cèdres/); expect(said).toMatch(/18\s000 pas/); expect(said).not.toMatch(/30\s000\s000|1\s000\s000/);
  fireEvent.press(screen.getByTestId("places-sources"));
  expect(mockNav.navigate).toHaveBeenCalledWith("Sources");
  screen.unmount();
  await show(<SentiersScreen navigation={mockNav} route={{ key: "k", name: "Sentiers" }} />);
  expect(screen.getByTestId("places-sheet")).toBeTruthy();
});

test("a place that is reached appears without a gesture, and is asked for once", async () => {
  mockServer.places = places(31000, 1);
  await show();
  await waitFor(() => expect(sent("titan_journey_sync_v1")).toHaveLength(1));
  await waitFor(() => expect(screen.getAllByTestId("map-found-place").length + screen.queryAllByTestId("map-places").length).toBeGreaterThanOrEqual(2));
  await act(async () => { await new Promise((go) => setTimeout(go, 30)); });
  expect(sent("titan_journey_sync_v1")).toHaveLength(1);
});

test("steps that wait for a check are said, and light nothing", async () => {
  mockServer.places = { ...places(12000, 1), observedSteps: 30000000, observedToday: { day: "2026-11-15", steps: 4000, sources: ["health_connect"], updatedAt: "2026-11-15T12:00:00Z" } };
  await show();
  fireEvent.press(screen.getByTestId("map-places"));
  expect(textIn("places-checking")).toMatch(/30\s000\s000 pas attendent une vérification\./);
  expect(textIn("places-sheet")).toMatch(/18\s000 pas/); // what is confirmed alone counts
  expect(sent("titan_journey_sync_v1")).toHaveLength(0);
});

test("the places do not answer: a sentence and a button in their sheet, no figure made up, and the map stays", async () => {
  mockServer.fail = { titan_journey_snapshot_v1: "NETWORK" };
  await show(<SentiersScreen navigation={mockNav} route={{ key: "k", name: "Sentiers" }} />);
  expect(await screen.findByText("Les lieux ne répondent pas.")).toBeTruthy();
  expect(screen.queryByText(/\d+ pas/)).toBeNull(); expect(screen.getByTestId("mission-encours")).toBeTruthy();
  mockServer.fail = {};
  await act(async () => { fireEvent.press(screen.getByRole("button", { name: "Réessayer" })); });
  expect(await screen.findByTestId("places-sheet")).toBeTruthy();
});

test("another account: the sheet closes and nothing of the first one stays, not even while the server is silent", async () => {
  const view = await show();
  fireEvent.press(screen.getByTestId("map-places"));
  expect(screen.getByTestId("places-sheet")).toBeTruthy();
  mockOwner = "owner-b";
  view.rerender(<AdventureScreen />);
  await act(async () => { await new Promise((go) => setTimeout(go, 20)); });
  expect(screen.queryByTestId("places-sheet")).toBeNull(); expect(screen.queryAllByTestId("map-found-place")).toHaveLength(0);
  expect(textIn("adventure-head")).toBe("Aventure"); expect(screen.queryByTestId("world-map")).toBeNull();
});

test("opening the tab reads five things, and coming back to it reads nothing more", async () => {
  const view = await show();
  await waitFor(() => expect(sent("titan_periodic_quests_v1")).toHaveLength(1));
  const names = [...new Set(mockServer.calls.map(([n]) => n))].sort();
  expect(names).toEqual(["titan_adventure_campaign_snapshot_v1", "titan_adventure_quests_v1", "titan_adventure_snapshot", "titan_journey_snapshot_v1", "titan_periodic_quests_v1"]);
  const before = mockServer.calls.length;
  for (const on of [false, true, false, true]) { mockFocused = on; view.rerender(<AdventureScreen />); await act(async () => { await new Promise((go) => setTimeout(go, 10)); }); }
  expect(mockServer.calls).toHaveLength(before);
});

test("the place in the map is kept when the person comes back to the tab; without a gesture, the beacon in progress is in view", async () => {
  const view = await show();
  const low = { nativeEvent: { layout: { x: 0, y: 0, width: 390, height: 420 } } }; // a low screen: the map is taller than it
  await act(async () => { fireEvent(screen.getByTestId("adventure-map"), "layout", low); });
  const map = () => screen.UNSAFE_getAllByType(ScrollView).find((x) => x.props.testID === "world-map")!;
  const scrollTo = (map().instance as { scrollTo: jest.Mock }).scrollTo, first = map().instance;
  expect(map().props.scrollEnabled).toBe(true);
  const tall = StyleSheet.flatten(map().props.contentContainerStyle).height as number, y = scrollTo.mock.calls.at(-1)![0].y as number;
  const beacon = StyleSheet.flatten(screen.getByTestId("beacon-4").props.style) as { top: number; height: number };
  expect(y).toBeGreaterThanOrEqual(0); expect(y).toBeLessThanOrEqual(tall - 420);
  expect(beacon.top).toBeGreaterThanOrEqual(y); expect(beacon.top + beacon.height).toBeLessThanOrEqual(y + 420);
  fireEvent(map(), "scrollBeginDrag");
  scrollTo.mockClear();
  for (const on of [false, true]) { mockFocused = on; view.rerender(<AdventureScreen />); await act(async () => { await new Promise((go) => setTimeout(go, 10)); }); }
  await act(async () => { fireEvent(screen.getByTestId("adventure-main"), "layout", { nativeEvent: { layout: { x: 0, y: 0, width: 366, height: 180 } } }); });
  expect(scrollTo).not.toHaveBeenCalled();
  expect(map().instance).toBe(first); // the same map, never drawn again from the start
});

test("no answer: one sentence and one button, and the sessions are safe", async () => {
  mockServer.fail = { titan_adventure_snapshot: "NETWORK" };
  opened(<AdventureScreen />);
  expect(await screen.findByText("L’aventure ne répond pas. Tes séances restent gardées.")).toBeTruthy();
  mockServer.fail = {};
  await act(async () => { fireEvent.press(screen.getByTestId("map-retry")); });
  expect(await screen.findByTestId("mission-encours")).toBeTruthy();
});

test("the title, the bell and the portrait stand where they stand on the four other tabs, under the same status bar (NAV-13)", async () => {
  const insets = { top: 24, bottom: 0, left: 0, right: 0 };
  const bell = <IconButton key="bell" icon="bell" label="Notifications" onPress={() => undefined} testID="tab-inbox-button" />, portrait = <IconButton key="portrait" icon="user" label="Profil" onPress={() => undefined} testID="tab-profile-button" />;
  /** Where a target of the bar starts, counted from the top of the screen, and what stays free at its right. */
  const place = (bar: ReactTestInstance, above: number) => {
    const s = StyleSheet.flatten(bar.props.style), target = StyleSheet.flatten(screen.getByTestId("tab-inbox-button").props.style);
    const top = s.alignItems === "center" ? (Number(s.minHeight) - Number(target.height)) / 2 : Number(s.paddingTop);
    return { top: above + top, right: s.paddingRight, gap: s.gap, title: s.paddingLeft, height: s.minHeight, target: [target.width, target.height] };
  };
  const row = (from: ReactTestInstance) => from.findAll((n) => typeof n.type === "string" && StyleSheet.flatten(n.props.style)?.minHeight === 56)[0]!;
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions").mockReturnValue({ width: 390, height: 844, scale: 3, fontScale: 1 });
  const other = opened(<View testID="other"><ScreenHead title="Progrès" before={portrait}>{bell}</ScreenHead></View>);
  const expected = place(row(screen.getByTestId("other")), insets.top);
  other.unmount();
  const map = await show(<SafeAreaInsetsContext.Provider value={insets}><AdventureScreen portrait={portrait} bell={bell} /></SafeAreaInsetsContext.Provider>);
  const head = screen.getByTestId("adventure-head");
  expect(place(row(head), Number(StyleSheet.flatten(head.props.style).paddingTop))).toEqual(expected);
  // The portrait first, nothing after the bell: the worlds and the notebook are before it.
  const order = head.findAll((n) => typeof n.type === "string" && /^(map-worlds|map-carnet|tab-inbox-button|tab-profile-button)$/.test(n.props.testID ?? "")).map((n) => n.props.testID);
  expect([...new Set(order)]).toEqual(["tab-profile-button", "map-worlds", "map-carnet", "tab-inbox-button"]);
  map.unmount(); phone.mockRestore();
});

test("the name of the world is never cut in the middle of a word: beside the icons, smaller, then on its own line", async () => {
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions");
  for (const [lang, width, fontScale, size, line] of [["fr", 390, 1, 24, "beside"], ["fr", 360, 1, 20, "beside"], ["fr", 320, 1, 24, "under"], ["fr", 390, 1.5, 24, "under"], ["de", 390, 1, 24, "under"], ["de", 834, 1, 24, "beside"]] as const) {
    setLocaleForTests(lang);
    phone.mockReturnValue({ width, height: 844, scale: 3, fontScale });
    mockServer.snapshot = snap([part("aube", 10), part("marees", 10), part("forge", 2)], { selected_world: "forge" });
    const view = await show();
    const title = screen.getByTestId("map-title"), icons = screen.getByTestId("map-worlds");
    expect([lang, width, fontScale, StyleSheet.flatten(title.props.style).fontSize]).toEqual([lang, width, fontScale, size]);
    let bar = icons.parent; while (bar && StyleSheet.flatten(bar.props.style)?.minHeight !== 56) bar = bar.parent;
    expect(bar!.findAllByProps({ testID: "map-title" }).length > 0).toBe(line === "beside");
    // On a tablet the mission leaves the left of the map, where the first beacons are.
    if (width >= 700) expect(StyleSheet.flatten(screen.getByTestId("adventure-main").props.style)).toMatchObject({ left: "auto", right: 24, width: 380 });
    view.unmount();
  }
  phone.mockRestore();
});

test("F38: a title of more than two lines beside the icons goes under them, on the whole width", async () => {
  const phone = jest.spyOn(require("react-native"), "useWindowDimensions");
  // F39: the title went from 28 to 24, so its two lines stand beside the icons at 360; the rule stays and is met on a narrower phone.
  for (const [width, fontScale, line] of [[320, 1.3, "under"], [360, 1.3, "beside"], [412, 1, "beside"]] as const) {
    phone.mockReturnValue({ width, height: 844, scale: 3, fontScale });
    mockServer.snapshot = snap([part("aube", 0)], { selected_world: "aube" });
    const view = await show();
    let bar = screen.getByTestId("map-worlds").parent; while (bar && StyleSheet.flatten(bar.props.style)?.minHeight !== 56) bar = bar.parent;
    expect([width, fontScale, bar!.findAllByProps({ testID: "map-title" }).length > 0 ? "beside" : "under"]).toEqual([width, fontScale, line]);
    view.unmount();
  }
  phone.mockRestore();
});

test("F36: « Quête gagnée » takes its place inside the sheet of the mission: its title, its sentence and its button stay in view; elsewhere it stays above the bar", async () => {
  mockServer.quests = { version: 1, week: week({ complete: true, progress: { days: 3, sessions: 3 } }), month: month(), souvenirs: { weeks: 0, months: 0 } };
  const ui = () => <ToastProvider><AdventureScreen /></ToastProvider>, view = await show(ui());
  const sheet = screen.getByTestId("adventure-main");
  const message = await within(sheet).findByTestId("message-placed");
  expect(within(message).getByText(/^Quête gagnée/)).toBeTruthy();
  expect(screen.queryByTestId("message-over")).toBeNull();
  // In the flow of the sheet, before the mission: nothing is laid over it.
  expect(StyleSheet.flatten(message.props.style).position).toBeUndefined();
  expect(textIn("adventure-main")).toMatch(/^Quête gagnée[^|]* \| .+ \| /);
  mockFocused = false;
  view.rerender(ui());
  await screen.findByTestId("message-over");
  expect(screen.queryByTestId("message-placed")).toBeNull();
});

test("the four worlds have one name in the three languages, everywhere the map says it", async () => {
  const names = { fr: ["La vallée de l’Aube", "L’archipel des Marées", "Les forges d’Obsidienne", "La citadelle des Aurores"], en: ["Valley of Dawn", "Tidal Archipelago", "Obsidian Forges", "Citadel of Auroras"], de: null };
  for (const lang of ["fr", "en", "de"] as const) {
    setLocaleForTests(lang);
    const view = await show();
    fireEvent.press(screen.getByTestId("map-worlds"));
    const said = Codex.worlds.map((w) => String(screen.getByTestId(`world-${w.id}`).props.accessibilityLabel).split(",")[0]);
    if (names[lang]) expect(said).toEqual(names[lang]);
    else expect(new Set([...said, ...names.fr]).size).toBe(8);
    expect(textIn("adventure-head").startsWith(said[0]!)).toBe(true);
    view.unmount();
  }
  expect(Carte.BALISES).toHaveLength(9);
});
