/* L5 (AVE-12) — the notebook on Android and iOS: what has been lived, never a condition. The rank, the four worlds with their stories,
   the faces met, then one line per collection, only when it exists. The data layer is the real one, over a small server. */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react-native";
import { Image } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { opened, textIn } from "../test-fixtures/adventure";
import { REFERENCE_NOW, logs } from "../test-fixtures/data";
import { EffortRules } from "../src/core";
import { setLocaleForTests } from "../src/i18n";

const camp = (id: string, chapter = 0) => ({ id, tier: "free", chapter, route: "rhythm", started_at: chapter ? "2026-10-01T08:00:00Z" : null, completed_at: null, target: chapter ? 3 : 0, effort_target: 0, evidence: { days: 1, effort: 40, source_ids: [] } });
const rewards = [{ world: "aube", chapter: 1, earned_at: "2026-11-02T08:00:00Z", source_ids: [String(logs[0]!.id)] }, { world: "aube", chapter: 2, earned_at: "2026-11-10T08:00:00Z", source_ids: ["gone"] }];
const snap = (campaigns = [camp("aube", 3), camp("marees"), camp("forge"), camp("aurores")], o: object = {}) => ({ version: 2, owner: "owner-a", generated_at: "2026-11-15T18:00:00Z", level: 4, xp: 820, credits: 10, next_level_xp: 3027, plus: false, avatar: "keeper", selected_world: "aube", revision: 5, campaigns, rewards, ...o });
const SEASON = { current: { id: "s1", name: "Saison des neiges", rules: "Chaque jour de sport compte.", startsOn: "2026-11-01", endsOn: "2026-11-30", state: "running", participants: 12, joined: false, myMinutes: 0, myDays: 0 }, archive: [{ id: "s0", name: "Saison des feuilles", startsOn: "2026-10-01", endsOn: "2026-10-31", participants: 9, minutes: 900, mine: { minutes: 120, days: 4 } }] };
const letters = (delivered: number, waiting: number) => ({
  delivered: Array.from({ length: delivered }, (_, i) => ({ id: `d${i}`, message: "Continue.", months: 3, writtenOn: "2026-08-10", deliverOn: "2026-11-10", opened: false, then: { minutes: 60, days: 2 }, now: { minutes: 90, days: 3 } })),
  waiting: Array.from({ length: waiting }, (_, i) => ({ id: `w${i}`, months: 6, deliverOn: "2027-05-10" })),
});
const mockServer = { snapshot: snap() as unknown, season: null as unknown, titles: [] as unknown[], letters: null as unknown, career: null as unknown, open: true, live: true, calls: [] as string[] };
function mockServe(name: string, args: Record<string, unknown>) {
  const s = mockServer; s.calls.push(name);
  const data = (x: unknown) => ({ data: JSON.parse(JSON.stringify(x)), error: null });
  switch (name) {
    case "titan_adventure_snapshot": return data(s.snapshot);
    case "titan_periodic_quests_v1": return data({ version: 1, week: null, month: null, souvenirs: { weeks: 2, months: 1 } });
    case "titan_season_v1": return data(s.season);
    case "titan_season_join_v1": Object.assign((s.season as typeof SEASON).current, { joined: args.p_join, myDays: 3, myMinutes: 90 }); return data({ ok: true });
    case "titan_capsules_v1": return s.letters ? data(s.letters) : { data: null, error: { message: "NETWORK", code: "NETWORK" } };
    case "titan_expedition_titles": return data(s.titles);
    case "titan_journey_sync_v1": for (const m of (s.career as { level: number; milestones: { level: number; earnedAt: string | null }[] }).milestones) if (m.level <= (s.career as { level: number }).level) m.earnedAt ??= "2026-11-15T18:00:00Z";
    // falls through: the answer is the state after it
    case "titan_journey_snapshot_v1": return data({ version: 1, owner: "owner-a", configVersion: 1, totalSteps: 12000, goal: 30000000, today: null, career: s.career, discoveries: [{ id: "a", steps: 10000, world: "aube", name: "La première trace", story: "Une trace dans la neige.", kind: "milestone", earnedAt: "2026-11-05T12:00:00Z" }] });
    default: return { data: null, error: { message: `Could not find the function public.${name}`, code: "PGRST202" } };
  }
}
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) },
  rpc: (name: string, args: Record<string, unknown>) => ({ setHeader: () => Promise.resolve(mockServe(name, args ?? {})) }),
} }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useIsFocused: () => true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true, onReconnect: () => () => undefined }));
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: () => mockServer.open, useServerFlags: () => () => mockServer.open }));
jest.mock("../src/data/live", () => ({ ...jest.requireActual("../src/data/live"), useLiveFlag: () => mockServer.live }));
let mockLogs: unknown[] = [];
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  return { ...actual, useLogs: () => ({ data: mockLogs, logs: mockLogs, active: mockLogs, archived: [], pending: [], confirmed: mockLogs }), usePrefs: () => actual.prefsOf(null) };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { CarnetScreen } = require("../src/screens/adventure/CarnetScreen");
const { EncountersScreen } = require("../src/screens/adventure/EncountersScreen");
/* eslint-enable @typescript-eslint/no-require-imports */
const nav = { navigate: jest.fn(), goBack: jest.fn(), setParams: jest.fn(), setOptions: jest.fn() };
const page = (params?: object) => <CarnetScreen navigation={nav} route={{ key: "k", name: "Carnet", params }} />;
const show = async (params?: object) => { const v = opened(page(params)); await screen.findByTestId("carnet"); await act(async () => { await new Promise((go) => setTimeout(go, 20)); }); return v; };

