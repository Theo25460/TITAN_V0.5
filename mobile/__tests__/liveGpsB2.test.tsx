/* B2 (P1-5, R-6), L2 — « En direct » with a GPS sport: the time in motion, stopped and paused and the precision of the position, read from
   the GPS recorder (the live engine is not touched); for a sport without GPS, no breakdown is invented. The controls of a session in
   progress are 72 dp. The recorder is the real one over a fake store; location is faked. */
import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import type { Recording } from "../src/lib/gpsRecorder";
import type { Fix } from "../src/lib/gpsTrack";

configure({ asyncUtilTimeout: 5000 }); // the storage, the recorder and the engine are the real ones
jest.setTimeout(30000);
const mockStore = new Map<string, unknown>();
const mockGps = new Map<string, Recording | null>();
const mockState = { permission: "ok" as "ok" | "denied", updates: false, active: null as string | null };
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: async (k: string) => (mockStore.has(k) ? JSON.stringify(mockStore.get(k)) : null),
  setItem: async (k: string, v: string) => void mockStore.set(k, JSON.parse(v)),
  removeItem: async (k: string) => void mockStore.delete(k),
  multiRemove: async (ks: string[]) => ks.forEach((k) => mockStore.delete(k)),
  getAllKeys: async () => [...mockStore.keys()],
}));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc: () => ({ setHeader: () => Promise.resolve({ data: null, error: { message: "OFFLINE" } }) }) } }));
jest.mock("../src/lib/gpsNative", () => {
  const { createRecorder } = jest.requireActual("../src/lib/gpsRecorder");
  const recorder = createRecorder({
    read: async (k: string) => (mockGps.get(k) ? JSON.parse(JSON.stringify(mockGps.get(k))) : null),
    write: async (k: string, v: Recording | null) => void mockGps.set(k, v ? JSON.parse(JSON.stringify(v)) : null),
    startUpdates: async () => void (mockState.updates = true),
    stopUpdates: async () => void (mockState.updates = false),
    updatesRunning: async () => mockState.updates,
    now: () => Date.now(),
  });
  return {
    recorder,
    ensureLocationPermission: async () => mockState.permission,
    getActiveOwner: async () => mockState.active,
    setActiveOwner: async (o: string | null) => void (mockState.active = o),
  };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/drafts", () => ({ saveDraft: jest.fn(async () => true) }));
const mockRecord = jest.fn(async (_d: unknown) => ({ details: { client_event_id: "event-1" } }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: [], active: [], confirmed: [] }), useRecordSession: () => ({ mutateAsync: (d: unknown) => mockRecord(d), isPending: false }) }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));
jest.mock("../src/lib/reminders", () => ({ ensurePermission: async () => true }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/liveCompanion", () => ({ liveLine: jest.requireActual("../src/lib/liveCompanion").liveLine, deliver: () => [], clearLiveNotification: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost } = require("../src/components/Dialog");
const { DEFAULT_DIRECT } = require("../src/lib/direct");
const { saveLive } = require("../src/data/live");
const { LiveEngine } = require("../src/core/live");
const { LiveSessionScreen, LIVE_CONTROL_MIN } = require("../src/screens/live/LiveSessionScreen");
const { recorder: mockRecorder } = require("../src/lib/gpsNative");
const { openTraces } = require("../src/data/traces");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
const show = (sport: string, start: object = {}) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
    <SafeAreaProvider initialMetrics={metrics}><ToastProvider><LiveSessionScreen navigation={nav} route={{ params: { sport, start: { ...DEFAULT_DIRECT, ...start } } }} /><DialogHost /></ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
const fix = (i: number): Fix => ({ lat: 48.85 + i * 0.000045, lon: 2.35, alt: 100, altAcc: 5, acc: 5, t: Date.now() + i * 1000 });
const minHeight = (id: string) => {
  const raw = screen.getByTestId(id).props.style;
  return StyleSheet.flatten(typeof raw === "function" ? raw({ pressed: false }) : raw).minHeight as number;
};

beforeEach(async () => {
  await saveLive("owner-a", null);
  mockState.permission = "ok";
  mockRecord.mockClear();
  mockStore.clear();
  mockGps.clear();
  mockState.updates = false;
  mockState.active = null;
});

const live = () => (mockStore.get("titan.live.v1:owner-a") as { state: import("../src/core/live").LiveState }).state;
const kept = () => mockGps.get("titan.gps.v1:owner-a")!;

test("a GPS sport: one « Démarrer » runs the clock and the GPS; the moving, stopped and paused time is one touch away", async () => {
  show("running");
  await waitFor(() => expect(mockState.updates).toBe(true));
  expect(live().status).toBe("active");
  await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: 31 }, (_, i) => fix(i)))));
  expect(await screen.findByTestId("gps-main-distance")).toBeTruthy();
  expect(screen.getByTestId("gps-state").props.accessibilityLabel).toMatch(/Signal GPS \(± 5 m\)/);
  expect(LIVE_CONTROL_MIN).toBe(72);
  for (const id of ["live-toggle", "live-finish", "live-lap"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
  fireEvent.press(screen.getByTestId("gps-more"));
  fireEvent.press(await screen.findByTestId("gps-more-detail"));
  expect((await screen.findByTestId("gps-row-moving")).props.accessibilityLabel).toMatch(/^En mouvement : \d+:\d\d$/);
  expect(screen.getByTestId("gps-row-elapsed").props.accessibilityLabel).toMatch(/^Temps total : \d+:\d\d/);

  // In pause both stop: the precision of a position no longer received is not shown, the state is said in one word.
  fireEvent.press(screen.getByTestId("live-toggle"));
  await waitFor(() => expect(mockState.updates).toBe(false));
  await waitFor(() => expect(screen.getByTestId("gps-state").props.accessibilityLabel).toBe("En pause"));
  expect(kept().status).toBe("paused");
  await waitFor(() => expect(live().status).toBe("paused"));
  // The totals of the GPS reach the live engine, never a position.
  expect((live().gps as { distanceM: number }).distanceM).toBeGreaterThan(100);
  expect(JSON.stringify(live())).not.toContain("48.85");
  expect((await screen.findByTestId("gps-row-paused")).props.accessibilityLabel).toMatch(/^En pause : 0:0\d$/);
  for (const id of ["live-toggle", "live-finish"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
});

test("a sport without GPS: no time breakdown is invented (the live engine only knows its active time)", async () => {
  show("muscu_gym");
  await screen.findByTestId("live-toggle");
  expect(screen.getByTestId("live-time")).toBeTruthy();
  for (const id of ["gps-more", "gps-state", "gps-main-distance", "live-no-gps"]) expect(screen.queryByTestId(id)).toBeNull();
  expect(mockState.updates).toBe(false);
  for (const id of ["live-toggle", "live-finish", "live-set"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
});

test("the position refused: the clock goes on without the GPS, says so in one line, and the distance is asked for at the end", async () => {
  mockState.permission = "denied";
  show("running");
  expect(await screen.findByText("Sans GPS, tu noteras la distance à la fin.")).toBeTruthy();
  expect(live().status).toBe("active");
  expect(mockState.updates).toBe(false);
  expect(kept() ?? null).toBeNull();
  await act(async () => { fireEvent(screen.getByTestId("live-finish"), "longPress"); });
  fireEvent.press(await screen.findByTestId("end-keep"));
  expect(await screen.findByTestId("end-distance")).toBeTruthy();
});

test("the settings chosen before « Démarrer » reach both engines", async () => {
  show("running", { goal: { kind: "distance", value: 5 }, intent: "depasser" });
  await waitFor(() => expect(mockState.updates).toBe(true));
  expect(kept().goal).toEqual({ kind: "distance", km: 5 });
  expect(live()).toMatchObject({ intent: "depasser", goal: { kind: "distance", value: 5 } });
});

test("laps are counted with one touch, and the last one is shown in seconds of effort", async () => {
  show("running");
  await waitFor(() => expect(mockState.updates).toBe(true));
  fireEvent.press(await screen.findByTestId("live-lap"));
  expect(await screen.findByText(/^Tour 1 : 0:0\d$/)).toBeTruthy();
  expect(live().beats.filter((b) => b.kind === "lap")).toHaveLength(1);
});

test("the GPS stopped by the phone stops the clock too: the time without a position is not counted, and it is said", async () => {
  show("running");
  await waitFor(() => expect(mockState.updates).toBe(true));
  await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: 5 }, (_, i) => fix(i)))));
  mockState.updates = false; // the system stopped the service
  await act(async () => void (await mockRecorder.reconcile("owner-a")));
  expect(await screen.findByTestId("gps-interrupted")).toBeTruthy();
  await waitFor(() => expect(live().status).toBe("paused"));
  expect(kept().interrupted).toBe(true);
});

