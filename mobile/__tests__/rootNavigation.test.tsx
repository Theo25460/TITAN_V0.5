/* L1 (NAV-11, PLT-02): Profil is a screen of the stack, opened by the portrait of every tab, with a real way back; the native stack keeps
   the swipe from the edge; going to a tab never piles a second set of tabs on the first. */
import type { ReactNode } from "react";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { SafeAreaProvider } from "react-native-safe-area-context";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
const mockAccount = { owner: "a" };
jest.mock("../src/data/auth", () => ({ useOwner: () => mockAccount.owner, useAuth: () => ({ owner: mockAccount.owner, status: "signedIn" }) }));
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
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home") }));
jest.mock("../src/screens/progress/JournalScreen", () => ({ JournalScreen: mockStandIn("sessions") }));
jest.mock("../src/screens/progress/ProgressScreen", () => ({ ProgressScreen: mockStandIn("stats") }));
jest.mock("../src/screens/progress/RecordsScreen", () => ({ RecordsScreen: mockStandIn("records") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/session/RecordScreen", () => ({ RecordScreen: mockStandIn("record") }));
jest.mock("../src/screens/session/NewSession", () => ({ NewSessionSheet: mockStandIn("new-session") }));
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: ({ bell, portrait }: { bell: ReactNode; portrait: ReactNode }) => { const Screen = mockStandIn("adventure"); return <>{portrait}{bell}<Screen /></>; } }) /* the map draws the bell and the portrait of the tab itself (L5) */);
jest.mock("../src/screens/profile/ProfileScreen", () => ({ ProfileScreen: mockStandIn("profile") }));
jest.mock("../src/screens/settings/SettingsScreen", () => ({ SettingsScreen: mockStandIn("settings") }));
jest.mock("../src/screens/session/SessionResultScreen", () => ({ SessionResultScreen: mockStandIn("result") }));
jest.mock("../src/screens/inbox/InboxScreen", () => ({ InboxScreen: mockStandIn("inbox") }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RootNavigator, stackOptions } = require("../src/navigation/RootNavigator");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = createNavigationContainerRef();
const app = (client: QueryClient) => (
  <QueryClientProvider client={client}>
    <SafeAreaProvider initialMetrics={metrics}><NavigationContainer ref={nav}><RootNavigator /></NavigationContainer></SafeAreaProvider>
  </QueryClientProvider>
);
const show = () => render(app(new QueryClient({ defaultOptions: { queries: { enabled: false } } })));
beforeEach(() => { mockAccount.owner = "a"; });
const stack = () => nav.getRootState()!.routes.map((r) => r.name);
const current = () => nav.getCurrentRoute()?.name;

test.each([["tab-qg", "QG"], ["tab-progress", "Progress"], ["tab-adventure", "Adventure"], ["tab-community", "Community"]])("%s: the portrait opens Profil and back returns there", (tab, route) => {
  show();
  fireEvent.press(screen.getByTestId(tab));
  fireEvent.press(screen.getByTestId("tab-profile-button"));
  expect(stack()).toEqual(["Tabs", "Profile"]);
  act(() => nav.goBack());
  expect(stack()).toEqual(["Tabs"]);
  expect(current()).toBe(route);
});

test("the page of Séance, reached by a link, has the same portrait and the same way back", () => {
  show();
  act(() => (nav.navigate as (...a: unknown[]) => void)("Tabs", { screen: "Record" }));
  fireEvent.press(screen.getByTestId("tab-profile-button"));
  expect(stack()).toEqual(["Tabs", "Profile"]);
  act(() => nav.goBack());
  expect(current()).toBe("Record");
});

test("SEA-29: the centre button opens Nouvelle séance as a native sheet over the current screen, which has not moved", () => {
  show();
  fireEvent.press(screen.getByTestId("tab-community"));
  fireEvent.press(screen.getByTestId("tab-record"));
  expect(stack()).toEqual(["Tabs", "NewSession"]);
  expect(screen.getByTestId("screen-new-session")).toBeTruthy();
  expect(nav.getCurrentOptions()).toMatchObject({ presentation: "formSheet", sheetGrabberVisible: true, headerShown: false });
  act(() => nav.goBack());
  expect(stack()).toEqual(["Tabs"]);
  expect(current()).toBe("Community");
  // On the page itself there is nothing to open: it already shows the same choices.
  act(() => (nav.navigate as (...a: unknown[]) => void)("Tabs", { screen: "Record" }));
  fireEvent.press(screen.getByTestId("tab-record"));
  expect(stack()).toEqual(["Tabs"]);
});

test("the bell opens Notifications, and back returns to the tab", () => {
  show();
  fireEvent.press(screen.getByTestId("tab-community"));
  fireEvent.press(screen.getByTestId("tab-inbox-button"));
  expect(stack()).toEqual(["Tabs", "Inbox"]);
  act(() => nav.goBack());
  expect(current()).toBe("Community");
});

test("the gear at the top of Profil opens Réglages", () => {
  show();
  act(() => nav.navigate("Profile" as never));
  fireEvent.press(screen.getByTestId("profile-settings"));
  expect(stack()).toEqual(["Tabs", "Profile", "Settings"]);
});

test("from a deep screen, going to a tab comes back to the only set of tabs", () => {
  show();
  act(() => nav.navigate("Profile" as never));
  act(() => nav.navigate("Settings" as never));
  act(() => (nav.navigate as (...a: unknown[]) => void)("Tabs", { screen: "Community", params: { ami: "TN-AB12" } }));
  expect(stack()).toEqual(["Tabs"]);
  expect(current()).toBe("Community");
  expect(nav.getCurrentRoute()?.params).toEqual({ ami: "TN-AB12" });
});

test("L2: another account closes everything: the result, its beacon and its sheets belong to the account that kept the session", async () => {
  const client = new QueryClient({ defaultOptions: { queries: { enabled: false } } });
  const view = render(app(client));
  act(() => (nav.navigate as (...a: unknown[]) => void)("SessionResult", { eventId: "event-1" }));
  expect(screen.getByTestId("screen-result")).toBeTruthy();
  mockAccount.owner = "b";
  view.rerender(app(client));
  await act(async () => { await new Promise((go) => setTimeout(go, 20)); });
  expect(stack()).toEqual(["Tabs"]);
  expect(screen.queryAllByTestId("screen-result")).toHaveLength(0);
});

test("PLT-02: the stack is the native one and keeps the swipe back from the edge", () => {
  expect(stackOptions()).toMatchObject({ gestureEnabled: true, headerBackButtonDisplayMode: "minimal" });
  expect(stackOptions().animation).toBe("default");
});