beforeAll(() => { jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance"] }); });
afterAll(() => { jest.useRealTimers(); });
beforeEach(async () => {
  await AsyncStorage.clear();
  Object.assign(mockServer, { snapshot: snap(), season: null, titles: [], letters: letters(0, 0), career: { level: 4, milestones: [] }, open: true, live: true, calls: [] });
  mockLogs = [logs[0]]; nav.navigate.mockClear(); nav.setParams.mockClear();
});
afterEach(() => setLocaleForTests("fr"));

test("the notebook says what has been lived, and no condition", async () => {
  Object.assign(mockServer, { season: SEASON, letters: letters(1, 1) });
  await show();
  const said = `${textIn("carnet")}`;
  expect(said).toMatch(/2 sur 9/);
  expect(said).not.toMatch(/Encore \d|Bouge|disponible|crédit|Pour débloquer|il te manque/i);
  // The four worlds, in their order; the one with no beacon yet opens nothing.
  expect(["aube", "marees", "forge", "aurores"].map((id) => screen.getByTestId(`carnet-world-${id}`).props.accessibilityRole)).toEqual(["button", undefined, undefined, undefined]);
  // One line each for what the older screens held: encounters, camp, badges, people met, season, places, letters.
  expect(within(screen.getByTestId("carnet-lines")).getAllByRole("button").map((b) => b.props.testID)).toEqual(["carnet-encounters", "carnet-camp", "carnet-badges", "carnet-met", "carnet-season", "carnet-places", "carnet-letters"]);
  for (const [id, to] of [["carnet-encounters", "Rencontres"], ["carnet-camp", "Camp"], ["carnet-letters", "Capsules"]] as const) {
    fireEvent.press(screen.getByTestId(id));
    expect(nav.navigate.mock.calls.at(-1)![0]).toBe(to);
  }
});

test("a world tells its beacons with their day and their session, which opens; a session that is gone leaves the story", async () => {
  await show();
  fireEvent.press(screen.getByTestId("carnet-world-aube"));
  expect(textIn("tale-1")).toMatch(/Balise 1 \| .* \| Allumée le 2 novembre 2026 \| /);
  expect(textIn("tale-2")).toMatch(/Allumée le 10 novembre 2026/);
  expect(screen.queryByTestId("tale-3")).toBeNull(); // the one in progress is on the map
  // What the world has changed, for a beacon that was lit; the changes of beacons 5 and 9 are not announced.
  expect(textIn("tale-changed")).toMatch(/Les lanternes du sentier/); expect(within(screen.getByTestId("tale-changed")).getAllByText(/./)).toHaveLength(2);
  fireEvent.press(within(screen.getByTestId("tale-1")).getByRole("button"));
  expect(nav.navigate).toHaveBeenLastCalledWith("SessionDetail", { id: String(logs[0]!.id) });
  expect(within(screen.queryByTestId("tale-2") ?? screen.getByTestId("carnet")).queryByText(/undefined|gone/)).toBeNull();
});

test("the seven ranks, the one of the person marked, and what is missing said only there", async () => {
  await show();
  fireEvent.press(screen.getByTestId("carnet-rank"));
  const said = EffortRules.RANKS.map((r) => textIn(`ranks-row-${r.id}`));
  expect(said).toHaveLength(7);
  expect(said.filter((x) => /Ton grade/.test(x))).toHaveLength(1);
  expect(said.filter((x) => /Encore \d+ niveau/.test(x)).length).toBeGreaterThan(0);
});

test("badges: beacons, expeditions, quests and the journal, all in one sheet; none gives one sentence", async () => {
  mockServer.titles = [{ id: "t1", title: "Porteur de corde", expedition: "Le col blanc", ended_at: "2026-10-20" }];
  await show({ sheet: "badges" });
  const said = textIn("badges-sheet");
  for (const x of [/Porteur de corde, Le col blanc/, /2 semaines/, /1 mois/, /1 séance|Première séance/]) expect(said).toMatch(x);
  expect(within(screen.getByTestId("badges-sheet")).getAllByTestId(/^badge-aube-/)).toHaveLength(2);
});

test("the season: one line when there is one, its own days, joined in the sheet; closed by its flag, it is neither read nor shown", async () => {
  mockServer.season = JSON.parse(JSON.stringify(SEASON));
  await show({ sheet: "season" });
  const sheet = await screen.findByTestId("season-sheet");
  expect(sheet).toBeTruthy(); expect(textIn("season-sheet")).toMatch(/Saison des neiges[\s\S]*Saison des feuilles/);
  await act(async () => { fireEvent.press(screen.getByTestId("season-join")); });
  await waitFor(() => expect(textIn("season-mine")).toMatch(/3 jours[\s\S]*90 min/));
  screen.unmount();
  Object.assign(mockServer, { open: false, calls: [] });
  await show();
  expect(screen.queryByTestId("carnet-season")).toBeNull();
  expect(mockServer.calls).not.toContain("titan_season_v1");
});

test("the live sessions closed by their flag: the line of the base camp goes, the rest stays", async () => {
  mockServer.live = false;
  await show();
  expect(screen.queryByTestId("carnet-camp")).toBeNull();
  expect(screen.getByTestId("carnet-encounters")).toBeTruthy(); expect(screen.getByTestId("carnet-badges")).toBeTruthy();
});

test("the letters to oneself: the only way to them, always there; without a letter it says neither a number nor a sentence", async () => {
  for (const [answer, said] of [[letters(1, 0), "Lettres à moi-même | 1"], [letters(0, 2), "Lettres à moi-même | 2"], [letters(0, 0), "Lettres à moi-même"], [null, "Lettres à moi-même"]] as const) {
    mockServer.letters = answer; // null: an answer that does not come
    const view = await show();
    expect(textIn("carnet-letters")).toBe(said);
    fireEvent.press(screen.getByTestId("carnet-letters"));
    expect(nav.navigate).toHaveBeenLastCalledWith("Capsules");
    view.unmount();
  }
});

test("the milestones of the level: name, date and text under the rank of their level; one to come is not announced", async () => {
  const milestones = [[5, "Premiers horizons", "2026-06-10T12:00:00Z"], [10, "Compagnon des sentiers", "2026-11-05T12:00:00Z"], [20, "Gardien des repères", null]] as const;
  mockServer.snapshot = snap(undefined, { level: 11 });
  mockServer.career = { level: 11, milestones: milestones.map(([level, title, earnedAt]) => ({ id: `career-${level}`, level, title, description: `Texte de ${title}.`, earnedAt })) };
  await show();
  fireEvent.press(screen.getByTestId("carnet-rank"));
  expect(textIn("milestone-5")).toBe("Premiers horizons | Niveau 5, 10 juin 2026 | Texte de Premiers horizons.");
  expect(within(screen.getByTestId("ranks-group-explorateur")).getByTestId("milestone-5")).toBeTruthy();
  expect(within(screen.getByTestId("ranks-group-gardien")).getByTestId("milestone-10")).toBeTruthy();
  expect(screen.getAllByTestId(/^milestone-/)).toHaveLength(2);
  expect(textIn("ranks-sheet")).not.toMatch(/Gardien des repères/);
  expect(mockServer.calls).not.toContain("titan_journey_sync_v1"); // nothing new: nothing is asked
});

test("a milestone just reached is dated by the server without a gesture, and asked for once", async () => {
  mockServer.snapshot = snap(undefined, { level: 5 });
  mockServer.career = { level: 5, milestones: [{ id: "career-5", level: 5, title: "Premiers horizons", description: "Texte.", earnedAt: null }] };
  await show();
  fireEvent.press(screen.getByTestId("carnet-rank"));
  expect(await screen.findByTestId("milestone-5")).toBeTruthy();
  expect(mockServer.calls.filter((n) => n === "titan_journey_sync_v1")).toHaveLength(1);
});

test("the people met: one line, then each name with its sentence and no picture; a guardian that is not met yet is not announced", async () => {
  mockServer.snapshot = snap([camp("aube", 10), camp("marees", 3), camp("forge"), camp("aurores")]);
  await show();
  fireEvent.press(screen.getByTestId("carnet-met"));
  const sheet = within(screen.getByTestId("met-sheet"));
  expect(sheet.getByText("Le Veilleur de pierre")).toBeTruthy(); expect(sheet.getByText(/^Les neuf balises éclairent à nouveau la vallée/)).toBeTruthy();
  expect(sheet.getByTestId("carnet-met-scout")).toBeTruthy(); expect(sheet.queryByTestId("carnet-met-guardian-marees")).toBeNull();
  expect(sheet.UNSAFE_queryAllByType(Image)).toHaveLength(0);
});

test("opening the notebook a second time within ten minutes reads nothing more", async () => {
  mockServer.season = SEASON;
  const view = await show();
  const before = mockServer.calls.filter((n) => /season|titles|periodic|journey|capsules/.test(n));
  expect([...before].sort()).toEqual(["titan_capsules_v1", "titan_expedition_titles", "titan_journey_snapshot_v1", "titan_periodic_quests_v1", "titan_season_v1"]);
  view.rerender(<></>); view.rerender(page());
  await screen.findByTestId("carnet");
  await act(async () => { await new Promise((go) => setTimeout(go, 20)); });
  expect(mockServer.calls.filter((n) => /season|titles|periodic|journey|capsules/.test(n))).toHaveLength(before.length);
});

test("the encounters: a page of their own, the worlds begun as a choice, nothing for a world that has not begun", async () => {
  mockServer.snapshot = snap([camp("aube", 3), camp("marees", 2), camp("forge"), camp("aurores")]);
  const at = (params?: object) => <EncountersScreen navigation={nav} route={{ key: "k", name: "Rencontres", params }} />;
  opened(at());
  await screen.findByTestId("encounters-page");
  expect(screen.getAllByTestId(/^encounters-world-/).map((x) => x.props.testID)).toEqual(["encounters-world-aube", "encounters-world-marees"]);
  fireEvent.press(screen.getByTestId("encounters-world-marees"));
  expect(nav.setParams).toHaveBeenLastCalledWith({ id: "marees", focus: undefined });
  screen.unmount();
  opened(at({ id: "forge" }));
  expect(await screen.findByTestId("encounters-none")).toBeTruthy();
});

test("in English and German, the notebook keeps no French", async () => {
  mockServer.season = SEASON;
  for (const lang of ["en", "de"] as const) {
    setLocaleForTests(lang);
    const view = await show();
    for (const fr of [/Rencontres/, /Insignes/, ...(lang === "en" ? [/Saison$/] : []), /balises?/i, /sur 9/, /La vallée/, /Lettres/]) expect(screen.queryAllByText(fr)).toHaveLength(0);
    view.unmount();
  }
});
