/* The GPS door of « En direct » (L2): permission asked on « Démarrer », TITAN's reason first, a refusal explained without losing the manual
   path, pause, resume, stop, then one save: totals in the outbox, never coordinates. Native location is faked. */
import { act, configure, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { Recording } from "../src/lib/gpsRecorder";
import type { Fix } from "../src/lib/gpsTrack";
import AsyncStorage from "@react-native-async-storage/async-storage";

configure({ asyncUtilTimeout: 5000 }); // the storage, the recorder and the engine are the real ones
jest.setTimeout(30000);
const mockStore = new Map<string, Recording | null>();
const mockState = { permission: "ok" as "ok" | "denied" | "blocked" | "unavailable", updates: false, active: null as string | null };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockDraft = jest.fn(async (..._a: any[]) => true);
const mockRecord = jest.fn();
let mockExplain: (() => Promise<boolean>) | undefined;
const mockGuard = jest.fn(async (_owner: string | null) => {});
let mockAuth: { status: string; owner: string | null };
jest.mock("../src/lib/gpsNative", () => {
  const { createRecorder } = jest.requireActual("../src/lib/gpsRecorder");
  const recorder = createRecorder({
    read: async (k: string) => (mockStore.get(k) ? JSON.parse(JSON.stringify(mockStore.get(k))) : null),
    write: async (k: string, v: Recording | null) => void mockStore.set(k, v ? JSON.parse(JSON.stringify(v)) : null),
    startUpdates: async () => void (mockState.updates = true),
    stopUpdates: async () => void (mockState.updates = false),
    updatesRunning: async () => mockState.updates,
    now: () => Date.now(),
  });
  return {
    recorder,
    ensureLocationPermission: async (explain?: () => Promise<boolean>) => { mockExplain = explain; return mockState.permission; },
    getActiveOwner: async () => mockState.active,
    setActiveOwner: async (o: string | null, expected?: string) => {
      if (expected === undefined || mockState.active === expected) mockState.active = o;
    },
    guardAccount: (owner: string | null) => mockGuard(owner),
  };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => mockAuth }));
jest.mock("../src/data/drafts", () => ({ saveDraft: (...a: unknown[]) => mockDraft(...a) }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: [], active: [], confirmed: [] }), useRecordSession: () => ({ mutateAsync: (d: unknown) => mockRecord(d), isPending: false }) }));
jest.mock("../src/data/api", () => ({ routeSave: jest.fn(async () => ({})), routeLink: jest.fn(async () => ({})) }));
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: jest.fn(async () => undefined) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
// Notification permission asked at the first start (V1.3.1): granted unless a test says otherwise.
const mockNotice = jest.fn(async (_explain?: () => Promise<boolean>) => true);
jest.mock("../src/lib/reminders", () => ({ ensurePermission: (explain?: () => Promise<boolean>) => mockNotice(explain) }));
// V1.7.7: the screen reads the week plan to offer today's planned duration as a goal; nothing is planned in these tests.
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { GpsRecordScreen } = require("../src/screens/session/GpsRecordScreen");
const { DEFAULT_DIRECT } = require("../src/lib/direct");
const { saveLive } = require("../src/data/live");
const { keepEnd } = require("../src/lib/directEnd");
const { GpsAccountGuard } = require("../src/components/GpsAccountGuard");
const { PERMISSION_COPY } = require("../src/lib/permissionCopy");
const exportFile = require("../src/lib/exportFile");
const { recorder: mockRecorder } = require("../src/lib/gpsNative");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
/** `start`: « Démarrer » was just touched; without it, the outing kept on this phone is opened. */
const show = (start = true) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><GpsRecordScreen navigation={nav} route={{ params: { sport: "running", ...(start ? { start: DEFAULT_DIRECT } : {}) } }} /><DialogHost /></ToastProvider></SafeAreaProvider>);
const running = () => waitFor(() => { expect(mockState.updates).toBe(true); expect(screen.getByTestId("live-toggle").props.accessibilityLabel).toBe("Pause"); });
const paused = () => waitFor(() => { expect(mockState.updates).toBe(false); expect(screen.getByTestId("gps-state").props.accessibilityLabel).toBe("En pause"); });
const stop = async () => {
  await act(async () => { fireEvent(screen.getByTestId("live-finish"), "longPress"); });
  await screen.findByTestId("live-end");
};
/** `n` positions, one a second, received as they happen: the clock of the phone moves with them, from one hour ago. */
const HOUR = 3600000;
let ahead = -HOUR;
const walk = async (n: number, step = 0.000045) => {
  const from = Date.now();
  ahead += n * 1000;
  await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: n }, (_, i) => ({ lat: 48.85 + i * step, lon: 2.35, alt: 100, altAcc: 5, acc: 5, t: from + i * 1000 })))));
};
const REC = "titan.gps.v1:owner-a";
const analysis = mockRecorder.analysis.bind(mockRecorder) as (...a: unknown[]) => import("../src/core").GpsAnalysis;
const fix = (i: number): Fix => ({ lat: 48.85 + i * 0.000045, lon: 2.35, alt: 100, altAcc: 5, acc: 5, t: Date.now() + i * 1000 });

