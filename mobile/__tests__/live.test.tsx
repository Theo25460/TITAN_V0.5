/* « En direct » (L2): the same engine as the website, a bounded journal in the session payload, and one effort screen for every sport.
   The clock starts at « Démarrer »; « Terminer » keeps everything in one screen, written in the outbox before anything is released. */
import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { readFileSync } from "node:fs";
import { join } from "node:path";

configure({ asyncUtilTimeout: 5000 }); // the storage, the recorder and the engine are the real ones
jest.setTimeout(30000);
const mockStore = new Map<string, unknown>();
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockDraft = jest.fn(async (..._a: any[]) => true);
const mockRecord = jest.fn();
jest.mock("@react-native-async-storage/async-storage", () => ({
  getItem: async (k: string) => (mockStore.has(k) ? JSON.stringify(mockStore.get(k)) : null),
  setItem: async (k: string, v: string) => void mockStore.set(k, JSON.parse(v)),
  removeItem: async (k: string) => void mockStore.delete(k),
  multiRemove: async (ks: string[]) => ks.forEach((k) => mockStore.delete(k)),
  getAllKeys: async () => [...mockStore.keys()],
}));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) }, rpc: () => ({ setHeader: () => Promise.resolve({ data: null, error: { message: "OFFLINE" } }) }) } }));
jest.mock("../src/lib/gpsNative", () => ({
  recorder: { subscribe: () => () => {}, reconcile: async () => null, summary: () => ({}) },
  ensureLocationPermission: async () => "denied", getActiveOwner: async () => null, setActiveOwner: async () => {},
}));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/drafts", () => ({ saveDraft: (...a: unknown[]) => mockDraft(...a) }));
let mockLogs: unknown[] = [];
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: mockLogs, active: mockLogs, confirmed: mockLogs }), useRecordSession: () => ({ mutateAsync: (d: unknown) => mockRecord(d), isPending: false }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { LiveEngine, LiveVoies } = require("../src/core/live");
const { sanitizeLiveJournal } = require("../src/core/liveJournal");
const { buildSession, freshDraft, sanitizeDetails } = require("../src/core/session");
const { LiveSessionScreen, LiveSessionGate } = require("../src/screens/live/LiveSessionScreen");
const { refreshLiveFlag, saveLive } = require("../src/data/live");
const { HOLD_MS } = require("../src/screens/live/Controls");
const { DirectButton } = require("../src/screens/live/DirectStart");
const { DEFAULT_DIRECT } = require("../src/lib/direct");
const { ouvrirStructure } = require("../src/data/modeles");
const { Format } = require("../src/core");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
const wrap = (node: React.ReactNode) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
    <SafeAreaProvider initialMetrics={metrics}><ToastProvider>{node}<DialogHost /></ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
/** `start`: « Démarrer » was just touched, with these settings. */
const show = (sport: string, start?: object) => wrap(<LiveSessionScreen navigation={nav} route={{ params: { sport, start: start && { ...DEFAULT_DIRECT, ...start } } }} />);
const LIVE = "titan.live.v1:owner-a";
const kept = () => (mockStore.get(LIVE) as { state: import("../src/core/live").LiveState } | undefined)?.state;
/** When the last session prepared was seen for the last time: read here, never computed again, because the minute may change meanwhile. */
let lastSeen = 0;
/** A session of this sport started `minutes` ago, as this phone keeps it; seen for the last time `away` minutes ago. */
const seedLive = async (sport: string, minutes: number, away = 0, over: object = {}) => {
  const now = Date.now(); // read once: one millisecond more between two readings, and twenty minutes become 19:59
  lastSeen = now - away * 60000;
  let s = LiveEngine.create({ sportId: sport, seed: `seed-${sport}`, intent: "atteindre", owner: "owner-a", ...over });
  s = LiveEngine.step(s, { type: "start" }, now - minutes * 60000).state;
  if (away < minutes) s = LiveEngine.step(s, { type: "tick" }, lastSeen).state;
  await saveLive("owner-a", s);
  return s;
};
/** Held for 600 ms, as a finger does: the platform sends onLongPress. */
const stopHeld = async () => {
  const stop = await screen.findByTestId("live-finish");
  await act(async () => { fireEvent(stop, "longPress"); });
  await screen.findByTestId("live-end");
};

beforeEach(async () => {
  resetDialogs();
  await saveLive("owner-a", null);
  mockStore.clear();
  mockLogs = [];
  mockDraft.mockClear();
  mockRecord.mockReset();
  // The real rules of a session, then its place in the outbox: the server is not here.
  mockRecord.mockImplementation(async (d: import("../src/core/session").SessionDraft) => {
    const b = buildSession(d);
    if (b.errors.length) throw new Error(b.errors[0].message);
    return { ...b, details: { ...b.details, client_event_id: "event-1" } };
  });
  Object.values(nav).forEach((f) => "mockClear" in f && (f as jest.Mock).mockClear());
});

test("B2 (C-01): the public titan://seance-live link starts nothing while screens.live is unread, and leaves for Séance when closed", async () => {
  wrap(<LiveSessionGate navigation={nav} route={{ params: { sport: "running", start: DEFAULT_DIRECT } }} />);
  expect(screen.getByTestId("live-gate")).toBeTruthy();
  expect(nav.replace).not.toHaveBeenCalled();
  await act(async () => { await refreshLiveFlag("owner-a"); }); // offline here: read as closed for this account
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("Tabs", { screen: "Record" }));
  expect(screen.queryByTestId("live-toggle")).toBeNull();
  expect(kept()).toBeUndefined();
});

