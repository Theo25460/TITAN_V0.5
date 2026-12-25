/* V1.7.7, L2 — a live GPS outing on the one effort screen: what is measured, what the engine sees right now, what guides the athlete (route,
   way back, goal, step), the sheets, and « Terminer » with the detail of the outing. The location service is faked; the recorder, the
   engine, the route library and the personal points are the real ones, on the in-memory key-value store. Outings are built with a
   recorder whose clock is driven by the test and that ends « now », then handed to the screen as the stored recording. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, configure, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import type { Deps, RawFix, Recording, StartSetup } from "../src/lib/gpsRecorder";

configure({ asyncUtilTimeout: 5000 });
jest.setTimeout(30000);
const mockStore = new Map<string, Recording | null>();
const mockState = { permission: "ok" as "ok" | "denied" | "blocked" | "unavailable", updates: false, active: null as string | null };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockDraft = jest.fn(async (..._a: any[]) => true);
const mockAlert = jest.fn();
const mockRecord = jest.fn(async (_d: unknown) => ({ details: { client_event_id: "event-1" } }));
const mockWeek = { view: { occurrences: [] as unknown[] } };
jest.mock("../src/lib/gpsNative", () => {
  const { createRecorder } = jest.requireActual("../src/lib/gpsRecorder");
  const { loadRouteForFollow } = jest.requireActual("../src/lib/routeLibrary");
  const recorder = createRecorder({
    read: async (k: string) => (mockStore.get(k) ? JSON.parse(JSON.stringify(mockStore.get(k))) : null),
    write: async (k: string, v: Recording | null) => void mockStore.set(k, v ? JSON.parse(JSON.stringify(v)) : null),
    startUpdates: async () => void (mockState.updates = true),
    stopUpdates: async () => void (mockState.updates = false),
    updatesRunning: async () => mockState.updates,
    now: () => Date.now(),
    loadRoute: (owner: string, id: string) => loadRouteForFollow(owner, id),
    alert: (kind: string) => mockAlert(kind),
  });
  return {
    recorder,
    ensureLocationPermission: async () => mockState.permission,
    getActiveOwner: async () => mockState.active,
    setActiveOwner: async (o: string | null, expected?: string) => {
      if (expected === undefined || mockState.active === expected) mockState.active = o;
    },
  };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/drafts", () => ({ saveDraft: (...a: unknown[]) => mockDraft(...a) }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: [], active: [], confirmed: [] }), useRecordSession: () => ({ mutateAsync: (d: unknown) => mockRecord(d), isPending: false }) }));
jest.mock("../src/data/api", () => ({ routeSave: jest.fn(async () => ({})), routeLink: jest.fn(async () => ({})) }));
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: jest.fn(async () => undefined) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/reminders", () => ({ ensurePermission: async () => true }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => mockWeek.view }));
jest.mock("expo-speech", () => ({ speak: jest.fn(), stop: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const RN = require("react-native");
const React = require("react") as typeof import("react");
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { GpsRecordScreen } = require("../src/screens/session/GpsRecordScreen");
const { DirectButton, FollowRow } = require("../src/screens/live/DirectStart");
const { DEFAULT_DIRECT } = require("../src/lib/direct") as typeof import("../src/lib/direct");
const { saveLive } = require("../src/data/live") as typeof import("../src/data/live");
const { createRecorder, recKey } = require("../src/lib/gpsRecorder") as typeof import("../src/lib/gpsRecorder");
const { loadGpsPrefs, saveGpsPrefs } = require("../src/lib/gpsPrefs") as typeof import("../src/lib/gpsPrefs");
const { listPlaces, addPlace } = require("../src/lib/places") as typeof import("../src/lib/places");
const { listOfflineRoutes, loadRouteForFollow, saveRouteOffline } = require("../src/lib/routeLibrary") as typeof import("../src/lib/routeLibrary");
const { voiceEnabled } = require("../src/lib/voiceCoach") as typeof import("../src/lib/voiceCoach");
const { GpsNav, GpsSession } = require("../src/core") as typeof import("../src/core");
/* eslint-enable @typescript-eslint/no-require-imports */

const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
const show = (params: { sport: string; follow?: string; start?: import("../src/lib/direct").DirectSettings } = { sport: "running" }, frame = { width: 360, height: 780 }) =>
  render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, ...frame }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>
      <ToastProvider><GpsRecordScreen navigation={nav} route={{ params }} /><DialogHost /></ToastProvider>
    </SafeAreaProvider>,
  );