beforeEach(async () => {
  resetDialogs();
  await AsyncStorage.clear();
  mockStore.clear();
  mockAuth = { status: "signedIn", owner: "owner-a" };
  mockGuard.mockClear();
  mockState.permission = "ok";
  mockState.updates = false;
  mockState.active = null;
  mockExplain = undefined;
  ahead = -HOUR;
  await saveLive("owner-a", null);
  mockRecord.mockReset();
  mockRecord.mockResolvedValue({ details: { client_event_id: "event-1" } });
  [mockDraft, nav.replace, nav.goBack, nav.navigate].forEach((f) => f.mockClear());
});
beforeAll(() => { const real = Date.now.bind(Date); jest.spyOn(Date, "now").mockImplementation(() => real() + ahead); });
afterAll(() => { jest.restoreAllMocks(); });

test("the reason for the position is given in the request itself, once, and never on the screen afterwards (SEA-32)", async () => {
  show();
  await running();
  expect(screen.queryByTestId("gps-why")).toBeNull();
  expect(screen.queryByText(/Pourquoi TITAN/)).toBeNull();
  // The phone only shows it when the position was never given: TITAN's own sentence, then the system's question.
  let answer: Promise<boolean>;
  await act(async () => { answer = mockExplain!(); });
  expect(await screen.findByText(PERMISSION_COPY.location.title)).toBeTruthy();
  expect(screen.getByText(PERMISSION_COPY.location.message)).toBeTruthy();
  fireEvent.press(screen.getByText(PERMISSION_COPY.location.confirmLabel));
  await expect(answer!).resolves.toBe(true);
});

test.each([
  ["denied", /Autorisation nécessaire/],
  ["blocked", /Autorisation refusée/],
  ["unavailable", /Localisation désactivée/],
] as const)("a refused permission (%s) starts nothing, says what to do, and keeps the manual path", async (p, text) => {
  mockState.permission = p;
  show();
  expect(await screen.findByText(text)).toBeTruthy();
  expect(mockState.updates).toBe(false);
  expect(mockStore.size).toBe(0);
  expect(!!screen.queryByText("Ouvrir les réglages")).toBe(p === "blocked");
  fireEvent.press(screen.getByTestId("gps-manual"));
  expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "running", mode: "done" });
});

test("allowed at last, « Réessayer » starts the outing", async () => {
  mockState.permission = "denied";
  show();
  await screen.findByTestId("gps-denied");
  mockState.permission = "ok";
  fireEvent.press(screen.getByTestId("gps-start-again"));
  await running();
  expect(screen.queryByTestId("gps-denied")).toBeNull();
});

test("start, pause, resume, stop, then one touch saves the totals and the recording is released", async () => {
  show();
  await running();
  expect(mockState.active).toBe("owner-a");
  await walk(90);
  fireEvent.press(screen.getByTestId("live-toggle"));
  await paused();
  fireEvent.press(screen.getByTestId("live-toggle"));
  await running();
  await stop();
  expect(mockStore.get(REC)!.status).toBe("paused"); // stopped, nothing released yet
  fireEvent.press(screen.getByTestId("end-detail"));
  fireEvent.press(await screen.findByTestId("end-export"));
  await waitFor(() => expect(exportFile.shareTextFile).toHaveBeenCalled());
  expect(exportFile.shareTextFile.mock.calls[0][1]).toContain("<trkpt");
  await waitFor(() => expect(screen.getByTestId("end-save").props.accessibilityState?.disabled ?? false).toBe(false));
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.objectContaining({ eventId: "event-1" })));
  const draft = mockRecord.mock.calls[0][0];
  expect(draft.distance).toMatch(/^0,4\d*$/);
  expect(draft.gpx.points).toBe(90);
  expect(draft.gpsRouteId).toMatch(/^gps-/);
  expect(JSON.stringify(draft)).not.toContain("48.85");
  expect(mockStore.get(REC) ?? null).toBeNull();
  expect(mockState.active).toBeNull();
});

