/* B2 (B1 § 6.1, P1-4, P1-5): the GPS screen before the start (reason folded, « Démarrer » 64 dp) and during the outing (one state
   slot of fixed height for the signal, the pause and the network; controls 72 dp). Native location is faked, as in gpsRecordScreen. */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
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
jest.mock("../src/lib/exportFile", () => ({ shareTextFile: jest.fn(async () => undefined) }));
jest.mock("../src/lib/haptics", () => ({ haptic: jest.fn() }));
jest.mock("../src/lib/reminders", () => ({ ensurePermission: async () => true }));
jest.mock("../src/lib/weekPlan", () => ({ useWeekPlan: () => ({ occurrences: [] }) }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { SafeAreaProvider } = require("react-native-safe-area-context");
const { ToastProvider } = require("../src/components/Toast");
const { DialogHost, resetDialogs } = require("../src/components/Dialog");
const { GpsRecordScreen, GPS_CONTROL_MIN, GPS_START_MIN } = require("../src/screens/session/GpsRecordScreen");
const { recorder: mockRecorder } = require("../src/lib/gpsNative");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = { replace: jest.fn(), goBack: jest.fn(), navigate: jest.fn() };
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><ToastProvider><GpsRecordScreen navigation={nav} route={{ params: { sport: "running" } }} /><DialogHost /></ToastProvider></SafeAreaProvider>);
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

test("before the start, the reason for the position is folded and opens in one tap; « Démarrer » is 64 dp high", async () => {
  show();
  const why = await screen.findByTestId("gps-why");
  expect(why.props.accessibilityState).toEqual(expect.objectContaining({ expanded: false }));
  expect(screen.queryByTestId("gps-why-text")).toBeNull();
  expect(screen.queryByText(/reste sur ce téléphone pendant l’enregistrement/)).toBeNull();
  fireEvent.press(why);
  expect(screen.getByTestId("gps-why").props.accessibilityState).toEqual(expect.objectContaining({ expanded: true }));
  expect(screen.getByText(/reste sur ce téléphone pendant l’enregistrement/)).toBeTruthy();
  expect(screen.getByText(/continue écran verrouillé/)).toBeTruthy();
  // Folded again in one tap.
  fireEvent.press(screen.getByTestId("gps-why"));
  expect(screen.queryByTestId("gps-why-text")).toBeNull();
  expect(GPS_START_MIN).toBe(64);
  expect(minHeight("gps-start")).toBeGreaterThanOrEqual(64);
  // Every other access before the start is still there.
  for (const id of ["gps-setup-route", "gps-setup-goal", "gps-setup-plan", "gps-setup-settings"]) expect(screen.getByTestId(id)).toBeTruthy();
  expect(screen.getByText("Saisir la séance à la main")).toBeTruthy();
});

test("during the outing: the controls are 72 dp, and the signal, the pause and the network share one state slot", async () => {
  show();
  fireEvent.press(await screen.findByTestId("gps-start"));
  await screen.findByText(/Enregistrement en cours/);
  await act(async () => void (await mockRecorder.append("owner-a", Array.from({ length: 31 }, (_, i) => fix(i)))));
  expect(GPS_CONTROL_MIN).toBe(72);
  for (const id of ["gps-toggle", "gps-finish", "gps-more"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
  // Online, counter view: the slot holds the signal with its precision, and nothing about the network.
  const slot = screen.getByTestId("gps-status-slot");
  expect(within(slot).getByTestId("gps-signal").props.accessibilityLabel).toMatch(/Signal GPS \(± 5 m\)/);
  expect(within(slot).queryByTestId("offline-banner")).toBeNull();
  // The slot keeps one line: its chips never wrap.
  expect(StyleSheet.flatten(slot.props.style)).toEqual(expect.objectContaining({ flexWrap: "nowrap", minHeight: 32 }));
  // Paused: the same slot says « En pause », the figures stay below it.
  fireEvent.press(screen.getByTestId("gps-toggle"));
  await screen.findByText(/^En pause · /);
  expect(within(screen.getByTestId("gps-status-slot")).getByTestId("gps-state").props.accessibilityLabel).toBe("En pause");
  for (const id of ["gps-toggle", "gps-finish", "gps-more"]) expect(minHeight(id)).toBeGreaterThanOrEqual(72);
});

test("offline during the outing: the offline notice sits in the state slot, one line, the whole sentence for a screen reader", async () => {
  const online = jest.spyOn(network, "useOnline").mockReturnValue(false);
  try {
    show();
    fireEvent.press(await screen.findByTestId("gps-start"));
    await screen.findByText(/Enregistrement en cours/);
    const offline = within(screen.getByTestId("gps-status-slot")).getByTestId("offline-banner");
    expect(offline.props.accessibilityLabel).toBe("Hors ligne : tes séances sont gardées sur ce téléphone et partiront au retour du réseau.");
    expect(within(offline).getByText("Hors ligne").props.numberOfLines).toBe(1);
    // Exactly one offline notice on the screen: nothing is inserted above the figures.
    expect(screen.getAllByTestId("offline-banner")).toHaveLength(1);
    // The recording itself is untouched by the network.
    expect(mockState.updates).toBe(true);
  } finally {
    online.mockRestore();
  }
});