const M_PER_DEG = (Math.PI / 180) * 6371008.8;
const LAT = 48.58, LON = 7.7;
const point = (north: number, east = 0) => ({ lat: LAT + north / M_PER_DEG, lon: LON + east / (M_PER_DEG * Math.cos((LAT * Math.PI) / 180)) });
type Drive = { rec: ReturnType<typeof createRecorder>; fix: (north: number, sec: number, east?: number, over?: Partial<RawFix>) => RawFix; feed: (fixes: RawFix[]) => Promise<void>; clock: (sec: number) => void };
/** Builds an outing of `seconds` that ends now, and stores it as the recording the screen finds (the service still running). */
async function seed(sport: string, seconds: number, drive: (d: Drive) => Promise<void>, setup: StartSetup = {}) {
  const T = Date.now() - seconds * 1000;
  let clock = T;
  const local = new Map<string, unknown>();
  const deps: Deps = {
    read: async (k) => (local.get(k) ? JSON.parse(JSON.stringify(local.get(k))) : null),
    write: async (k, v) => void local.set(k, v ? JSON.parse(JSON.stringify(v)) : null),
    startUpdates: async () => {},
    stopUpdates: async () => {},
    updatesRunning: async () => true,
    now: () => clock,
    loadRoute: (owner, id) => loadRouteForFollow(owner, id),
  };
  const rec = createRecorder(deps);
  await rec.start("owner-a", sport, setup);
  const fix: Drive["fix"] = (north, sec, east = 0, over = {}) => ({ ...point(north, east), alt: null, altAcc: null, acc: 5, t: T + sec * 1000, ...over });
  const feed: Drive["feed"] = async (fixes) => {
    for (let i = 0; i < fixes.length; i += 30) {
      const part = fixes.slice(i, i + 30);
      clock = part[part.length - 1]!.t;
      await rec.append("owner-a", part);
    }
  };
  await drive({ rec, fix, feed, clock: (sec) => (clock = T + sec * 1000) });
  const stored = local.get(recKey("owner-a")) as Recording;
  mockStore.set(recKey("owner-a"), stored);
  mockState.updates = stored.status === "recording";
  mockState.active = "owner-a";
  return stored;
}
/** `seconds` of steady movement north at `speed` m/s, one fix every 2 s, ending at second `until`. */
const cruise = (d: Drive, from: number, speed: number, start: number, until: number, over: Partial<RawFix> = {}) => {
  const out: RawFix[] = [];
  for (let s = start; s <= until; s += 2) out.push(d.fix(from + speed * (s - start), s, 0, { spd: speed, hdg: 0, ...over }));
  return out;
};
const stored = () => mockStore.get(recKey("owner-a"))!;
const label = (id: string) => screen.getByTestId(id).props.accessibilityLabel as string;
const toggle = () => label("live-toggle");
const running = () => waitFor(() => { expect(mockState.updates).toBe(true); expect(toggle()).toBe("Pause"); });
/** « Carte et options », then one of its rows. */
const more = async (row: string) => { fireEvent.press(await screen.findByTestId("gps-more")); fireEvent.press(await screen.findByTestId(row)); };
const stop = async () => {
  await act(async () => { fireEvent(screen.getByTestId("live-finish"), "longPress"); });
  await screen.findByTestId("live-end");
};

beforeEach(async () => {
  resetDialogs();
  await saveLive("owner-a", null);
  mockRecord.mockClear();
  await AsyncStorage.clear();
  mockStore.clear();
  mockWeek.view = { occurrences: [] };
  mockState.permission = "ok";
  mockState.updates = false;
  mockState.active = null;
  [mockDraft, mockAlert, nav.replace, nav.goBack, nav.navigate].forEach((f) => f.mockClear());
});

test("the figures of an outing: the distance first, the duration, then the usual figures of the sport; the map is a choice kept for the account", async () => {
  await seed("running", 300, async (d) => d.feed(cruise(d, 0, 3, 0, 300)));
  const first = show();
  // One figure that counts, four others at most (SEA-15).
  expect(await screen.findByTestId("gps-main-distance")).toBeTruthy();
  expect(label("gps-main-distance")).toMatch(/^Distance : 0,90 km$/);
  expect(label("gps-main-duration")).toMatch(/^Durée : 5:0\d$/);
  expect(label("gps-cell-speed")).toMatch(/^Allure : 5:33 \/km$/); // the receiver's own speed, 3 m/s
  expect(label("gps-cell-avgMoving")).toMatch(/^Allure moyenne/);
  expect(label("gps-cell-ascent")).toMatch(/non disponible\. Altitude pas assez fiable/); // never a made-up figure
  expect(within(screen.getByTestId("effort-measures")).getAllByTestId(/^gps-(main|cell)-/)).toHaveLength(5);
  expect(label("gps-state")).toBe("Signal GPS (± 5 m)");
  expect(screen.getByText("GPS précis")).toBeTruthy();
  expect(screen.queryByTestId("gps-map")).toBeNull();

  await more("gps-more-map");
  await screen.findByTestId("gps-view-map");
  expect(label("gps-map-surface")).toMatch(/Carte de la sortie : 0,90 km parcourus/);
  expect(label("gps-map-scale")).toBe("Échelle : 100 m"); // zoom 16 on foot
  fireEvent.press(screen.getByTestId("gps-map-zoom-out"));
  expect(label("gps-map-scale")).toBe("Échelle : 200 m");
  expect(screen.queryByTestId("gps-map-recenter")).toBeNull(); // still following the position
  expect(screen.getByTestId("gps-main-distance")).toBeTruthy();
  expect(within(screen.getByTestId("effort-measures")).getAllByTestId(/^gps-(main|cell)-/)).toHaveLength(3); // two figures only under the map
  await waitFor(async () => expect((await loadGpsPrefs("owner-a")).view).not.toBe("dash"));
  for (const id of ["live-toggle", "live-finish", "gps-more"]) expect(screen.getByTestId(id)).toBeTruthy();
  first.unmount();
  show();
  expect(await screen.findByTestId("gps-view-map")).toBeTruthy(); // remembered
});