test.each([["1"], [["1", "2"]]])("F37: only « Démarrer » starts a session; a value written in a link (%j) opens the preparation", async (start) => {
  wrap(<LiveSessionScreen navigation={nav} route={{ params: { sport: "running", start } }} />);
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "running", mode: "live" }));
  expect(screen.queryByTestId("live-toggle")).toBeNull();
  expect(kept()).toBeUndefined();
});

test("the Android copies of the live modules are the website's, byte for byte", () => {
  for (const f of ["live-voies.js", "live-engine.js", "live-world.js", "live-prepare.js"])
    expect(readFileSync(join(__dirname, "../src/core/web", f), "utf8")).toBe(readFileSync(join(__dirname, "../../js/core", f), "utf8"));
  expect(LiveVoies.resolve("badminton").voie).toBe("joute");
});

test("the journal is bounded and only travels with the sport it belongs to", () => {
  let s = LiveEngine.create({ sportId: "muscu_gym", seed: "s", intent: "atteindre" });
  s = LiveEngine.step(s, { type: "start" }, 1000).state;
  s = LiveEngine.step(s, { type: "end" }, 1000 + 30 * 60000).state;
  const j = { ...LiveEngine.journal(s), missions: Array.from({ length: 9 }, (_, i) => ({ id: `forge.m${"x".repeat(i + 2)}`, at: 1 })), evil: "x".repeat(9999) };
  const clean = sanitizeLiveJournal(j);
  expect(clean.missions).toHaveLength(3);
  expect(JSON.stringify(clean)).not.toContain("evil");
  const draft = { ...freshDraft("muscu_gym"), durM: "30", live: clean };
  const built = buildSession(draft);
  expect(built.details.live.voie).toBe("forge");
  expect(sanitizeDetails(built.details, "running").live).toBeUndefined();
  expect(sanitizeDetails(built.details, "muscu_gym").live.sport).toBe("muscu_gym");
});

