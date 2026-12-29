/* F38: « Nora a bougé depuis ta dernière visite » is said once. The visit is written when the digest is read, the digest stays the same as
   long as the person is in Communauté (a page opened from it included), and the next visit starts from there. */
import { act, render, screen, waitFor } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Text } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { ToastProvider } from "../src/components/Toast";
import { loadLastVisit, saveLastVisit } from "../src/lib/visit";
import { CommunityScreen } from "../src/screens/community/CommunityScreen";

jest.setTimeout(20000);
const slow = { timeout: 5000 };
const mockRpc = jest.fn();
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { user: { id: "owner-a" }, access_token: "t" } } }) }, rpc: (...a: unknown[]) => mockRpc(...a) } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a", status: "signedIn" }) }));

const NORA = Date.now() - 3 * 86_400_000;
const rien = { requestsIn: 0, cheersReceived: 0, friendMoments: { count: 0, latest: [] }, friendsActive: [], cordees: [], duo: null, challengesEnded: [], memories: [], suggestion: null };
/** The server's rule: a week when it is told nothing, and at least one hour. */
const digest = (since: string | null) => { const from = Math.min(Date.now() - 3_600_000, since ? Date.parse(since) : Date.now() - 7 * 86_400_000); return { ...rien, since: new Date(from).toISOString(), friendsActive: NORA > from ? ["Nora"] : [], requestsIn: 1 }; };
const social = { version: 1, friends: [{ id: "n", name: "Nora", avatar: "scout" }], requests: [], sent: [], guild: null, challenges: [], expedition: null, moments: [] };
beforeEach(async () => {
  await AsyncStorage.clear();
  mockRpc.mockReset().mockImplementation((name: string, args: { p_since?: string | null }) => {
    const data = name === "titan_feature_flags_v1" ? { flags: { "screens.digest": true } } : name === "titan_social_digest_v1" ? digest(args.p_since ?? null) : /social/.test(name) ? social : null, result = Promise.resolve({ data, error: null });
    return { setHeader: () => result, then: result.then.bind(result) };
  });
});
const Tab = createBottomTabNavigator(), Stack = createNativeStackNavigator();
const Blank = () => <Text>ailleurs</Text>;
const Tabs = () => <Tab.Navigator><Tab.Screen name="Community" component={CommunityScreen as never} /><Tab.Screen name="QG" component={Blank} /></Tab.Navigator>;
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const open = () => {
  const nav = createNavigationContainerRef<Record<string, object | undefined>>();
  render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><SafeAreaProvider initialMetrics={metrics}><ToastProvider><NavigationContainer ref={nav}><Stack.Navigator><Stack.Screen name="Tabs" component={Tabs} /><Stack.Screen name="Page" component={Blank} /></Stack.Navigator></NavigationContainer></ToastProvider></SafeAreaProvider></QueryClientProvider>);
  return nav;
};
const asked = () => mockRpc.mock.calls.filter(([n]) => n === "titan_social_digest_v1").map(([, a]) => a.p_since);
const row = /Nora a bougé depuis ta dernière visite|2 nouvelles de tes amis/;

test("said once: it stays during the visit, a page opened from it included, and is gone at the next one", async () => {
  await saveLastVisit("owner-a", Date.now() - 5 * 86_400_000);
  const nav = open();
  expect(await screen.findByText(row, undefined, slow)).toBeTruthy();
  await waitFor(async () => expect(await loadLastVisit("owner-a")).toBeGreaterThan(Date.now() - 60_000), slow);
  await act(async () => { nav.navigate("Page"); }); await act(async () => { nav.goBack(); });
  expect(screen.getByText(row)).toBeTruthy();
  expect(asked()).toHaveLength(1);
  await act(async () => { nav.navigate("Tabs", { screen: "QG" }); }); await act(async () => { nav.navigate("Tabs", { screen: "Community" }); });
  // What still waits for an answer is said again; what was already told is not.
  expect(await screen.findByText("1 demande d’ami à regarder quand tu veux.", undefined, slow)).toBeTruthy();
  expect(screen.queryByText(row)).toBeNull();
  expect(asked()).toHaveLength(2);
});

test("a phone that has never seen a visit does not speak of one", async () => {
  open();
  expect(await screen.findByText("1 demande d’ami à regarder quand tu veux.", undefined, slow)).toBeTruthy();
  expect(screen.queryByText(row)).toBeNull();
});
