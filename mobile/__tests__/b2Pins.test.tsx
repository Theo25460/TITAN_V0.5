/* B2 R-8 (decision D-2): up to three functions pinned on this phone, per account, from « Toutes les fonctions »; shown there first and,
   with the navigation of B1, on the QG. FF-14: the website-only functions are listed apart and open in the browser. */
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { ReactElement } from "react";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { flagsKey } from "../src/data/flags";
import { cleanPins, MAX_PINS, PINS_FULL, pinsKey, resetPinsMemory, togglePin } from "../src/data/pins";
import { ToastProvider } from "../src/components/Toast";
import { REFERENCE_NOW } from "../test-fixtures/data";

jest.setTimeout(60000);
let mockOwner = "owner-a";
const mockNav = { navigate: jest.fn(), goBack: jest.fn(), replace: jest.fn(), reset: jest.fn(), setOptions: jest.fn(), dispatch: jest.fn() };
const mockQ = (data: unknown) => ({ data, isLoading: false, isRefetching: false, error: null, refetch: jest.fn() });
const mockMutation = () => ({ mutate: jest.fn(), mutateAsync: jest.fn(async () => ({})), isPending: false });
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => mockNav, usePreventRemove: jest.fn() }));
jest.mock("../src/data/auth", () => ({
  useOwner: () => mockOwner,
  useAuth: () => ({ owner: mockOwner, email: "a@titan.test", status: "signedIn", notice: null, clearNotice: jest.fn(), signIn: jest.fn(), signOut: jest.fn() }),
}));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks");
  const { Progress } = jest.requireActual("../src/core");
  const { adventure, atelier, goals, logs, profile, social } = jest.requireActual("../test-fixtures/data");
  return {
    ...actual,
    useProfile: () => mockQ(profile),
    usePrefs: () => actual.prefsOf(profile),
    useLogs: () => ({ ...mockQ(logs), logs, active: Progress.activeLogs(logs), archived: [], pending: [], confirmed: logs }),
    useGoals: () => mockQ(goals),
    useAdventure: () => mockQ(adventure),
    useAtelier: () => mockQ(atelier),
    useSocial: () => mockQ(social),
    useSavePrefs: mockMutation,
    useSaveGoal: mockMutation,
    useRecordSession: mockMutation,
    useAdventureAction: mockMutation,
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { FonctionsScreen } = require("../src/screens/settings/FonctionsScreen");
const { HomeScreen } = require("../src/screens/home/HomeScreen");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
function show(ui: ReactElement, flags: Record<string, boolean> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  client.setQueryData(flagsKey(mockOwner), { flags });
  return render(<QueryClientProvider client={client}><SafeAreaProvider initialMetrics={metrics}><ToastProvider>{ui}</ToastProvider></SafeAreaProvider></QueryClientProvider>);
}

beforeAll(() => {
  jest.useFakeTimers({ now: REFERENCE_NOW, doNotFake: ["nextTick", "setImmediate", "clearImmediate", "setTimeout", "clearTimeout", "setInterval", "clearInterval", "queueMicrotask", "requestAnimationFrame", "cancelAnimationFrame", "requestIdleCallback", "cancelIdleCallback", "performance", "hrtime"] });
});
afterAll(() => { jest.useRealTimers(); });
beforeEach(async () => {
  jest.clearAllMocks();
  mockOwner = "owner-a";
  resetPinsMemory();
  await AsyncStorage.clear();
});

test("the rules of the website's TitanPins: three at most, in the order pinned, only what the directory lists", () => {
  expect(MAX_PINS).toBe(3);
  const known = new Set(["a", "b", "c", "d"]);
  expect(cleanPins(["a", "x", "a", 3, "b", "c", "d"], known)).toEqual(["a", "b", "c"]);
  expect(cleanPins("a", known)).toEqual([]);
  expect(togglePin(["a"], "b")).toEqual({ pins: ["a", "b"], result: "added" });
  expect(togglePin(["a", "b"], "a")).toEqual({ pins: ["b"], result: "removed" });
  expect(togglePin(["a", "b", "c"], "d")).toEqual({ pins: ["a", "b", "c"], result: "full" });
  // One key per account, distinct from every other cache.
  expect(pinsKey("owner-a")).not.toBe(pinsKey("owner-b"));
  expect(pinsKey("owner-a")).toContain("pins");
});

test("Fonctions: pin three, the fourth is refused with the reason, unpin one, and it stays on this phone for this account", async () => {
  const view = show(<FonctionsScreen />);
  expect(await screen.findByTestId("pins-empty")).toHaveTextContent(/jusqu’à trois fonctions/);
  fireEvent.press(screen.getByTestId("pin-atelier"));
  fireEvent.press(screen.getByTestId("pin-records"));
  fireEvent.press(screen.getByTestId("pin-objectifs"));
  expect(screen.getByTestId("raccourci-atelier")).toBeTruthy();
  expect(screen.getByTestId("raccourci-records")).toBeTruthy();
  expect(screen.getByTestId("raccourci-objectifs")).toBeTruthy();
  expect(screen.getByTestId("pin-carriere").props.accessibilityLabel).toMatch(/^Trois raccourcis au plus/);
  fireEvent.press(screen.getByTestId("pin-carriere"));
  expect(screen.getByTestId("pins-notice")).toHaveTextContent(PINS_FULL);
  expect(screen.queryByTestId("raccourci-carriere")).toBeNull();
  // A pinned shortcut opens its screen, and its own button unpins it.
  fireEvent.press(screen.getByTestId("raccourci-records"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Records", undefined);
  expect(screen.getByTestId("raccourci-pin-records").props.accessibilityLabel).toBe("Retirer « Records » des raccourcis");
  fireEvent.press(screen.getByTestId("raccourci-pin-records"));
  expect(screen.queryByTestId("raccourci-records")).toBeNull();
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(pinsKey("owner-a"))) ?? "null")).toEqual(["atelier", "objectifs"]));
  view.unmount();

  // Read back from the phone after a restart; another account on the same phone has its own (empty) list.
  resetPinsMemory();
  const again = show(<FonctionsScreen />);
  expect(await screen.findByTestId("raccourci-atelier")).toBeTruthy();
  expect(screen.getByTestId("raccourci-objectifs")).toBeTruthy();
  again.unmount();
  mockOwner = "owner-b";
  show(<FonctionsScreen />);
  expect(await screen.findByTestId("pins-empty")).toBeTruthy();
});

