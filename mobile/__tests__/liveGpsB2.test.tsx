/* B2 (P1-5, R-6) — LIVE — Séance en direct on Android: for a GPS sport, the time in motion, stopped and paused and the precision of the
   position, read from the GPS recorder (the LIVE engine is not touched); for a sport without GPS, no breakdown is invented. The
   controls of a session in progress are 72 dp. The recorder is the real one over a fake store; location is faked. */
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { StyleSheet } from "react-native";
import type { Recording } from "../src/lib/gpsRecorder";
import type { Fix } from "../src/lib/gpsTrack";

jest.setTimeout(60000);
const mockStore = new Map<string, unknown>();
const mockGps = new Map<string, Recording | null>();
const mockState = { updates: false, active: null as string | null };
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
    ensureLocationPermission: async () => "ok",
    getActiveOwner: async () => mockState.active,
    setActiveOwner: async (o: string | null) => void (mockState.active = o),
  };
});
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ status: "signedIn", owner: "owner-a" }) }));
jest.mock("../src/data/drafts", () => ({ saveDraft: jest.fn(async () => true) }));
jest.mock("../src/data/hooks", () => ({ useLogs: () => ({ active: [], confirmed: [] }) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/liveCompanion", () => ({ deliver: () => [], clearLiveNotification: jest.fn() }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { LiveSessionScreen, LIVE_CONTROL_MIN } = require("../src/screens/live/LiveSessionScreen");
const { recorder: mockRecorder } = require("../src/lib/gpsNative");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn() };
const show = (sport: string) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } })}>
    <SafeAreaProvider initialMetrics={metrics}><ToastProvider><LiveSessionScreen navigation={nav} route={{ params: { sport } }} /></ToastProvider></SafeAreaProvider>
  </QueryClientProvider>,
);
const fix = (i: number): Fix => ({ lat: 48.85 + i * 0.000045, lon: 2.35, alt: 100, altAcc: 5, acc: 5, t: Date.now() + i * 1000 });
const minHeight = (id: string) => {
  const raw = screen.getByTestId(id).props.style;
  return StyleSheet.flatten(typeof raw === "function" ? raw({ pressed: false }) : raw).minHeight as number;
};

beforeEach(() => {
  mockStore.clear();
  mockGps.clear();
  mockRecorder.forget("owner-a"); // D1: the recorder keeps the copy it last wrote; a cleared store is a new process here
  mockState.updates = false;
  mockState.active = null;
});

test("a GPS sport: moving, stopped and paused time and the precision of the position, from the recorder", async () => {
  show("running");
  fireEvent.press(await screen.findByTestId("live-start"));
  await waitFor(() => expect(mockState.updates).toBe(true));
  await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: 31 }, (_, i) => fix(i)))));
  const block = await screen.findByTestId("live-gps-time");
  expect(within(block).getByText("Suivi GPS")).toBeTruthy();
  expect(screen.getByTestId("live-gps-moving").props.accessibilityLabel).toMatch(/^En mouvement : \d+:\d\d$/);
  expect(screen.getByTestId("live-gps-stopped").props.accessibilityLabel).toMatch(/^À l’arrêt : \d+:\d\d$/);
  expect(screen.getByTestId("live-gps-paused").props.accessibilityLabel).toMatch(/^En pause : 0:00$/);
  expect(within(block).getByTestId("gps-signal").props.accessibilityLabel).toMatch(/Signal GPS \(± 5 m\)/);
  expect(LIVE_CONTROL_MIN).toBe(72);
  for (const id of ["live-pause", "live-finish"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);

  // In pause: the breakdown stays, the precision of a position no longer received is not shown.
  fireEvent.press(screen.getByTestId("live-pause"));
  await waitFor(() => expect(mockState.updates).toBe(false));
  await waitFor(() => expect(within(screen.getByTestId("live-gps-time")).queryByTestId("gps-signal")).toBeNull());
  expect(screen.getByTestId("live-gps-paused")).toBeTruthy();
  for (const id of ["live-pause", "live-finish"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
});

test("a sport without GPS: no time breakdown is invented (the LIVE engine only knows its active time)", async () => {
  show("muscu_gym");
  fireEvent.press(await screen.findByTestId("live-start"));
  await screen.findByTestId("live-pause");
  expect(screen.queryByTestId("live-gps-time")).toBeNull();
  expect(screen.queryByText("Suivi GPS")).toBeNull();
  expect(mockState.updates).toBe(false);
  for (const id of ["live-pause", "live-finish"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
});