/** An outing of `seconds` that ends now, at 3 m/s, with its live session: as this phone keeps both. */
async function seedBoth(sport: string, seconds: number) {
  const { createRecorder } = jest.requireActual("../src/lib/gpsRecorder") as typeof import("../src/lib/gpsRecorder");
  const T = Date.now() - seconds * 1000;
  let clock = T;
  const rec = createRecorder({
    read: async (k: string) => (mockGps.get(k) ? JSON.parse(JSON.stringify(mockGps.get(k))) : null),
    write: async (k: string, v: Recording | null) => void mockGps.set(k, v ? JSON.parse(JSON.stringify(v)) : null),
    startUpdates: async () => {}, stopUpdates: async () => {}, updatesRunning: async () => true, now: () => clock,
  });
  await rec.start("owner-a", sport);
  for (let s = 0; s < seconds; s += 60) {
    clock = T + Math.min(seconds, s + 58) * 1000;
    await rec.append("owner-a", Array.from({ length: 30 }, (_, i) => ({ lat: 48.85 + (s + i * 2) * 0.000027, lon: 2.35, alt: null, altAcc: null, acc: 5, t: T + (s + i * 2) * 1000 })));
  }
  mockState.updates = true;
  mockState.active = "owner-a";
  const started = LiveEngine.step(LiveEngine.create({ sportId: sport, seed: "seed", intent: "atteindre", owner: "owner-a" }), { type: "start" }, T).state;
  await saveLive("owner-a", LiveEngine.step(started, { type: "tick" }, Date.now()).state);
}