test("a failed write releases nothing: the outing stays on the phone and the same button tries again", async () => {
  mockRecord.mockRejectedValueOnce(new Error("disk full"));
  show();
  await running();
  await walk(90);
  await stop();
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  expect(await screen.findByText("Séance pas encore enregistrée")).toBeTruthy();
  expect(nav.replace).not.toHaveBeenCalled();
  expect(mockStore.get(REC)!.track.segs.flat()).toHaveLength(90);
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", expect.anything()));
  expect(mockStore.get(REC) ?? null).toBeNull();
});

test("Lot A (review): another recording already waiting in the form is never overwritten, by the save or by the full form", async () => {
  await mockRecorder.start("owner-a", "running");
  await walk(90);
  // Totals no rule accepts (a drive home with the GPS on): this screen cannot correct them, the full form can.
  const impossible = jest.spyOn(mockRecorder, "analysis").mockImplementation((...a: unknown[]) => ({ ...analysis(...a), distanceKm: 40 }));
  show(false);
  await running();
  await stop();
  await act(async () => { fireEvent.press(screen.getByTestId("end-save")); });
  expect(await screen.findByTestId("end-error")).toBeTruthy();
  expect(mockRecord).not.toHaveBeenCalled();
  mockDraft.mockResolvedValueOnce(false); // another recording is pinned in the form
  await act(async () => { fireEvent.press(screen.getByTestId("end-form")); });
  expect(await screen.findByText(/^Une autre sortie attend dans la saisie/)).toBeTruthy();
  expect(nav.replace).not.toHaveBeenCalled();
  expect(mockStore.get(REC)!.track.segs.flat()).toHaveLength(90);
  // Once the form is free, everything the phone measured is in it, and only then the recording is released.
  await act(async () => { fireEvent.press(screen.getByTestId("end-form")); });
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionForm", { sport: "running", mode: "done" }));
  expect(mockDraft.mock.calls.at(-1)![1]).toMatchObject({ sport: "running", gpsRouteId: expect.stringMatching(/^gps-/) });
  expect(mockStore.get(REC) ?? null).toBeNull();
  impossible.mockRestore();
});

test("abandoning asks first: « Garder » keeps the trace, only an explicit confirmation deletes it (AUD-07)", async () => {
  show();
  await running();
  await walk(90);
  await stop();
  const question = "Abandonner cette séance de course à pied ?";
  fireEvent.press(screen.getByTestId("end-abandon"));
  expect(await screen.findByText(question)).toBeTruthy();
  fireEvent.press(screen.getByText("Garder la séance"));
  await waitFor(() => expect(screen.queryByText(question)).toBeNull());
  expect(mockStore.get(REC)).toBeTruthy();
  expect(nav.goBack).not.toHaveBeenCalled();
  // The button stays locked until the question it opened is answered (V12-41), and « Garder » answers one timer turn after the
  // dialog left: a second press sent in that gap is swallowed as a double tap. Press like a person does, until the question shows.
  await waitFor(() => {
    if (!screen.queryByText(question)) fireEvent.press(screen.getByTestId("end-abandon"));
    expect(screen.getByText("Oui, abandonner")).toBeTruthy();
  });
  fireEvent.press(screen.getByText("Oui, abandonner"));
  await waitFor(() => expect(nav.goBack).toHaveBeenCalled());
  expect(mockStore.get(REC) ?? null).toBeNull();
});

test("a recording left running by a lost service is shown as interrupted, not extended", async () => {
  await mockRecorder.start("owner-a", "running");
  await walk(5);
  ahead += 600000; // ten minutes later
  mockState.updates = false;
  show(false);
  expect(await screen.findByText(/^GPS interrompu/)).toBeTruthy();
  await paused();
  expect(screen.getByTestId("gps-main-duration").props.accessibilityLabel).toMatch(/^Durée : 0:0\d$/);
});