test("a stop is said as a stop (« À l’arrêt… »), with the signal still good — not as a lost signal", async () => {
  await seed("cycling", 250, async (d) => {
    await d.feed(cruise(d, 0, 6, 0, 120));
    const halt: RawFix[] = [];
    for (let s = 122; s <= 250; s += 2) halt.push(d.fix(720 + (s % 4 ? 0.5 : -0.5), s, 0, { spd: 0 }));
    await d.feed(halt);
  });
  show({ sport: "cycling" });
  await screen.findByTestId("gps-main-distance");
  expect(label("gps-state")).toMatch(/^À l’arrêt depuis 2:(0[5-9]|1\d)$/);
  expect(screen.queryByText(/Signal/)).toBeNull();
  expect(label("gps-cell-speed")).toBe("Vitesse : 0,0 km/h");
  expect(label("gps-main-distance")).toMatch(/^Distance : 0,72 km$/);
  expect(label("gps-main-duration")).toMatch(/^Durée : 2:0\d$/); // the stop is not in the duration (automatic pause)
  await more("gps-more-detail");
  expect((await screen.findByTestId("gps-row-moving")).props.accessibilityLabel).toMatch(/^En mouvement : 2:0\d$/);
  expect(stored().track.segs.flat().length).toBeLessThan(70);
});

test("no position for 40 s is a lost signal; an imprecise one is a weak signal that is not used", async () => {
  await seed("running", 100, async (d) => d.feed(cruise(d, 0, 3, 0, 60)));
  const view = show();
  await screen.findByTestId("gps-main-distance");
  expect(label("gps-state")).toMatch(/Signal GPS perdu/);
  expect(screen.getByText("Signal perdu")).toBeTruthy();
  expect(label("gps-cell-speed")).toMatch(/non disponible/);
  view.unmount();

  await seed("running", 60, async (d) => {
    await d.feed(cruise(d, 0, 3, 0, 40));
    await d.feed(cruise(d, 120, 3, 42, 60, { acc: 55 }));
  });
  show();
  await screen.findByTestId("gps-main-distance");
  expect(label("gps-state")).toBe("Signal faible (± 55 m) : position non utilisée.");
  expect(screen.getByText(/^GPS faible/)).toBeTruthy(); // said in words, not by a colour alone
  expect(stored().track.why?.accuracy).toBe(10);
});

test("a short touch on « Arrêter » asks first: « Continuer » keeps recording, only the confirmation stops it", async () => {
  await seed("running", 120, async (d) => d.feed(cruise(d, 0, 3, 0, 120)));
  show();
  fireEvent.press(await screen.findByTestId("live-finish"));
  expect(await screen.findByText("Arrêter la séance ?")).toBeTruthy();
  expect(stored().status).toBe("recording"); // still running while the question is open
  fireEvent.press(screen.getByText("Continuer"));
  await waitFor(() => expect(screen.queryByText("Arrêter la séance ?")).toBeNull());
  expect(stored().status).toBe("recording");
  expect(mockState.updates).toBe(true);
  await waitFor(() => {
    if (!screen.queryByText("Arrêter la séance ?")) fireEvent.press(screen.getByTestId("live-finish"));
    expect(screen.getByText("Le chrono continue tant que tu n’as pas répondu.")).toBeTruthy();
  });
  fireEvent.press(screen.getAllByText("Arrêter").at(-1)!);
  await screen.findByTestId("live-end");
  expect(mockState.updates).toBe(false);
  // Stopped is a pause until the save: « Reprendre » takes the same outing up again.
  await act(async () => { fireEvent.press(screen.getByTestId("end-resume")); });
  await running();
  expect(stored().status).toBe("recording");
});