test("a pinned function whose flag closed is neither shown nor counted", async () => {
  await AsyncStorage.setItem(pinsKey("owner-a"), JSON.stringify(["camp", "records"]));
  show(<FonctionsScreen />);
  expect(await screen.findByTestId("raccourci-records")).toBeTruthy();
  expect(screen.queryByTestId("raccourci-camp")).toBeNull();
});

test("C2-12: the rules of the stored list — hidden pins kept, the three shown decided on what is shown", () => {
  const { storedPins, togglePinStored } = require("../src/data/pins"); // eslint-disable-line @typescript-eslint/no-require-imports
  // Strings, no repeat, in the order pinned; an id the app's directory does not hold at all is dropped; one behind a closed flag is kept.
  expect(storedPins(["camp", 3, "records", "camp", "nimporte-quoi", "atelier"])).toEqual(["camp", "records", "atelier"]);
  expect(storedPins("camp")).toEqual([]);
  const known = new Set(["records", "atelier", "objectifs", "carriere"]); // « camp » hidden (screens.live closed)
  expect(togglePinStored(["camp", "records"], known, "atelier")).toEqual({ pins: ["camp", "records", "atelier"], result: "added" });
  expect(togglePinStored(["camp", "records", "atelier"], known, "records")).toEqual({ pins: ["camp", "atelier"], result: "removed" });
  // Three shown is the limit; the hidden one does not count, and a refused press changes nothing.
  expect(togglePinStored(["camp", "records", "atelier"], known, "objectifs")).toEqual({ pins: ["camp", "records", "atelier", "objectifs"], result: "added" });
  expect(togglePinStored(["camp", "records", "atelier", "objectifs"], known, "carriere")).toEqual({ pins: ["camp", "records", "atelier", "objectifs"], result: "full" });
  expect(cleanPins(["camp", "records", "atelier", "objectifs"], new Set([...known, "camp"]))).toEqual(["camp", "records", "atelier"]);
});

