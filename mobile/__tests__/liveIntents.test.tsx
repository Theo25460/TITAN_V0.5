/* The three intentions of « En direct » (L2): chosen in « Réglages de la séance », they give three different sessions (nothing to set, one
   step above the last time, no figure at all), built on the athlete's own comparable sessions. The engine is the website's; during the
   effort its story is silent: these tests cover what the phone starts, shows and never says. The camp says what comes next. */
import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

configure({ asyncUtilTimeout: 5000 }); // the storage, the recorder and the engine are the real ones
jest.setTimeout(30000);
const mockStore = new Map<string, unknown>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockDraft = jest.fn(async (..._a: any[]) => true);
let mockLogs: unknown[] = [];
const mockWorld = { version: 1, enabled: true, wallet: { eclats: 10, essences: {} }, buildings: {}, collection: [], voies: { forge: { sessions: 1, days: 1 } }, days: 1, distinctVoies: 1 };
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: async (k: string) => (mockStore.has(k) ? JSON.stringify(mockStore.get(k)) : null),
  setItem: async (k: string, v: string) => void mockStore.set(k, JSON.parse(v)),
  removeItem: async (k: string) => void mockStore.delete(k),
  multiRemove: async (ks: string[]) => ks.forEach((k) => mockStore.delete(k)),
  getAllKeys: async () => [...mockStore.keys()],
}));
jest.mock("../src/lib/supabase", () => ({ supabase: {
  auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) },
  rpc: (name: string) => ({ setHeader: () => Promise.resolve(name === "titan_live_world_v1" ? { data: mockWorld, error: null } : { data: null, error: { message: "UNEXPECTED_RPC" } }) }),
} }));
jest.mock("../src/lib/gpsNative", () => ({
  recorder: { subscribe: () => () => {}, reconcile: async () => null, summary: () => ({}) },
  ensureLocationPermission: async () => "denied", getActiveOwner: async () => null, setActiveOwner: async () => {},
}));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/drafts", () => ({ saveDraft: (...a: unknown[]) => mockDraft(...a) }));
const mockRecord = jest.fn(async (_d: unknown) => ({ details: { client_event_id: "event-1" } }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: mockLogs, active: mockLogs, confirmed: mockLogs }), useRecordSession: () => ({ mutateAsync: (d: unknown) => mockRecord(d), isPending: false }) }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
// The voice and the notifications are not here; the sentences are the real ones.
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn(), isSpeakingAsync: async () => false }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost } = require("../src/components/Dialog");
const { DEFAULT_DIRECT } = require("../src/lib/direct");
const { DirectButton } = require("../src/screens/live/DirectStart");
const { plainLine } = require("../src/lib/liveCompanion");
const { LiveEngine, LivePrepare, LiveVoies } = require("../src/core/live");
const { CampScreen } = require("../src/screens/live/CampScreen");
const { LiveSessionScreen } = require("../src/screens/live/LiveSessionScreen");
const { saveLive } = require("../src/data/live");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 320, height: 640 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
const wrap = (node: React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
    <SafeAreaProvider initialMetrics={metrics}><ToastProvider>{node}<DialogHost /></ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
/** « Démarrer », with these settings. */
const start = async (sport: string, settings: object = {}) => {
  const view = wrap(<LiveSessionScreen navigation={nav} route={{ params: { sport, start: { ...DEFAULT_DIRECT, ...settings } } }} />);
  await screen.findByTestId("live-toggle");
  await waitFor(() => expect(savedState().status).toBe("active"));
  return view;
};
type Saved = import("../src/core/live").LiveState;
const savedState = () => (mockStore.get("titan.live.v1:owner-a") as { state: Saved }).state;
const shown = () => screen.root.findAll((n) => (n.type as unknown) === "Text").map((n) => n.children.filter((c) => typeof c === "string").join("")).join(" | ");
/** The words of the world stay out of the effort (SEA-16). */
const GAME = /Forge|Sanctuaire|frappe|Élan|Écho|chapitre|mission|terre |sentier|relais|Acier|Souffle|Aventure|Cordée|préparatif|admissible|Voie/i;

// One strength session the server counted, yesterday: its top set is the reference of today's session.
const squatSession = () => ({
  id: "log-1", sport: "muscu_gym", val: 45, unit: "min", xp: 120, date: new Date(Date.now() - 86400000).toISOString(),
  details: { duration: 45, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 60, reps: 8, rir: 2 }, { weight: 50, reps: 12, rir: 3 }] }] },
});

async function logSet(exercise: string | null, load: string, reps: string) {
  if (!screen.queryByTestId("live-log-set")) fireEvent.press(screen.getByTestId("live-set"));
  if (exercise !== null) fireEvent.changeText(screen.getByTestId("live-exercise"), exercise);
  fireEvent.changeText(screen.getByTestId("live-load"), load);
  fireEvent.changeText(screen.getByTestId("live-reps"), reps);
  await act(async () => { fireEvent.press(screen.getByTestId("live-log-set")); });
}