test("« Terminer » after a GPS outing: the totals measured by the phone, one save, then both are emptied", async () => {
  await seedBoth("running", 600);
  show("running");
  await screen.findByTestId("gps-main-distance");
  await act(async () => { fireEvent(screen.getByTestId("live-finish"), "longPress"); });
  await screen.findByTestId("live-end");
  expect(screen.queryByTestId("end-keep")).toBeNull(); // ten minutes: no question
  expect(screen.getByTestId("end-measured").props.children).toMatch(/^1,\d\d\skm, 5:\d\d\s\/km$/);
  expect(screen.queryByTestId("end-distance")).toBeNull(); // measured: nothing to type
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.objectContaining({ eventId: "event-1" })));
  const draft = mockRecord.mock.calls[0]![0] as import("../src/core/session").SessionDraft;
  expect(draft).toMatchObject({ sport: "running", distance: expect.stringMatching(/^1,\d+$/), durM: expect.stringMatching(/^(9|10)$/), gps: { v: 1, family: "run" } });
  expect(draft.live).toMatchObject({ sport: "running" });
  expect(draft.gpsRouteId).toMatch(/^gps-/);
  expect(JSON.stringify(draft)).not.toContain("48.85");
  expect(kept() ?? null).toBeNull();
  expect(mockStore.has("titan.live.v1:owner-a")).toBe(false);
  expect(mockState.active).toBeNull();
});

test("N3 : une sortie avec une pause garde cette pause dans sa trace quand les tracés sont ouverts, et la même trace qu'avant sinon", async () => {
  for (const open of [true, false]) {
    openTraces(open);
    mockStore.clear(); nav.replace.mockClear();
    await seedBoth("running", 600);
    const rec = mockGps.get("titan.gps.v1:owner-a")!, points = rec.track.segs[0]!, half = Math.floor(points.length / 2);
    mockGps.set("titan.gps.v1:owner-a", { ...rec, track: { ...rec.track, segs: [points.slice(0, half), points.slice(half + 30)] }, stretches: [{ s: rec.startedAt, e: points[half - 1]!.t, why: "pause" }, { s: points[half + 30]!.t, e: null, why: "pause" }] });
    await mockRecorder.reconcile("owner-a");
    const view = show("running");
    await screen.findByTestId("gps-main-distance");
    await act(async () => { fireEvent(screen.getByTestId("live-finish"), "longPress"); });
    await screen.findByTestId("live-end");
    await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
    await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
    const [route] = mockStore.get("titan.routes-outbox.v1:owner-a") as import("../src/lib/routeSync").PendingRoute[];
    expect([route!.track.v, route!.track.pauses?.length]).toEqual(open ? [2, 1] : [1, undefined]);
    view.unmount();
  }
  openTraces(false);
});
