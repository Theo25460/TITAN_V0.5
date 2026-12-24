import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer, getStateFromPath } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

process.env.EXPO_PUBLIC_TITAN_ADS = "1";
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
jest.mock("../src/ads/sdk", () => { const s = { phase: "ready", canRequestAds: true, privacyOptions: false }; return {
  adsManager: { subscribe: () => () => undefined, get: () => s, start: () => Promise.resolve() },
  bannerParts: () => ({ size: "X", BannerAd: (p: Record<string, unknown>) => { const { Text } = jest.requireActual("react-native"); const R = jest.requireActual("react"); R.useEffect(() => { mockRequested.push(String(p.unitId)); }, []); return <Text testID="fake-banner">pub</Text>; } }),
}; });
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
jest.mock("../src/screens/progress/PlanScreen", () => ({ PlanScreen: mockStandIn("plan") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/session/RecordScreen", () => ({ RecordScreen: mockStandIn("record") }));
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: mockStandIn("adventure") }));
jest.mock("../src/screens/profile/ProfileScreen", () => ({ ProfileScreen: mockStandIn("profile") }));
jest.mock("../src/screens/settings/SettingsScreen", () => ({ SettingsScreen: mockStandIn("settings") }));
jest.mock("../src/screens/inbox/InboxScreen", () => ({ InboxScreen: mockStandIn("inbox") }));
const { RootNavigator } = require("../src/navigation/RootNavigator");
const { linking } = require("../src/navigation/linking");
const { adsSuppression } = require("../src/ads/suppression");
const { TOUR_STEPS } = require("../src/lib/tour");
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = createNavigationContainerRef();
const show = (initialState?: any) => render(
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { enabled: false } } })}>
    <SafeAreaProvider initialMetrics={metrics}><NavigationContainer ref={nav} initialState={initialState}><RootNavigator /></NavigationContainer></SafeAreaProvider>
  </QueryClientProvider>,
);
const stack = () => nav.getRootState()!.routes.map((r) => r.name);
beforeEach(() => { mockRequested.length = 0; });

test("A guide", async () => {
  show();
  await act(async () => {});
  await act(async () => { nav.navigate("Guide" as never); });
  console.log("etapes", TOUR_STEPS.map((s: any) => `${s.id}:${s.action?.target}`).join(" "));
  for (let i = 0; i < 12 && !["record"].includes(TOUR_STEPS[i].action?.target); i++) { await act(async () => { fireEvent.press(screen.getByTestId("guide-next")); }); }
  mockRequested.length = 0;
  console.log("avant", stack(), "suppression", adsSuppression.get("a"));
  await act(async () => { fireEvent.press(screen.getByTestId("guide-open")); });
  await act(async () => {});
  console.log("ecran", nav.getCurrentRoute()?.name); await act(async () => { nav.goBack(); }); console.log("retour ->", nav.getCurrentRoute()?.name);
  console.log("apres", stack(), "suppression", adsSuppression.get("a"), "pubs demandees", mockRequested.length, "visible", screen.queryAllByTestId("fake-banner").length);
});

test("B cold link titan://plan", async () => {
  const state = linking.getStateFromPath("plan", linking.config);
  show(state);
  await act(async () => {}); await act(async () => {});
  console.log("lien froid", stack(), nav.getCurrentRoute()?.name, "pubs demandees", mockRequested.length);
});

test("B live cold", async () => {
  const state = linking.getStateFromPath("seance-live/running", linking.config);
  console.log(JSON.stringify(state));
});
