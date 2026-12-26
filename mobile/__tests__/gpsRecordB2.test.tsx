/* B2 (B1 § 6.1, P1-4, P1-5), L2: « Démarrer » and what surrounds it before an outing, then one state in one place during it (the signal, the
   pause), a network that never matters to the recording, and controls of 72 dp. Native location is faked, as in gpsRecordScreen. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Recording } from "../src/lib/gpsRecorder";
import type { Fix } from "../src/lib/gpsTrack";
import * as network from "../src/lib/network";

const mockStore = new Map<string, Recording | null>();
const mockState = { updates: false, active: null as string | null };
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
    ensureLocationPermission: async () => "ok",
    getActiveOwner: async () => mockState.active,
    setActiveOwner: async (o: string | null, expected?: string) => {
      if (expected === undefined || mockState.active === expected) mockState.active = o;
    },
  };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a" }));
jest.mock("../src/data/drafts", () => ({ saveDraft: jest.fn(async () => true) }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ logs: [], active: [], confirmed: [] }), useRecordSession: () => ({ mutateAsync: jest.fn(), isPending: false }) }));
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: jest.fn(async () => undefined) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/reminders", () => ({ ensurePermission: async () => true }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { GpsRecordScreen } = require("../src/screens/session/GpsRecordScreen");
const { CONTROL_MIN } = require("../src/screens/live/Controls");
const { DirectButton } = require("../src/screens/live/DirectStart");
const { DEFAULT_DIRECT } = require("../src/lib/direct");
const { layout } = require("../src/theme/tokens");
const { recorder: mockRecorder } = require("../src/lib/gpsNative");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn(), setParams: jest.fn(), canGoBack: () => true };
const wrap = (node: React.ReactNode) => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider>{node}<DialogHost /></ToastProvider></SafeAreaProvider>);
const show = () => wrap(<GpsRecordScreen navigation={nav} route={{ params: { sport: "running", start: DEFAULT_DIRECT } }} />);
const running = () => waitFor(() => { expect(mockState.updates).toBe(true); expect(screen.getByTestId("live-toggle").props.accessibilityLabel).toBe("Pause"); });
const fix = (i: number): Fix => ({ lat: 48.85 + i * 0.000045, lon: 2.35, alt: 100, altAcc: 5, acc: 5, t: Date.now() + i * 1000 });
// Tap hands React Native's Pressable a pressed-state style callback: read it at rest.
const minHeight = (id: string) => {
  const raw = screen.getByTestId(id).props.style;
  return StyleSheet.flatten(typeof raw === "function" ? raw({ pressed: false }) : raw).minHeight as number;
};

beforeEach(async () => {
  resetDialogs();
  await AsyncStorage.clear();
  mockStore.clear();
  mockState.updates = false;
  mockState.active = null;
});

test("before the start: one large button, no explanation block (SEA-32), and every choice one touch away in the settings", async () => {
  const onStart = jest.fn(), onRoutes = jest.fn();
  wrap(<DirectButton sport="running" blocked={null} settings={DEFAULT_DIRECT} onSettings={() => {}} onStart={onStart} onOpenWaiting={() => {}} onRoutes={onRoutes} />);
  expect(minHeight("live-start")).toBeGreaterThanOrEqual(layout.button);
  expect(screen.queryByTestId("gps-why")).toBeNull();
  expect(screen.queryByText(/ta position/)).toBeNull();
  fireEvent.press(screen.getByTestId("direct-settings"));
  // The route, the goal, the steps, the voice and the intention: what the setup screen offered, none of it required.
  for (const id of ["direct-follow-pick", "direct-goal-time", "direct-plan", "direct-voice", "direct-intent-atteindre"]) expect(screen.getByTestId(id)).toBeTruthy();
  // « Parcours » is masculine, « Séance par étapes » is not.
  expect(within(screen.getByTestId("direct-follow-pick")).getByText("Aucun")).toBeTruthy();
  expect(within(screen.getByTestId("direct-plan")).getByText("Aucune")).toBeTruthy();
  fireEvent.press(screen.getByTestId("direct-follow-pick"));
  expect(onRoutes).toHaveBeenCalledTimes(1);
  fireEvent.press(screen.getByTestId("live-start"));
  expect(onStart).toHaveBeenCalledTimes(1);
  expect(mockState.updates).toBe(false); // the button starts nothing by itself: the effort screen does
});

test("during the outing: the controls are 72 dp, and the signal and the pause share one place, one state at a time", async () => {
  show();
  await running();
  await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: 31 }, (_, i) => fix(i)))));
  expect(CONTROL_MIN).toBe(72);
  for (const id of ["live-toggle", "live-finish"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
  expect(screen.getAllByTestId("gps-state")).toHaveLength(1);
  expect(screen.getByTestId("gps-state").props.accessibilityLabel).toMatch(/Signal GPS \(± 5 m\)/); // the precision, for a screen reader
  expect(screen.getByTestId("gps-state").props.children).toBe("GPS précis");
  // Paused: the same place says « En pause », the figures stay.
  fireEvent.press(screen.getByTestId("live-toggle"));
  await waitFor(() => expect(screen.getByTestId("gps-state").props.accessibilityLabel).toBe("En pause"));
  expect(screen.getAllByTestId("gps-state")).toHaveLength(1);
  expect(screen.getByTestId("gps-main-distance")).toBeTruthy();
  for (const id of ["live-toggle", "live-finish"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
});

test("offline during the outing: nothing changes on the screen and the recording goes on (it never needs the network)", async () => {
  const online = jest.spyOn(network, "useOnline").mockReturnValue(false);
  try {
    show();
    await running();
    await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: 31 }, (_, i) => fix(i)))));
    // The network is said where it matters: at the result, never as a warning during the effort.
    expect(screen.queryByTestId("offline-banner")).toBeNull();
    expect(within(screen.getByTestId("effort")).queryByText(/Hors ligne/)).toBeNull();
    expect(mockState.updates).toBe(true);
    expect(mockStore.get("titan.gps.v1:owner-a")!.track.segs.flat()).toHaveLength(31);
  } finally {
    online.mockRestore();
  }
});