test("« Démarrer »: the clock runs at once, « Atteindre » without a goal by default, and no word of the game on the screen", async () => {
  show("muscu_gym", {});
  expect(await screen.findByTestId("live-time")).toBeTruthy();
  expect(screen.getByTestId("live-toggle").props.accessibilityLabel).toBe("Pause"); // running: nothing else to touch
  await waitFor(() => expect(kept()).toMatchObject({ sport: "muscu_gym", status: "active", intent: "atteindre", goal: null, missions: { active: [] } }));
  expect(nav.setParams).toHaveBeenCalledWith({ start: undefined }); // coming back to this screen never starts a second session
  expect(nav.replace).not.toHaveBeenCalled();
  // Three buttons, and the words of the sport only (SEA-16).
  for (const id of ["live-finish", "live-toggle", "live-set"]) expect(screen.getByTestId(id)).toBeTruthy();
  expect(screen.queryByText(/Forge|frappe|Élan|Écho|chapitre|mission|terre|Vue aventure|TITAN LIVE/i)).toBeNull();
});

test("opened with nothing running, the screen gives way to the form of the sport, on « En direct »", async () => {
  show("yoga");
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "yoga", mode: "live" }));
  expect(kept()).toBeUndefined();
});

test("strength: a set in two touches, then « Terminer » keeps the session with its journal, and only then empties the phone", async () => {
  show("muscu_gym", { intent: "depasser" });
  fireEvent.press(await screen.findByTestId("live-set"));
  fireEvent.changeText(screen.getByTestId("live-exercise"), "Squat");
  fireEvent.changeText(screen.getByTestId("live-load"), "62,5");
  fireEvent.press(screen.getByTestId("live-log-set"));
  expect(screen.getByText("Indique au moins une répétition.")).toBeTruthy(); // a set without repetitions is not a set
  fireEvent.changeText(screen.getByTestId("live-reps"), "8");
  fireEvent.press(screen.getByTestId("live-log-set"));
  expect(screen.getByTestId("live-last-set").props.children).toMatch(/^Squat, 62,5\skg\s×\s8$/);
  // The next one copies it: one touch to open, one to add.
  // On an iPhone a sheet that has just closed opens again when the system says that it is gone.
  fireEvent.press(screen.getByTestId("live-set"));
  fireEvent.press(await screen.findByTestId("live-log-set"));
  await stopHeld();
  expect(kept()!.status).toBe("paused"); // stopped, still on the phone
  fireEvent.press(await screen.findByTestId("end-keep")); // it lasted a few seconds
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.objectContaining({ eventId: "event-1" })));
  const draft = mockRecord.mock.calls[0][0];
  expect(draft.live).toMatchObject({ voie: "forge", intent: "depasser", sport: "muscu_gym" });
  expect(draft.exercises).toEqual([expect.objectContaining({ name: "Squat", kind: "weighted", sets: [expect.objectContaining({ weight: "62,5", reps: "8", rir: "2" }), expect.objectContaining({ weight: "62,5", reps: "8" })] })]);
  expect(kept()).toBeUndefined();
  expect(mockDraft).not.toHaveBeenCalled(); // no detour by the form, no draft left behind
});

test("a risky sport offers no voice, and asks for nothing during the effort", async () => {
  const button = wrap(<DirectButton sport="skateboarding" blocked={null} settings={DEFAULT_DIRECT} onSettings={() => {}} onStart={() => {}} onOpenWaiting={() => {}} />);
  fireEvent.press(screen.getByTestId("direct-settings"));
  expect(screen.queryByTestId("direct-voice")).toBeNull();
  button.unmount();
  show("skateboarding", { voice: true });
  expect(await screen.findByText("Tu noteras le reste après la séance.")).toBeTruthy();
  await waitFor(() => expect(kept()?.status).toBe("active"));
  expect(kept()!.immersion).not.toBe("audio"); // the sport decides, whatever was asked
  expect(screen.queryByTestId("live-lap")).toBeNull();
  for (const id of ["live-finish", "live-toggle"]) expect(screen.getByTestId(id).props.accessibilityState?.disabled ?? false).toBe(false);
});

test("a running session survives a restart of the app, and the time it was closed is only counted if the athlete says so", async () => {
  await seedLive("yoga", 40, 20);
  show("yoga");
  expect(await screen.findByText(/^L’application s’est fermée 20 min/)).toBeTruthy();
  expect(screen.getByTestId("live-time").props.accessibilityLabel).toMatch(/^Durée : 40:0\d$/);
  fireEvent.press(screen.getByTestId("live-gap-cut"));
  await waitFor(() => expect(screen.queryByTestId("live-gap")).toBeNull());
  expect(screen.getByTestId("live-time").props.accessibilityLabel).toMatch(/^Durée : 20:0\d$/);
  await waitFor(() => expect(kept()!.sport).toBe("yoga"));
});