test("« Terminer »: one screen; the detail has the breakdown, the splits, the quality of the data and how it is computed; one touch saves it all", async () => {
  await seed("running", 1500, async (d) => {
    await d.feed(cruise(d, 0, 3, 0, 800)); // 2.4 km
    const halt: RawFix[] = [];
    for (let s = 802; s <= 920; s += 2) halt.push(d.fix(2400 + (s % 4 ? 0.4 : -0.4), s));
    await d.feed(halt); // 2 min standing
    d.clock(920);
    await d.rec.pause("owner-a");
    d.clock(1100); // 3 min of pause
    await d.rec.resume("owner-a");
    await d.feed([d.fix(2400, 1102), d.fix(2700, 1202), ...cruise(d, 2700, 3, 1204, 1500), d.fix(9000, 1500.5)]); // 100 s without a position, then one impossible jump
  });
  show();
  fireEvent.press(await screen.findByTestId("live-toggle"));
  await waitFor(() => expect(label("gps-state")).toBe("En pause"));
  await more("gps-more-detail");
  expect((await screen.findByTestId("gps-row-paused")).props.accessibilityLabel).toMatch(/^En pause : 3:0\d$/);
  expect(label("gps-row-stopped")).toMatch(/^À l’arrêt : (1:5\d|2:0\d)\. 1 arrêt, le plus long (1 min 5\d|2 min( 0\d)?)$/);
  fireEvent.press(screen.getAllByLabelText("Fermer").at(-1)!);

  await stop();
  expect(label("end-time")).toMatch(/^Durée de la séance, 18 min/); // the effort is the duration, in big
  expect(screen.getByTestId("end-measured").props.children).toMatch(/^3,2\d\skm, 5:3\d\s\/km$/);
  expect(screen.queryByTestId("end-distance")).toBeNull(); // measured: nothing to type
  fireEvent.press(screen.getByTestId("end-detail"));
  // Finished while paused: the outing ends where it last ran.
  expect((await screen.findByTestId("gps-row-elapsed")).props.accessibilityLabel).toMatch(/^Temps total : 25:\d\d\. Du départ à la fin$/);
  expect(label("gps-row-moving")).toMatch(/^En mouvement : 18:[12]\d$/);
  expect(label("gps-row-missing")).toMatch(/^Sans position : 1:40\. /);
  expect(label("gps-row-avg-moving")).toMatch(/^Allure moyenne en mouvement : 5:3\d \/km$/);
  expect(label("gps-row-avg-overall")).toMatch(/^Allure moyenne globale : 7:[2-4]\d \/km\. Arrêts, pauses et trous compris$/);
  expect(label("gps-total-distance")).toMatch(/^Distance : 3,2\d km$/);
  expect(within(screen.getByTestId("gps-timebar")).getByText(/^En mouvement 18 min/)).toBeTruthy();
  expect(within(screen.getByTestId("gps-timebar")).getByText(/^Sans position 1 min 40$/)).toBeTruthy();
  expect(screen.getByText("Dénivelé : altitude pas assez fiable sur cette sortie, aucun chiffre n’est affiché.")).toBeTruthy();
  const splits = within(screen.getByTestId("gps-splits"));
  expect(splits.getByText("km 1")).toBeTruthy();
  expect(splits.getByText("km 3")).toBeTruthy();
  const quality = within(screen.getByTestId("gps-quality"));
  expect(quality.getByText(/1 position refusée : vitesse impossible pour ce sport\./)).toBeTruthy();
  expect(quality.getByText(/Trou de 1 min 40 vers le km 2,4 : 0,30 km à vol d’oiseau, non ajoutés à la distance\./)).toBeTruthy();
  expect(label("gps-map-surface")).toMatch(/en 2 tronçons non reliés/);
  // The method, on demand.
  expect(screen.queryByText(/^Temps total : du départ à la fin/)).toBeNull();
  fireEvent.press(screen.getByTestId("gps-how"));
  expect(screen.getByText(/^Temps total : du départ à la fin, 25 min/)).toBeTruthy();
  expect(screen.getByText(/un arrêt est compté quand tu restes dans un rayon d’environ 6 m/)).toBeTruthy();
  expect(screen.getByText("La durée de la séance est le temps en mouvement.")).toBeTruthy();
  fireEvent.press(screen.getAllByLabelText("Fermer").at(-1)!);
  // Then the session: the effort as the duration, the digest with it, and a copy of the route kept on the phone to follow it later.
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.objectContaining({ eventId: "event-1" })));
  const draft = mockRecord.mock.calls[0]![0] as import("../src/core/session").SessionDraft;
  expect(Math.abs(draft.gpx!.movingMinutes! - 18.3)).toBeLessThan(0.2);
  expect(draft.gps).toMatchObject({ v: 1, family: "run", pausedS: 180, missingS: 100, gapDistanceM: 300 });
  const kept = await listOfflineRoutes("owner-a");
  expect(kept).toHaveLength(1);
  expect(kept[0]).toMatchObject({ id: draft.gpsRouteId, origin: "recorded", sport: "running" });
  expect((await loadRouteForFollow("owner-a", draft.gpsRouteId!))!.segs).toHaveLength(2);
  expect(mockStore.get(recKey("owner-a")) ?? null).toBeNull();
});

test("a route kept on the phone is named before the start, followed after it, and the banner says what is left with a range", async () => {
  const line = GpsNav.makeRoute([Array.from({ length: 81 }, (_, i) => point(i * 50))], { name: "Tour du lac" })!; // 4 km north
  await saveRouteOffline("owner-a", "r1", line);
  // « Suivre ce parcours » opens the form of the sport on « En direct », with the route; « Démarrer » stays the athlete's.
  const door = show({ sport: "running", follow: "r1" });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "running", mode: "live", follow: "r1" }));
  expect(mockState.updates).toBe(false);
  door.unmount();
  const row = render(<FollowRow id="r1" onRemove={() => {}} onRoutes={() => {}} />);
  expect(await screen.findByText("Tour du lac")).toBeTruthy();
  expect(screen.getByText(/^Parcours à suivre, 4,00\skm$/)).toBeTruthy();
  row.unmount();
  const view = show({ sport: "running", start: { ...DEFAULT_DIRECT, follow: "r1" } });
  await running();
  expect(stored().follow).toMatchObject({ id: "r1", name: "Tour du lac" });
  expect(within(screen.getByTestId("gps-follow")).getByText("En attente d’une position fiable pour te situer.")).toBeTruthy();
  view.unmount();

  // 80 m east of the start of the line: not on it yet.
  await seed("running", 20, async (d) => d.feed([d.fix(0, 2, 80), d.fix(4, 4, 80), d.fix(8, 6, 80)]), { follow: { id: "r1", name: "Tour du lac" } });
  const far = show({ sport: "running", follow: "r1" });
  expect(await screen.findByText("À 80 m du parcours")).toBeTruthy();
  far.unmount();

  // 6 minutes along it at 3 m/s: 1 080 m done, 2.92 km left, the estimate is a range at the pace of this outing.
  await seed("running", 360, async (d) => d.feed(cruise(d, 0, 3, 0, 360)), { follow: { id: "r1", name: "Tour du lac" } });
  show({ sport: "running", follow: "r1" });
  const banner = within(await screen.findByTestId("gps-follow"));
  expect(banner.getByText("Tour du lac")).toBeTruthy();
  expect(banner.getByText(/^Reste 2,92\skm, arrivée dans 14–20 min$/)).toBeTruthy();
  expect(banner.getByText("Estimation hors arrêts ; le relief à venir n’est pas pris en compte.")).toBeTruthy();
  // The planned line is on the map, apart from the travelled trace: a route to follow always shows it.
  // The map reads its own copy of the route: it may come a moment after the banner.
  await waitFor(() => expect(label("gps-map-surface")).toMatch(/parcours à suivre en pointillés/));
});