// Each test starts without a running session: the store of the phone and the copy kept in memory are both emptied.
beforeEach(async () => { await saveLive("owner-a", null); mockStore.clear(); mockDraft.mockClear(); nav.replace.mockClear(); mockLogs = [squatSession()]; });

test("the phone reads the comparable sessions through the shared core, never from a refused or archived one", () => {
  const now = Date.now();
  const ctx = LivePrepare.context("muscu_gym", [squatSession(), { ...squatSession(), id: "held", status: "pending_review", date: new Date(now - 3600000).toISOString(), details: { duration: 30, exercises: [{ name: "Squat", setRows: [{ weight: 200, reps: 20 }] }] } }], { now });
  expect(ctx.comparable).toBe(1);
  expect(ctx.reference.exercises.squat).toEqual({ name: "Squat", load: 60, reps: 8 });
  expect(LiveVoies.INTENTS.explorer.brings).toHaveLength(3);
});

test("yoga starts in silence, a strength session with notifications: the usual immersion of each sport, unless the voice is asked for", async () => {
  const yoga = await start("yoga");
  expect(savedState().immersion).toBe("silence");
  // Health data is never asked: no discomfort or pain input around a calm practice.
  expect(screen.queryByText(/gêne|douleur ressentie/i)).toBeNull();
  yoga.unmount();
  await act(async () => { await saveLive("owner-a", null); });
  const strength = await start("muscu_gym");
  expect(savedState().immersion).toBe("notifications");
  strength.unmount();
  await act(async () => { await saveLive("owner-a", null); });
  await start("muscu_gym", { voice: true });
  expect(savedState().immersion).toBe("audio");
});

test("the settings: « Atteindre » by default, a goal and a count; « Explorer » takes every figure away", async () => {
  let settings = DEFAULT_DIRECT;
  const Harness = () => {
    const [s, set] = require("react").useState(DEFAULT_DIRECT);
    settings = s;
    return <DirectButton sport="muscu_gym" blocked={null} settings={s} onSettings={set} onStart={() => {}} onOpenWaiting={() => {}} />;
  };
  wrap(<Harness />);
  expect(settings).toEqual({ intent: "atteindre", goal: null, plan: null });
  fireEvent.press(screen.getByTestId("direct-settings"));
  expect(screen.getByTestId("direct-intent-atteindre").props.accessibilityState.selected).toBe(true);
  fireEvent.press(screen.getByText("Durée"));
  fireEvent.changeText(screen.getByTestId("direct-goal-value"), "45");
  expect(settings.goal).toEqual({ kind: "time", value: 45 });
  fireEvent.press(screen.getByTestId("direct-intent-depasser"));
  expect(settings).toMatchObject({ intent: "depasser", goal: { kind: "time", value: 45 } });
  fireEvent.press(screen.getByTestId("direct-intent-explorer"));
  expect(settings).toMatchObject({ intent: "explorer", goal: null });
  expect(settings.count).toBeUndefined();
  for (const id of ["direct-goal-value", "direct-count"]) expect(screen.queryByTestId(id)).toBeNull();
  fireEvent.press(screen.getByTestId("direct-reset"));
  expect(settings).toBe(DEFAULT_DIRECT);
});

test("« Atteindre »: the sets are counted without a promise; only a number the athlete chose is shown, and said once it is reached", async () => {
  const usual = await start("muscu_gym");
  for (let i = 0; i < 3; i++) await logSet("Squat", "60", "8");
  expect(screen.getByTestId("live-beats").props.accessibilityLabel).toBe("Séries : 3");
  expect(shown()).not.toMatch(GAME);
  usual.unmount();
  await act(async () => { await saveLive("owner-a", null); });
  await start("muscu_gym", { count: 2 });
  await logSet("Squat", "60", "8");
  expect(screen.getByTestId("live-beats").props.accessibilityLabel).toMatch(/^Séries : 1\s\/\s2$/);
  expect(screen.queryByTestId("live-said")).toBeNull();
  await logSet("Squat", "60", "8");
  expect(plainLine("stage", savedState())).toBe("Tout ce qui était prévu est fait.");
  expect(plainLine("stage", { ...savedState(), plan: LiveVoies.resolve("muscu_gym").plan })).toBeNull(); // the usual plan of a sport is nobody's promise
});