test("N2: after a cut, the session can also end at its last known measure; nothing new while the flag is closed", async () => {
  await seedLive("yoga", 40, 20);
  const closed = show("yoga");
  await screen.findByTestId("live-gap");
  expect(screen.queryByTestId("live-gap-end")).toBeNull();
  closed.unmount();
  ouvrirStructure(true);
  try {
    mockStore.clear();
    await seedLive("yoga", 40, 20);
    show("yoga");
    const end = await screen.findByTestId("live-gap-end");
    expect(end.props.accessibilityLabel).toBe(`Terminer à ${Format.time(new Date(lastSeen))}`);
    await act(async () => { fireEvent.press(end); });
    // The end screen opens on the twenty minutes that were measured, not on the forty.
    await waitFor(() => expect(screen.queryByTestId("live-gap")).toBeNull());
    await waitFor(() => expect(LiveEngine.view(kept()!, Date.now()).activeS).toBeLessThan(21 * 60));
    expect(LiveEngine.view(kept()!, Date.now()).activeS).toBeGreaterThanOrEqual(20 * 60);
    expect(kept()!.status).not.toBe("active");
  } finally { ouvrirStructure(false); }
});

test("stopping: held for 600 ms it stops at once; a short touch asks first and the clock goes on until the answer", async () => {
  await seedLive("yoga", 25);
  show("yoga");
  const stop = await screen.findByTestId("live-finish");
  expect(HOLD_MS).toBe(600);
  expect(stop.props.accessibilityLabel).toBe("Arrêter");
  expect(stop.props.accessibilityHint).toMatch(/Maintiens/);
  fireEvent.press(stop);
  expect(await screen.findByText("Arrêter la séance ?")).toBeTruthy();
  expect(kept()!.status).toBe("active");
  fireEvent.press(screen.getByText("Continuer"));
  await waitFor(() => expect(screen.queryByText("Arrêter la séance ?")).toBeNull());
  expect(screen.queryByTestId("live-end")).toBeNull();
  // Again, and this time yes: the same end as the long touch.
  await waitFor(() => {
    if (!screen.queryByText("Arrêter la séance ?")) fireEvent.press(screen.getByTestId("live-finish"));
    expect(screen.getByText("Le chrono continue tant que tu n’as pas répondu.")).toBeTruthy();
  });
  fireEvent.press(screen.getAllByText("Arrêter").at(-1)!);
  expect(await screen.findByTestId("live-end")).toBeTruthy();
  expect(screen.getByTestId("end-time").props.accessibilityLabel).toMatch(/^Durée de la séance, 25 min/);
  // « Reprendre » goes back to the effort, with the same clock.
  await act(async () => { fireEvent.press(screen.getByTestId("end-resume")); });
  expect(await screen.findByTestId("live-toggle")).toBeTruthy();
  expect(kept()!.status).toBe("active");
});

test("under a minute the session is kept only if the athlete says so", async () => {
  show("yoga", {});
  await stopHeld();
  expect(screen.getByText("Garder cette séance ?")).toBeTruthy();
  expect(screen.queryByTestId("end-save")).toBeNull();
  await act(async () => { fireEvent.press(screen.getByTestId("end-drop")); });
  await waitFor(() => expect(nav.goBack).toHaveBeenCalled());
  expect(kept()).toBeUndefined();
  expect(mockRecord).not.toHaveBeenCalled();
});