test("leaving the route shows « Hors parcours » with the distance; a route that is not on the phone is said as such", async () => {
  await saveRouteOffline("owner-a", "r1", GpsNav.makeRoute([Array.from({ length: 81 }, (_, i) => point(i * 50))], { name: "Tour du lac" })!);
  await seed("running", 244, async (d) => {
    await d.feed(cruise(d, 0, 3, 0, 200));
    await d.feed(Array.from({ length: 22 }, (_, i) => d.fix(600, 202 + i * 2, (i + 1) * 6)));
  }, { follow: { id: "r1", name: "Tour du lac" } });
  const view = show();
  const banner = within(await screen.findByTestId("gps-follow"));
  expect(banner.getByText(/^Hors parcours, à 13\d\sm$/)).toBeTruthy();
  expect(stored().follow!.state.off).toBe(true);
  view.unmount();

  // An outing that follows a route since removed from the phone: the banner says so instead of showing a stale figure.
  await seed("running", 20, async (d) => d.feed([d.fix(0, 2), d.fix(6, 4), d.fix(12, 6)]), { follow: { id: "gone", name: "Ancien parcours" } });
  const missing = show();
  expect(await screen.findByText("Ce parcours n’est pas sur ce téléphone.")).toBeTruthy();
  missing.unmount();
  mockStore.clear();
  mockState.updates = false;
  const onRoutes = jest.fn();
  const row = render(<FollowRow id="gone" onRemove={() => {}} onRoutes={onRoutes} />);
  expect(await screen.findByText("Il n’est pas sur ce téléphone. Ouvre-le dans Mes parcours.")).toBeTruthy();
  fireEvent.press(screen.getByTestId("direct-follow"));
  expect(onRoutes).toHaveBeenCalled();
  row.unmount();
  show({ sport: "running", start: { ...DEFAULT_DIRECT, follow: "gone" } });
  await running();
  expect(stored().follow).toBeNull(); // nothing pretends to follow a line that is not there
});

test("« Retour au départ »: the two honest options, the straight line as an indication only, and the way back by the same path", async () => {
  await seed("hiking", 800, async (d) => {
    await d.feed(cruise(d, 0, 1.5, 0, 400)); // 600 m north
    await d.feed(Array.from({ length: 200 }, (_, i) => d.fix(600, 402 + i * 2, (i + 1) * 3))); // 600 m east
  });
  show({ sport: "hiking" });
  await more("gps-more-back");
  const same = within(await screen.findByTestId("gps-back-same"));
  expect(same.getByText("Par le même chemin")).toBeTruthy();
  expect(same.getByText(/1,20\skm/)).toBeTruthy();
  expect(same.getByText(/^Environ 11–17 min à ton rythme, sans les arrêts ni le relief\.$/)).toBeTruthy();
  expect(screen.getByText("Pas disponible ici : il faut une connexion et un service de routage.")).toBeTruthy();
  expect(screen.getByText(/^Départ à 84\d\sm à vol d’oiseau, direction sud-ouest\.$/)).toBeTruthy();
  expect(screen.getByText("TITAN ne garantit ni l’état ni la sécurité du chemin.")).toBeTruthy();
  expect(screen.queryByTestId("gps-follow")).toBeNull();
  fireEvent.press(screen.getByTestId("gps-back-on"));
  const banner = within(await screen.findByTestId("gps-follow"));
  expect(banner.getByText("Retour au départ")).toBeTruthy();
  expect(banner.getByText(/^Reste 1,(19|20)\skm, retour dans 11–17 min$/)).toBeTruthy();
  expect(stored().back!.state.joined).toBe(true);
  // The map draws the way back, never a straight line; asked again, it can be stopped.
  expect(label("gps-map-surface")).toMatch(/chemin du retour en pointillés/);
  await more("gps-more-back");
  fireEvent.press(await screen.findByTestId("gps-back-off"));
  await waitFor(() => expect(stored().back).toBeNull());
});