test("C2-12: a pin whose flag is closed for a while is not erased by the next change; it comes back when the flag reopens", async () => {
  await AsyncStorage.setItem(pinsKey("owner-a"), JSON.stringify(["camp", "records"]));
  const view = show(<FonctionsScreen />); // screens.live closed: « Camp de base » is not listed
  expect(await screen.findByTestId("raccourci-records")).toBeTruthy();
  expect(screen.queryByTestId("raccourci-camp")).toBeNull();
  fireEvent.press(screen.getByTestId("pin-atelier"));
  expect(screen.getByTestId("raccourci-atelier")).toBeTruthy();
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(pinsKey("owner-a"))) ?? "null")).toEqual(["camp", "records", "atelier"]));
  // Only the shown ones count: a third one can still be pinned.
  fireEvent.press(screen.getByTestId("pin-objectifs"));
  expect(screen.getByTestId("raccourci-objectifs")).toBeTruthy();
  await waitFor(async () => expect(JSON.parse((await AsyncStorage.getItem(pinsKey("owner-a"))) ?? "null")).toEqual(["camp", "records", "atelier", "objectifs"]));
  view.unmount();
  // The flag reopens (after a restart): the Camp is back, first in the order pinned, and still three shortcuts at most.
  resetPinsMemory();
  const again = show(<FonctionsScreen />, { "screens.live": true });
  expect(await screen.findByTestId("raccourci-camp")).toBeTruthy();
  expect(screen.getByTestId("raccourci-records")).toBeTruthy();
  expect(screen.getByTestId("raccourci-atelier")).toBeTruthy();
  expect(screen.queryByTestId("raccourci-objectifs")).toBeNull();
  again.unmount();
  // Another account on the same phone has its own list.
  mockOwner = "owner-b";
  show(<FonctionsScreen />, { "screens.live": true });
  expect(await screen.findByTestId("pins-empty")).toBeTruthy();
});

test("FF-14: what the website alone has is listed apart, and opens in the browser", async () => {
  const open = jest.spyOn(Linking, "openURL").mockResolvedValue(undefined);
  show(<FonctionsScreen />);
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "recours");
  expect(screen.queryByTestId("fonction-recours")).toBeNull();
  fireEvent.press(screen.getByTestId("site-recours"));
  expect(open).toHaveBeenLastCalledWith("https://titan-app.fr/recours");
  open.mockRestore();
});

test("QG with the navigation of B1: the pinned shortcuts sit before « Toutes les fonctions » and open their screen", async () => {
  await AsyncStorage.setItem(pinsKey("owner-a"), JSON.stringify(["records", "atelier"]));
  show(<HomeScreen />, { "screens.nav_b1": true });
  fireEvent.press(await screen.findByTestId("qg-pin-records"));
  expect(mockNav.navigate).toHaveBeenLastCalledWith("Records", undefined);
  expect(screen.getByTestId("qg-pin-atelier")).toBeTruthy();
  expect(screen.getByTestId("qg-fonctions")).toBeTruthy();
});

test("QG with today's navigation (flag closed): no shortcut is added", async () => {
  await AsyncStorage.setItem(pinsKey("owner-a"), JSON.stringify(["records"]));
  show(<HomeScreen />);
  await waitFor(() => expect(screen.getByTestId("qg-community")).toBeTruthy());
  await new Promise((r) => setTimeout(r, 50));
  expect(screen.queryByTestId("qg-pin-records")).toBeNull();
  expect(screen.queryByTestId("qg-fonctions")).toBeNull();
});