test("« Me dépasser »: one step above the last comparable set, offered in the sheet, gone once it is crossed", async () => {
  await start("muscu_gym", { intent: "depasser" });
  expect(savedState().reference).toEqual({ exercises: { squat: { name: "Squat", load: 60, reps: 8 } }, basis: expect.any(String) });
  fireEvent.press(screen.getByTestId("live-set"));
  // The latest exercise is offered first, with what was done last time.
  expect(screen.getByTestId("live-exercise").props.value).toBe("Squat");
  expect(screen.getByTestId("live-ref").props.children).toMatch(/^Dernière fois\s: 60\skg\s×\s8/);
  expect(screen.getByTestId("live-ref-suggest").props.children).toMatch(/^À tenter\s: 60\skg\s×\s9, ou 62,5\skg/);
  fireEvent.changeText(screen.getByTestId("live-exercise"), "Fentes");
  for (const id of ["live-ref", "live-ref-suggest"]) expect(screen.queryByTestId(id)).toBeNull();
  fireEvent.changeText(screen.getByTestId("live-exercise"), "  squat");
  expect(screen.getByTestId("live-ref")).toBeTruthy();
  await logSet("Squat", "60", "9");
  expect(savedState().beats.at(-1)!.data).toMatchObject({ exercise: "Squat", load: 60, reps: 9, rir: 2 });
  // Once crossed, nothing more is suggested: one attempt was enough. It is said in plain words.
  fireEvent.press(screen.getByTestId("live-set"));
  expect(screen.getByTestId("live-ref")).toBeTruthy();
  expect(screen.queryByTestId("live-ref-suggest")).toBeNull();
  expect(shown()).not.toMatch(GAME);
});

test("« Explorer »: no figure to reach and no comparison, whatever was set before", async () => {
  await start("muscu_gym", { intent: "explorer", goal: { kind: "time", value: 45 } });
  expect(savedState()).toMatchObject({ intent: "explorer", goal: null, reference: null });
  fireEvent.press(screen.getByTestId("live-set"));
  for (const id of ["live-ref", "live-ref-suggest"]) expect(screen.queryByTestId(id)).toBeNull();
  await logSet("Fentes bulgares", "20", "10");
  expect(screen.queryByTestId("live-goal")).toBeNull();
  expect(shown()).not.toMatch(GAME);
  // What was discovered is not lost: it travels in the journal and waits for the result.
  expect(LiveEngine.journal(savedState())).toMatchObject({ intent: "explorer", sport: "muscu_gym" });
});

test("the last comparable set is a sport fact shown for « Atteindre » too, without any step above it", async () => {
  await start("muscu_gym");
  fireEvent.press(screen.getByTestId("live-set"));
  expect(screen.getByTestId("live-ref").props.children).toMatch(/^Dernière fois\s: 60\skg\s×\s8/);
  expect(screen.queryByTestId("live-ref-suggest")).toBeNull();
  // Already in grey in the fields: an empty set copies it in one touch (SEA-07).
  expect(screen.getByTestId("live-load").props.placeholder).toBe("60");
  await act(async () => { fireEvent.press(screen.getByTestId("live-log-set")); });
  expect(savedState().beats.at(-1)!.data).toMatchObject({ exercise: "Squat", load: 60, reps: 8 });
});

test("a pause says that it is a pause, and tells no story", async () => {
  await start("muscu_gym");
  await act(async () => { fireEvent.press(screen.getByTestId("live-toggle")); });
  expect(savedState().status).toBe("paused");
  expect(screen.getByTestId("live-toggle").props.accessibilityLabel).toBe("Reprendre");
  expect(screen.getByTestId("gps-state").props.children).toBe("En pause");
  for (const line of LiveVoies.resolve("muscu_gym").calm) expect(screen.queryByText(line)).toBeNull();
  expect(shown()).not.toMatch(GAME);
});

test("what the engine asks to say is said in plain words, or not at all: no sentence of the world reaches the effort (SEA-16)", () => {
  const s = LiveEngine.step(LiveEngine.create({ sportId: "muscu_gym", seed: "x", intent: "atteindre" }), { type: "start" }, 1000).state;
  expect(plainLine("rest_over", s)).toBe("Repos terminé.");
  expect(plainLine("goal_done", s)).toBe("Objectif atteint.");
  for (const id of ["feel_high", "echo_ahead", "discovery", "event", "mission_done", "recovery"]) expect(plainLine(id, s)).toBeNull();
});

test("the camp opens on what comes next, nearest first, and nothing expires", async () => {
  wrap(<CampScreen />);
  expect((await screen.findByTestId("camp-next")).props.children).toBeTruthy();
  // What can be rebuilt now is first, then what is the nearest: never a building further away before a nearer one.
  const order = screen.getAllByTestId(/^camp-building-/).map((b) => b.props.testID);
  expect(order).toHaveLength(6);
  const missing = screen.getAllByTestId(/^camp-missing-/).map((x) => Number(/\d+/.exec(String(x.props.children))![0]));
  expect(missing).toEqual([...missing].sort((a, b) => a - b));
  for (const line of ["camp-resources", "camp-story", "camp-lands", "camp-finds"]) expect(screen.getByTestId(line)).toBeTruthy();
  expect(shown()).not.toMatch(/expire|dernier délai|avant le/i);
});