test("a trace with a pause says its hole in the way back, and a trace too short says so", async () => {
  await seed("running", 400, async (d) => {
    await d.feed(cruise(d, 0, 3, 0, 100));
    d.clock(100);
    await d.rec.pause("owner-a");
    d.clock(200);
    await d.rec.resume("owner-a");
    await d.feed(cruise(d, 800, 3, 202, 400)); // resumed 500 m further
  });
  const view = show();
  await more("gps-more-back");
  expect(await screen.findByText(/^1 partie sans position, environ 0,50\skm à vol d’oiseau\.$/)).toBeTruthy();
  view.unmount();
  await seed("running", 5, async () => {});
  show();
  await more("gps-more-back");
  expect(await screen.findByText(/^Pas encore assez de trace/)).toBeTruthy();
  expect(screen.queryByTestId("gps-back-on")).toBeNull();
});

test("« Ajouter un point ici » saves a private point at the latest good position", async () => {
  await addPlace("owner-a", { name: "Abri du col", kind: "shelter", lat: point(200).lat, lon: point(200).lon, note: "" });
  await seed("running", 120, async (d) => d.feed(cruise(d, 0, 3, 0, 120)));
  show();
  await more("gps-more-place");
  expect(await screen.findByText(/± 5\sm/)).toBeTruthy(); // where the point goes, and how precisely
  expect(screen.getByText("Ce point reste privé : toi seul le vois.")).toBeTruthy();
  expect(screen.getByTestId("gps-place-add").props.accessibilityState.disabled).toBe(true); // a point needs a name
  fireEvent.changeText(screen.getByTestId("gps-place-name"), "  Fontaine   du lavoir ");
  fireEvent.press(screen.getByTestId("gps-place-kind-water"));
  fireEvent.press(screen.getByTestId("gps-place-add"));
  await waitFor(async () => expect(await listPlaces("owner-a")).toHaveLength(2));
  const added = (await listPlaces("owner-a"))[1]!;
  const here = point(360);
  expect(added).toMatchObject({ name: "Fontaine du lavoir", kind: "water", lat: Math.round(here.lat * 1e5) / 1e5, lon: Math.round(here.lon * 1e5) / 1e5, dirty: true });
  expect(await screen.findByText("Point ajouté")).toBeTruthy();
  // Both points are now markers on the map.
  await more("gps-more-map");
  await waitFor(() => expect(label("gps-map-surface")).toMatch(/2 points personnels/));
});

test("without a position yet, a point cannot be posed and the sheet says why", async () => {
  await seed("running", 4, async () => {});
  show();
  await more("gps-more-place");
  expect(await screen.findByText("Attends que le GPS te situe pour poser un point.")).toBeTruthy();
  fireEvent.changeText(screen.getByTestId("gps-place-name"), "Source");
  expect(screen.getByTestId("gps-place-add").props.accessibilityState.disabled).toBe(true);
  expect(label("gps-state")).toBe("Recherche du signal GPS…");
});

test("a session in steps: the banner says the step, what is left and what comes next; « Étape » ends it by hand", async () => {
  const steps = GpsSession.buildPlan({ warmup: { by: "manual" }, reps: 2, work: { by: "distance", value: 400 }, recover: { by: "time", value: 90 }, cooldown: null });
  await seed("running", 100, async (d) => d.feed(cruise(d, 0, 3, 0, 100)), { plan: { steps, alerts: true } });
  show();
  const banner = within(await screen.findByTestId("gps-step"));
  expect(banner.getByText(/^Échauffement, depuis 1:4\d$/)).toBeTruthy();
  expect(banner.getByText(/^Ensuite\s: Effort 1\/2, 0,40\skm$/)).toBeTruthy();
  expect(label("gps-step-skip")).toBe("Étape suivante");
  fireEvent.press(screen.getByTestId("gps-step-skip"));
  await waitFor(() => expect(stored().plan!.cursor.index).toBe(1));
  expect(stored().plan!.cursor.laps[0]).toMatchObject({ kind: "warmup", manual: true, metres: 300 });
  expect(await within(screen.getByTestId("gps-step")).findByText(/^Effort 1\/2, reste 0,40\skm$/)).toBeTruthy();
  expect(within(screen.getByTestId("gps-step")).getByText(/^Ensuite\s: Récupération 1\/1, 1:30$/)).toBeTruthy();
  // A batch from the background task ends the 400 m: the banner follows, and the vibration was asked for.
  const last = stored().track.segs.at(-1)!.at(-1)!;
  await act(async () => void (await require("../src/lib/gpsNative").recorder.append("owner-a", Array.from({ length: 25 }, (_, i) => ({ ...point(300 + (i + 1) * 17), alt: null, altAcc: null, acc: 5, t: last.t + (i + 1) * 2000 })))));
  await waitFor(() => expect(stored().plan!.cursor.index).toBe(2));
  expect(mockAlert).toHaveBeenCalledWith("step");
  expect(await within(screen.getByTestId("gps-step")).findByText(/^Récupération 1\/1, reste /)).toBeTruthy();
});

