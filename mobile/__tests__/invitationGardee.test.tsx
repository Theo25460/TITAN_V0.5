/* R10, point 8 : un lien d'invitation ouvert sans session n'est plus perdu. Il attend sept jours au plus sur le téléphone, comme sur le site
   (js/app/invitation.js), ouvre Communauté après la connexion, puis s'efface. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

const mockAccount: { owner: string | null; status: string } = { owner: null, status: "signedOut" };
jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => mockAccount.owner, useAuth: () => mockAccount }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }) }));
jest.mock("../src/data/ReminderSync", () => ({ ReminderSync: () => null }));
jest.mock("../src/lib/reminders", () => ({}));
jest.mock("expo-splash-screen", () => ({ hideAsync: async () => undefined }));
function mockStandIn(name: string) {
  return function StandIn() {
    const { Text: Label } = require("react-native"); // eslint-disable-line @typescript-eslint/no-require-imports
    return <Label testID={`screen-${name}`}>{name}</Label>;
  };
}
jest.mock("../src/screens/auth/WelcomeScreen", () => ({ WelcomeScreen: mockStandIn("welcome") }));
jest.mock("../src/screens/auth/OnboardingScreen", () => ({ OnboardingScreen: mockStandIn("onboarding") }));
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: mockStandIn("adventure") }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RootNavigator } = require("../src/navigation/RootNavigator");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const JETON = "a".repeat(64), JOUR = 86400000;
const nav = createNavigationContainerRef();
const listeners = new Set<(event: { url: string }) => void>();
const open = async (url: string) => act(async () => { listeners.forEach((l) => l({ url })); });
const at = () => nav.getCurrentRoute();

/** One start of the application; `as` is what the account provider announces afterwards. */
function start(profile: object | null = { id: "a", game_state: { user: { onboardedAt: "2026-01-01" } } }) {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  if (profile) client.setQueryData(["profile", "a"], profile);
  const app = () => (
    <QueryClientProvider client={client}>
      <SafeAreaProvider initialMetrics={metrics}><NavigationContainer ref={nav}><RootNavigator /></NavigationContainer></SafeAreaProvider>
    </QueryClientProvider>
  );
  const view = render(app());
  const as = async (owner: string | null) => {
    Object.assign(mockAccount, { owner, status: owner ? "signedIn" : "signedOut" });
    view.rerender(app());
    await act(async () => { await new Promise((go) => setTimeout(go, 20)); });
  };
  return { ...view, as };
}

beforeEach(async () => {
  Object.assign(mockAccount, { owner: null, status: "signedOut" });
  listeners.clear();
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
  jest.spyOn(Linking, "addEventListener").mockImplementation(((_: string, l: (event: { url: string }) => void) => { listeners.add(l); return { remove: () => listeners.delete(l) }; }) as never);
  await AsyncStorage.clear();
});
afterEach(() => { jest.restoreAllMocks(); });

test("the application started by an invitation, without a session: Communauté opens after signing in, with Accueil behind, once", async () => {
  jest.spyOn(Linking, "getInitialURL").mockResolvedValue("https://titan-app.fr/social?ami=TN-AB12");
  const { as } = start();
  await act(async () => { await new Promise((go) => setTimeout(go, 20)); });
  expect(screen.getByTestId("screen-welcome")).toBeTruthy();
  await as("a");
  expect(at()).toMatchObject({ name: "Community", params: { ami: "TN-AB12" } });
  expect(nav.getRootState()!.routes.map((r) => r.name)).toEqual(["Tabs"]);
  act(() => nav.goBack());
  expect(at()?.name).toBe("QG");
  // Used, so erased: neither the phone nor the link that started the application brings it back.
  await as(null);
  await as("a");
  expect(at()?.name).toBe("QG");
});

test.each([
  ["https://titan-app.fr/social?ami=tn-ab12&utm_source=club", { ami: "TN-AB12" }],
  ["https://titan-app.fr/social?guilde=G-K7P2Q", { guilde: "G-K7P2Q" }],
  [`https://titan-app.fr/social?invitation=${JETON}`, { invitation: JETON }],
  [`https://titan-app.fr/defi?t=${JETON}`, { defi: JETON }],
])("%s, opened while signed out, waits for the sign-in with its code alone", async (url, params) => {
  const { as } = start();
  await open(url);
  await as("a");
  expect(at()?.name).toBe("Community");
  expect(at()?.params).toEqual(params);
});

test("the invitation survives the application being closed before the sign-in", async () => {
  const first = start();
  await open(`https://titan-app.fr/defi?t=${JETON}`);
  first.unmount();
  const { as } = start();
  await as("a");
  expect(at()).toMatchObject({ name: "Community", params: { defi: JETON } });
});

test("a new account sees the invitation first, not the question of the first run", async () => {
  const { as } = start({ id: "a", game_state: { user: {} } });
  await open("https://titan-app.fr/social?ami=TN-AB12");
  await as("a");
  await waitFor(() => expect(at()?.name).toBe("Community"));
  expect(screen.queryByTestId("screen-onboarding")).toBeNull();
});

test("a little before seven days, it still opens", async () => {
  const { as } = start();
  await open("https://titan-app.fr/social?ami=TN-AB12");
  jest.spyOn(Date, "now").mockReturnValue(Date.now() + 7 * JOUR - 60000);
  await as("a");
  expect(at()?.name).toBe("Community");
});

test("after seven days, or with a clock set back, it is not proposed any more", async () => {
  for (const decalage of [7 * JOUR + 1, -JOUR]) {
    const { as, unmount } = start();
    await open("https://titan-app.fr/social?ami=TN-AB12");
    const vrai = Date.now();
    const horloge = jest.spyOn(Date, "now").mockReturnValue(vrai + decalage);
    await as("a");
    expect(at()?.name).toBe("QG");
    horloge.mockRestore();
    unmount();
    await AsyncStorage.clear();
    Object.assign(mockAccount, { owner: null, status: "signedOut" });
  }
});

test.each([
  "https://titan-app.fr/onboarding", "https://titan-app.fr/social", "https://titan-app.fr/social?ami=<script>", "https://titan-app.fr/defi?t=court",
  "https://exemple.fr/social?ami=TN-AB12", "https://titan-app.fr.exemple.fr/social?ami=TN-AB12", "titan://seance", "titan://auth-callback?code=abc",
])("%s is no invitation: nothing is kept", async (url) => {
  const { as } = start();
  await open(url);
  expect(await AsyncStorage.getAllKeys()).toEqual([]);
  await as("a");
  expect(at()?.name).toBe("QG");
});

test("with a session, a link is not kept: the navigation has already opened it", async () => {
  Object.assign(mockAccount, { owner: "a", status: "signedIn" });
  start();
  await open("https://titan-app.fr/social?ami=TN-AB12");
  expect((await AsyncStorage.getAllKeys()).filter((k) => k.includes("invitation"))).toEqual([]);
});