test("resuming after sign-out reconnects background fixes to the recording owner", async () => {
  await mockRecorder.start("owner-a", "running");
  await mockRecorder.pause("owner-a");
  show(false);
  fireEvent.press(await screen.findByTestId("live-toggle"));
  await running();
  expect(mockState.active).toBe("owner-a");
});

test("a revoked location permission keeps an existing trace paused and says where to allow it", async () => {
  await mockRecorder.start("owner-a", "running");
  await mockRecorder.append("owner-a", [fix(1), fix(2)]);
  await mockRecorder.pause("owner-a");
  mockState.permission = "blocked";
  show(false);
  fireEvent.press(await screen.findByTestId("live-toggle"));
  expect(await screen.findByText(/Autorisation refusée/)).toBeTruthy();
  expect(screen.getByText("Ouvrir les réglages")).toBeTruthy();
  await paused();
  expect((await mockRecorder.load("owner-a")).track.segs[0]).toHaveLength(2);
});

test("an outing already kept on this phone is never started over by a second « Démarrer »", async () => {
  await mockRecorder.start("owner-a", "running");
  await walk(30);
  const before = mockStore.get(REC)!.startedAt;
  show();
  await running();
  expect(mockStore.get(REC)!.startedAt).toBe(before);
  expect(mockStore.get(REC)!.track.segs.flat()).toHaveLength(30);
});

test("saved, then closed before the cleaning: the trace is released and the session is not saved twice", async () => {
  await mockRecorder.start("owner-a", "running");
  await walk(90);
  await keepEnd("owner-a", { of: `gps-${mockStore.get(REC)!.startedAt}`, saved: "event-7" });
  show(false);
  await waitFor(() => expect(nav.replace).toHaveBeenCalledWith("SessionResult", { eventId: "event-7" }));
  expect(mockRecord).not.toHaveBeenCalled();
  expect(mockStore.get(REC) ?? null).toBeNull();
});

test("launch waits for the initial auth identity before deciding whether to pause GPS", () => {
  mockAuth = { status: "loading", owner: null };
  const view = render(<GpsAccountGuard />);
  expect(mockGuard).not.toHaveBeenCalled();
  mockAuth = { status: "signedIn", owner: "owner-a" };
  view.rerender(<GpsAccountGuard />);
  expect(mockGuard).toHaveBeenLastCalledWith("owner-a");
  mockAuth = { status: "loading", owner: null };
  view.rerender(<GpsAccountGuard />);
  expect(mockGuard).toHaveBeenLastCalledWith(null);
});

test("C2 iOS: no notification permission is asked at the start (no foreground-service notification on iOS)", async () => {
  mockNotice.mockClear();
  show();
  await running();
  expect(mockNotice).not.toHaveBeenCalled();
  expect(screen.queryByTestId("gps-no-notification")).toBeNull();
});

test("the recording notification is asked for at the first start only, and a refusal never blocks the recording (Android)", async () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const RN = require("react-native");
  const os = RN.Platform.OS;
  RN.Platform.OS = "android";
  try {
  mockNotice.mockClear();
  // Nothing is asked when an outing is only opened: « Démarrer » alone asks.
  await mockRecorder.start("owner-a", "running");
  const opened = show(false);
  await running();
  expect(mockNotice).not.toHaveBeenCalled();
  opened.unmount();
  await mockRecorder.discard("owner-a");
  mockNotice.mockResolvedValueOnce(false);
  show();
  await running();
  expect(mockNotice).toHaveBeenCalledTimes(1);
  expect(typeof mockNotice.mock.calls[0]![0]).toBe("function"); // TITAN's own explanation comes before Android's prompt
  expect(screen.getByTestId("gps-no-notification")).toBeTruthy();
  // Pause and resume do not ask again.
  fireEvent.press(screen.getByTestId("live-toggle"));
  await paused();
  fireEvent.press(screen.getByTestId("live-toggle"));
  await running();
  expect(mockNotice).toHaveBeenCalledTimes(1);
  } finally {
    RN.Platform.OS = os;
  }
});