test("goal: the banner says where the outing stands; a goal can be set during the outing", async () => {
  await seed("cycling", 600, async (d) => d.feed(cruise(d, 0, 6, 0, 600)), { goal: { kind: "distance", km: 10 } });
  show({ sport: "cycling" });
  const banner = within(await screen.findByTestId("gps-goal"));
  expect(banner.getByText(/^Objectif 10\skm$/)).toBeTruthy();
  expect(banner.getByText(/^Reste 6,40\skm$/)).toBeTruthy();
  expect(banner.getByText(/^Environ 1\d min à 2\d min à ton rythme/)).toBeTruthy();
  await more("gps-more-goal");
  fireEvent.press(await screen.findByTestId("gps-goal-kind-time"));
  fireEvent.changeText(screen.getByTestId("gps-goal-minutes"), "8");
  fireEvent.press(screen.getByTestId("gps-goal-apply"));
  await waitFor(() => expect(stored().goal).toEqual({ kind: "time", minutes: 8 }));
  expect(await within(screen.getByTestId("gps-goal")).findByText("Objectif de durée atteint.")).toBeTruthy();
});

test("the planned session of the day is offered as a goal, never imposed", async () => {
  mockWeek.view = { occurrences: [{ id: "occ-1", status: "today", effective: { sport: "running", day: "2026-11-25" }, planned: { minutes: 45 } }] };
  await seed("running", 60, async (d) => d.feed(cruise(d, 0, 3, 0, 60)));
  show();
  await more("gps-more-goal");
  expect(stored().goal).toBeNull();
  fireEvent.press(await screen.findByTestId("gps-goal-planned"));
  await waitFor(() => expect(stored().goal).toEqual({ kind: "time", minutes: 45 }));
});

test("before the start: goal, steps and voice are chosen in « Réglages de la séance » and travel with « Démarrer »", async () => {
  let settings = DEFAULT_DIRECT;
  const Harness = () => {
    const [s, set] = React.useState(DEFAULT_DIRECT);
    settings = s;
    return <DirectButton sport="running" blocked={null} settings={s} onSettings={set} onStart={() => {}} onOpenWaiting={() => {}} />;
  };
  const before = render(<SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 780 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}><ToastProvider><Harness /><DialogHost /></ToastProvider></SafeAreaProvider>);
  fireEvent.press(screen.getByTestId("direct-settings"));
  fireEvent.press(await screen.findByTestId("direct-goal-time"));
  fireEvent.changeText(screen.getByTestId("direct-goal-value"), "45");
  fireEvent.press(screen.getByTestId("direct-plan"));
  await screen.findByTestId("gps-plan-preview");
  expect(screen.getByTestId("gps-plan-apply").props.accessibilityState.disabled).toBe(true);
  fireEvent.press(screen.getByTestId("gps-plan-warmup-time"));
  fireEvent.changeText(screen.getByTestId("gps-plan-warmup-value"), "10:00");
  fireEvent.press(screen.getByTestId("gps-plan-work-distance"));
  fireEvent.changeText(screen.getByTestId("gps-plan-work-value"), "1,5 km");
  fireEvent.changeText(screen.getByTestId("gps-plan-reps"), "3");
  fireEvent.press(screen.getByTestId("gps-plan-recover-time"));
  fireEvent.changeText(screen.getByTestId("gps-plan-recover-value"), "abc");
  expect(screen.getByText("Corrige la valeur illisible pour valider.")).toBeTruthy();
  expect(screen.getByTestId("gps-plan-apply").props.accessibilityState.disabled).toBe(true);
  fireEvent.changeText(screen.getByTestId("gps-plan-recover-value"), "1:30");
  fireEvent.press(screen.getByTestId("gps-plan-cooldown-manual"));
  const preview = within(screen.getByTestId("gps-plan-preview"));
  expect(preview.getByText("7 étapes")).toBeTruthy();
  for (const line of [/^Échauffement, 10:00$/, /^Effort 1\/3, 1,50\skm$/, /^Récupération 2\/2, 1:30$/, /^Effort 3\/3, 1,50\skm$/, /^Retour au calme, au signal$/]) expect(preview.getByText(line)).toBeTruthy();
  fireEvent.press(screen.getByTestId("gps-plan-alerts"));
  fireEvent.press(screen.getByTestId("gps-plan-apply"));
  expect(await screen.findByText("7 étapes")).toBeTruthy();
  fireEvent(screen.getByTestId("direct-voice"), "valueChange", false);
  expect(settings).toMatchObject({ goal: { kind: "time", value: 45 }, voice: false, plan: { alerts: false } });
  before.unmount();

  show({ sport: "running", start: settings });
  await running();
  const r = stored();
  expect(r.goal).toEqual({ kind: "time", minutes: 45 });
  expect(r.opts).toEqual({ autoPause: true, offRouteAlert: true });
  expect(r.plan!.steps).toHaveLength(7);
  expect(r.plan!.alerts).toBe(false);
  expect(await voiceEnabled()).toBe(false);
  expect(screen.getByTestId("gps-step")).toBeTruthy();
  expect(screen.getByTestId("gps-goal")).toBeTruthy();
});