test("« Abandonner » names the session before throwing it away, and « Garder la séance » keeps it (AUD-07)", async () => {
  await seedLive("yoga", 25);
  show("yoga");
  await stopHeld();
  fireEvent.press(screen.getByTestId("end-abandon"));
  expect(await screen.findByText("Abandonner cette séance de yoga ?")).toBeTruthy();
  expect(screen.getByText(/^25:0\d et tout ce que TITAN a noté/)).toBeTruthy();
  fireEvent.press(screen.getByText("Garder la séance"));
  await waitFor(() => expect(screen.queryByText("Abandonner cette séance de yoga ?")).toBeNull());
  expect(kept()!.sport).toBe("yoga");
  await waitFor(() => {
    if (!screen.queryByText("Abandonner cette séance de yoga ?")) fireEvent.press(screen.getByTestId("end-abandon"));
    expect(screen.getByText("Oui, abandonner")).toBeTruthy();
  });
  await act(async () => { fireEvent.press(screen.getByText("Oui, abandonner")); });
  await waitFor(() => expect(nav.goBack).toHaveBeenCalled());
  expect(kept()).toBeUndefined();
});

test("« Terminer » asks for what the phone could not measure: the last time is offered, never filled; what is written there survives a closed app", async () => {
  mockLogs = [{ id: "l1", sport: "running", val: 7.5, unit: "km", xp: 90, date: new Date(Date.now() - 3 * 86400000).toISOString(), details: { duration: 40 } }];
  await seedLive("running", 30);
  const first = show("running");
  await stopHeld();
  // In grey, and within one touch: kept with another duration it would give a false record, so nothing is filled in the athlete's place.
  expect(screen.getByTestId("end-distance").props.value).toBe("");
  expect(screen.getByTestId("end-distance").props.placeholder).toBe("7,5");
  await act(async () => { fireEvent.press(screen.getByTestId("end-distance-same")); });
  expect(screen.getByTestId("end-distance").props.value).toBe("7,5");
  expect(screen.queryByTestId("end-distance-same")).toBeNull();
  fireEvent.changeText(screen.getByTestId("end-distance"), "6,2");
  await waitFor(() => expect(JSON.stringify([...mockStore])).toContain("6,2"));
  first.unmount();
  await act(async () => {});
  show("running");
  expect(await screen.findByTestId("live-end")).toBeTruthy(); // straight back to the end, not to a clock running again
  await waitFor(() => expect(screen.getByTestId("end-distance").props.value).toBe("6,2"));
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
  expect(mockRecord.mock.calls[0][0]).toMatchObject({ sport: "running", distance: "6,2", durM: "30" });
});

test("the distance of the last time is never kept by itself: the session is recorded by its duration alone", async () => {
  mockLogs = [{ id: "l1", sport: "running", val: 7.5, unit: "km", xp: 90, date: new Date(Date.now() - 3 * 86400000).toISOString(), details: { duration: 40 } }];
  await seedLive("running", 30);
  show("running");
  await stopHeld();
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
  expect(mockRecord.mock.calls[0][0]).toMatchObject({ sport: "running", distance: "", durM: "30" });
});

test("an interrupted write leaves the finished session on the phone, ready for another try", async () => {
  await seedLive("yoga", 10);
  mockRecord.mockRejectedValueOnce(new Error("storage unavailable"));
  show("yoga");
  await stopHeld();
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  expect(await screen.findByText("Séance pas encore enregistrée")).toBeTruthy();
  expect(nav.replace).not.toHaveBeenCalled();
  expect(kept()!.sport).toBe("yoga");
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.objectContaining({ eventId: "event-1" })));
  expect(kept()).toBeUndefined();
});

test("closed between the save and the cleaning, the session is not saved twice: its result opens", async () => {
  const s = await seedLive("yoga", 10);
  await require("../src/lib/directEnd").keepEnd("owner-a", { of: s.seed, saved: "event-9" });
  show("yoga");
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", { eventId: "event-9" }));
  expect(mockRecord).not.toHaveBeenCalled();
  expect(kept()).toBeUndefined();
});

test("a live session of another sport stays in its place: « En direct » never mixes the two", async () => {
  await seedLive("yoga", 10);
  show("muscu_gym");
  expect(await screen.findByText("Yoga")).toBeTruthy();
  expect(kept()!.sport).toBe("yoga");
});
