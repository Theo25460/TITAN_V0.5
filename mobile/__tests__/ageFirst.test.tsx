/* The order of the arrival, kept by the owner on 31 December 2026: the age, then « Par quoi commences-tu ? », and no ad form before either.
   The real navigator, the real question and the real first screen. The website: tests/e2e/accords.e2e.mjs, « l'ordre d'arrivée ». */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockStart = jest.fn(), mockHeld: { user: Record<string, unknown> } = { user: {} };
let mockOnboarded: string | undefined;
jest.mock("../src/ads/sdk", () => ({ adsManager: { subscribe: () => () => undefined, get: () => ({ phase: "idle" }), start: async () => { mockStart(); } }, sessionInterstitial: { prepare: jest.fn() } }));
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: {
  getSession: async () => ({ data: { session: { user: mockHeld.user } } }),
  updateUser: async ({ data }: { data: object }) => { mockHeld.user = { ...mockHeld.user, user_metadata: { ...(mockHeld.user.user_metadata as object), ...data } }; return { data: { user: mockHeld.user }, error: null }; },
} } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn", signOut: jest.fn() }) }));
jest.mock("../src/data/ReminderSync", () => ({ ReminderSync: () => null }));
jest.mock("../src/lib/reminders", () => ({}));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "owner-a", items: [] }) }));
jest.mock("../src/data/live", () => ({ useLiveFlag: () => true, useSavedLive: () => null }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/data/hooks", () => {
  const actual = jest.requireActual("../src/data/hooks"), profile = () => ({ game_state: { user: { onboardedAt: mockOnboarded } } });
  return { ...actual, useProfile: () => ({ data: profile() }), usePrefs: () => actual.prefsOf(profile()), useLogs: () => ({ logs: [], active: [], confirmed: [] }) };
});
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: () => { const { Text } = jest.requireActual("react-native"); return <Text testID="home" />; } }));
/* eslint-disable @typescript-eslint/no-require-imports */
const { RootNavigator } = require("../src/navigation/RootNavigator");
const { AgeNotice } = require("../src/components/AgeNotice");
const { ToastProvider } = require("../src/components/Toast");
const { holdAccount } = require("../src/data/accords");
/* eslint-enable @typescript-eslint/no-require-imports */

const open = async (created_at: string) => {
  mockHeld.user = { id: "owner-a", created_at, user_metadata: {} };
  holdAccount(mockHeld.user);
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } }}>
        <ToastProvider><NavigationContainer><RootNavigator /><AgeNotice /></NavigationContainer></ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>,
  );
  await act(async () => {});
};
beforeEach(async () => { mockStart.mockClear(); mockOnboarded = undefined; await AsyncStorage.clear(); });

test("a new account: the age alone, then « Par quoi commences-tu ? », and Google is asked nothing meanwhile", async () => {
  await open("2026-12-28T00:00:00Z");
  expect(screen.getByTestId("age-screen")).toBeTruthy();
  expect(screen.queryByText("Par quoi commences-tu ?")).toBeNull();
  expect(screen.queryByTestId("age-later")).toBeNull(); // no way to put it off
  fireEvent.press(screen.getByTestId("age-15+"));
  await act(async () => { fireEvent.press(screen.getByTestId("age-save")); });
  expect(await screen.findByText("Par quoi commences-tu ?")).toBeTruthy();
  expect(screen.queryByTestId("age-screen")).toBeNull();
  expect(mockStart).not.toHaveBeenCalled();
});

test("an account from before 26 December 2026: its screens at once, the question once, with « Plus tard »", async () => {
  mockOnboarded = "2026-11-02T00:00:00Z";
  await open("2026-11-02T00:00:00Z");
  expect(screen.queryByTestId("age-screen")).toBeNull();
  expect(await screen.findByTestId("home", { includeHiddenElements: true })).toBeTruthy();
  fireEvent.press(await screen.findByTestId("age-later"));
  await act(async () => {});
  expect(screen.queryByTestId("age-later")).toBeNull();
  screen.unmount();
  await open("2026-11-02T00:00:00Z");
  await act(async () => {});
  expect(screen.queryByTestId("age-later")).toBeNull();
});