test("the options of the outing: automatic pause, three figures at most, the voice; kept for the next one", async () => {
  await seed("running", 120, async (d) => d.feed(cruise(d, 0, 3, 0, 120)));
  show();
  await more("gps-more-settings");
  expect(await screen.findByText("Pas de fond de carte ici : ta trace s’affiche seule.")).toBeTruthy();
  expect(screen.queryByTestId("gps-basemap")).toBeNull(); // no switch for something that cannot work
  expect(screen.getByText("Les arrêts ne comptent pas dans la durée.")).toBeTruthy();
  fireEvent.press(screen.getByTestId("gps-auto-pause"));
  expect(await screen.findByText("Les arrêts comptent dans la durée.")).toBeTruthy();
  // The figures: one replaced by another, a fourth is not added.
  expect(screen.getByTestId("gps-field-ascent").props.accessibilityState.selected).toBe(true);
  fireEvent.press(screen.getByTestId("gps-field-ascent"));
  fireEvent.press(screen.getByTestId("gps-field-clock"));
  await waitFor(async () => expect((await loadGpsPrefs("owner-a")).fields.run).toEqual(["speed", "avgMoving", "clock"]));
  fireEvent.press(screen.getByTestId("gps-field-stopped"));
  expect(screen.getByTestId("gps-field-stopped").props.accessibilityState.selected).toBe(false);
  expect(screen.getByTestId("gps-voice").props.accessibilityState.checked).toBe(true);
  fireEvent.press(screen.getByTestId("gps-voice"));
  await waitFor(async () => expect(await voiceEnabled()).toBe(false));
  fireEvent.press(screen.getAllByLabelText("Fermer").at(-1)!);
  expect(await screen.findByTestId("gps-cell-clock")).toBeTruthy();
  expect(screen.queryByTestId("gps-cell-ascent")).toBeNull();
  expect(await loadGpsPrefs("owner-a")).toMatchObject({ autoPause: false });
  await waitFor(() => expect(stored().opts).toEqual({ autoPause: false, offRouteAlert: true }));
});

test("small phone (320 × 640) and large text (×1.3): everything renders, the figures shrink to fit instead of being cut", async () => {
  const dims = jest.spyOn(RN, "useWindowDimensions").mockReturnValue({ width: 320, height: 640, scale: 3, fontScale: 1.3 });
  let view: ReturnType<typeof show> | null = null;
  try {
    await saveRouteOffline("owner-a", "r1", GpsNav.makeRoute([Array.from({ length: 81 }, (_, i) => point(i * 50))], { name: "Tour du lac par la rive nord et le belvédère" })!);
    const steps = GpsSession.buildPlan({ warmup: { by: "time", value: 600 }, reps: 4, work: { by: "distance", value: 1000 }, recover: { by: "time", value: 120 } });
    await seed("trail", 4000, async (d) => d.feed(cruise(d, 0, 3, 0, 4000)), { follow: { id: "r1", name: "Tour du lac par la rive nord et le belvédère" }, plan: { steps, alerts: true }, goal: { kind: "return", at: Date.now() + 3600_000 } });
    view = show({ sport: "trail" }, { width: 320, height: 640 });
    await screen.findByTestId("gps-view-map"); // a route is followed: its line is shown
    for (const id of ["live-toggle", "live-finish", "gps-more", "gps-follow", "gps-step", "gps-goal", "gps-state"]) expect(screen.getByTestId(id)).toBeTruthy();
    const time = within(screen.getByTestId("gps-main-duration")).getByText(/^1:06:4\d$/);
    expect(time.props.adjustsFontSizeToFit).toBe(true);
    expect(time.props.numberOfLines).toBe(1);
    expect(time.props.allowFontScaling).not.toBe(false);
    // Sentences are never truncated: no line limit on the banners.
    const follow = within(screen.getByTestId("gps-follow")).getByText(/^Hors parcours|^Reste|^Tu es au bout/);
    expect(follow.props.numberOfLines).toBeUndefined();
    expect(within(screen.getByTestId("gps-goal")).getByText(/^Retour pour \d\d:\d\d$/)).toBeTruthy();
  } finally {
    view?.unmount(); // before the real hook comes back: a mounted component must keep the same hooks
    dims.mockRestore();
  }
});

test("« Suivre ce parcours » opened during an outing attaches the route to it; settings changed during the outing apply at once", async () => {
  await saveRouteOffline("owner-a", "r1", GpsNav.makeRoute([Array.from({ length: 81 }, (_, i) => point(i * 50))], { name: "Tour du lac" })!);
  await seed("running", 360, async (d) => d.feed(cruise(d, 0, 3, 0, 360)));
  expect(stored().follow).toBeNull();
  show({ sport: "running", follow: "r1" });
  await waitFor(() => expect(stored().follow).toMatchObject({ id: "r1", name: "Tour du lac", state: { joined: true } }));
  expect(await within(await screen.findByTestId("gps-follow")).findByText(/^Reste 2,92\skm/)).toBeTruthy(); // placed at once, from the latest position
  await more("gps-more-settings");
  fireEvent.press(await screen.findByTestId("gps-auto-pause"));
  fireEvent.press(screen.getByTestId("gps-off-alert"));
  await waitFor(() => expect(stored().opts).toEqual({ autoPause: false, offRouteAlert: false }));
  expect(await loadGpsPrefs("owner-a")).toMatchObject({ autoPause: false, offRouteAlert: false });
  expect(stored().status).toBe("recording");
});
