/* L1: what a link or another screen puts on the screen is laid above what the person was doing, and the way back leads there again. The
   real navigator, the real links, the real writing screens and the real banner; only the big screens and the advertising SDK are stand-ins. */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createNavigationContainerRef, getActionFromState as defaultAction, NavigationContainer, type NavigationState } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { useRef } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { declaredAdult } from "../test-fixtures/accords";

process.env.EXPO_PUBLIC_TITAN_ADS = "1";
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("react-native").Platform.OS = "android";
const mockRequested: string[] = [];
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }) }));
jest.mock("../src/data/ReminderSync", () => ({ ReminderSync: () => null }));
jest.mock("../src/lib/reminders", () => ({}));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: (key: string, enabled = true) => enabled && key === "ads.android" }));
jest.mock("../src/data/hooks", () => ({ ...jest.requireActual("../src/data/hooks"), useProfile: () => ({ data: { is_elite: false, prefs: { onboardedAt: "2026-01-01" }, preferences: { onboardedAt: "2026-01-01" } } }), useLogs: () => ({ active: [] }), prefsOf: () => ({ onboardedAt: "2026-01-01", favoriteSports: [] }), usePrefs: () => ({ onboardedAt: "x", favoriteSports: [] }) }));
jest.mock("../src/data/drafts", () => ({ useDrafts: () => ({ ready: true, timer: { elapsed: 0, started: null } }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true, isOnline: () => true }));
jest.mock("../src/lib/gpsNative", () => ({ recorder: { load: async () => null, subscribe: () => () => undefined } }));
jest.mock("../src/ads/sdk", () => { const s = { phase: "ready", canRequestAds: true, privacyOptions: false, teen: false }; return {
  adsManager: { subscribe: () => () => undefined, get: () => s, start: () => Promise.resolve() },
  bannerParts: () => ({ size: "X", BannerAd: (p: Record<string, unknown>) => { const { Text } = jest.requireActual("react-native"); const R = jest.requireActual("react"); R.useEffect(() => { mockRequested.push(String(p.unitId)); }, []); return <Text testID="fake-banner">pub</Text>; } }),
}; });
/* eslint-disable @typescript-eslint/no-require-imports */
function mockStandIn(name: string, ad?: string) {
  return function StandIn() {
    const { Text: Label } = require("react-native");
    const { AdBanner } = require("../src/components/AdBanner");
    return <><Label testID={`screen-${name}`}>{name}</Label>{ad ? <AdBanner placement={ad} /> : null}</>;
  };
}
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home", "hq") }));
jest.mock("../src/screens/progress/JournalScreen", () => ({ JournalScreen: mockStandIn("sessions", "journal") }));
jest.mock("../src/screens/progress/ProgressScreen", () => ({ ProgressScreen: mockStandIn("stats", "stats") }));
jest.mock("../src/screens/progress/RecordsScreen", () => ({ RecordsScreen: mockStandIn("records") }));
jest.mock("../src/screens/planning/PlanningScreen", () => ({ PlanningScreen: mockStandIn("plan") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/session/RecordScreen", () => ({ RecordScreen: mockStandIn("record") }));
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: mockStandIn("adventure") }));
jest.mock("../src/screens/profile/ProfileScreen", () => ({ ProfileScreen: mockStandIn("profile") }));
jest.mock("../src/screens/settings/SettingsScreen", () => ({ SettingsScreen: mockStandIn("settings") }));
jest.mock("../src/screens/inbox/InboxScreen", () => ({ InboxScreen: mockStandIn("inbox") }));
const { RootNavigator } = require("../src/navigation/RootNavigator");
const { linking } = require("../src/navigation/linking");
const { getLocale, setLocaleForTests, useLocale } = require("../src/i18n");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };


const nav = createNavigationContainerRef();
/** The container of the application (App.tsx): a language change builds the navigation again where it was. */
function AppLike({ start }: { start?: unknown }) {
  const locale = useLocale();
  const state = useRef<NavigationState | undefined>(start as NavigationState | undefined);
  return <NavigationContainer key={locale} ref={nav} initialState={state.current} onStateChange={(s) => { state.current = s; }}><RootNavigator /></NavigationContainer>;
}
const show = async (start?: unknown) => {
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}><SafeAreaProvider initialMetrics={metrics}><AppLike start={start} /></SafeAreaProvider></QueryClientProvider>);
  await act(async () => {});
};
const stack = () => nav.getRootState()!.routes.map((r) => r.name);
const go = (...to: unknown[]) => act(async () => { (nav.navigate as (...a: unknown[]) => void)(...to); });
const back = () => act(async () => { nav.goBack(); });
/** What the container does with a link received while the application is open. */
const link = (path: string) => act(async () => {
  const state = linking.getStateFromPath(path, linking.config);
  nav.dispatch((linking.getActionFromState ?? defaultAction)(state, linking.config));
});
beforeEach(() => { mockRequested.length = 0; declaredAdult("a"); });
afterEach(() => setLocaleForTests("fr"));

test.each(["social?ami=TN-AB12", "defi?t=abc", "progres", "seance"])("a link (%s) opened while writing keeps the text: back returns to it", async (path) => {
  await show();
  await go("Feedback");
  await act(async () => { fireEvent.changeText(screen.getByTestId("feedback-text"), "Un long message en cours"); });
  await link(path);
  expect(["Community", "Progress", "Record"]).toContain(nav.getCurrentRoute()?.name);
  await back();
  expect(nav.getCurrentRoute()?.name).toBe("Feedback");
  expect(screen.getByDisplayValue("Un long message en cours")).toBeTruthy();
});

test("a link to a tab, from a tab, changes the tab: nothing is piled up", async () => {
  await show();
  await link("social?ami=TN-AB12");
  expect(stack()).toEqual(["Tabs"]);
  expect(nav.getCurrentRoute()?.name).toBe("Community");
});

test("inside the application there is one set of tabs: going to one from a deep screen comes back to it", async () => {
  await show();
  await go("Settings");
  await go("Tabs", { screen: "Community" });
  expect(stack()).toEqual(["Tabs"]);
});

test("NAV-12: Aide opened over a text, and back returns to where the person was; no visit is left to open", async () => {
  await show();
  await go("Feedback");
  await act(async () => { fireEvent.changeText(screen.getByTestId("feedback-text"), "Un long message en cours"); });
  await go("Help");
  expect(nav.getCurrentRoute()?.name).toBe("Help");
  expect(screen.getByTestId("help-search")).toBeTruthy();
  expect(screen.queryByTestId("guide-next")).toBeNull();
  // A tab opened over what the person was doing stays above it (the way the guide opened the real screens).
  mockRequested.length = 0;
  await act(async () => { (nav.navigate as (...a: unknown[]) => void)("Tabs", { screen: "Record" }, { pop: false }); });
  expect(nav.getCurrentRoute()?.name).toBe("Record");
  expect(mockRequested).toEqual([]);
  await back();
  await back();
  expect(nav.getCurrentRoute()?.name).toBe("Feedback");
  expect(screen.getByDisplayValue("Un long message en cours")).toBeTruthy();
});

test("opened by a reminder on Planning, the Accueil underneath asks for its advertisement only once it is seen", async () => {
  await show(linking.getStateFromPath("plan", linking.config));
  expect(nav.getCurrentRoute()?.name).toBe("Plan");
  expect(mockRequested).toEqual([]);
  await back();
  expect(nav.getCurrentRoute()?.name).toBe("QG");
  expect(mockRequested).toHaveLength(1);
});

test("choosing a language closes its sheet, then the application changes language where it was", async () => {
  await show();
  for (const name of ["Profile", "Settings", "Language"]) await go(name);
  await act(async () => { fireEvent.press(screen.getByTestId("language-en")); await new Promise((r) => setTimeout(r, 500)); });
  expect(getLocale()).toBe("en");
  expect(stack()).toEqual(["Tabs", "Profile", "Settings"]);
});
