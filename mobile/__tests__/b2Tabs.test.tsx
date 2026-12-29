/* L1 (NAV-05, NAV-06, NAV-07, NAV-11, NAV-13): the frame around the five tabs. The same bar on each: its title, the bell, the portrait,
   and nothing else on the right. Progrès holds three segments. The screens themselves are stand-ins: what is proven here is the frame. */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Dimensions, Platform, StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { keys } from "../src/data/hooks";
import { TARGET } from "../src/ui/Button";

jest.mock("../src/lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: null } }) } } }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
const mockQueue: { items: object[] } = { items: [] };
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: mockQueue.items }) }));
function mockStandIn(name: string) {
  return function StandIn({ route }: { route?: { params?: object } }) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useSafeAreaInsets: insetsOf } = require("react-native-safe-area-context");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text: Label } = require("react-native");
    return <Label testID={`screen-${name}`} accessibilityHint={JSON.stringify(route?.params ?? null)}>{`${name} top=${insetsOf().top}`}</Label>;
  };
}
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home") }));
jest.mock("../src/screens/progress/JournalScreen", () => ({ JournalScreen: mockStandIn("sessions") }));
jest.mock("../src/screens/progress/ProgressScreen", () => ({ ProgressScreen: mockStandIn("stats") }));
jest.mock("../src/screens/progress/RecordsScreen", () => ({ RecordsScreen: mockStandIn("records") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/session/RecordScreen", () => ({ RecordScreen: mockStandIn("record") }));
/** The map draws its own title under the status bar: it receives the bell and the portrait (its bar: adventureMap.test.tsx). */
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: ({ bell, portrait }: { bell?: React.ReactNode; portrait?: React.ReactNode }) => {
  const Screen = mockStandIn("adventure");
  return <>{portrait}{bell}<Screen /></>;
} }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { Tabs } = require("../src/navigation/Tabs");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = createNavigationContainerRef();
const client = () => new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
const show = (qc = client()) => render(<QueryClientProvider client={qc}><SafeAreaProvider initialMetrics={metrics}><NavigationContainer ref={nav}><Tabs /></NavigationContainer></SafeAreaProvider></QueryClientProvider>);
const current = () => nav.getCurrentRoute()?.name;
const lit = (id: string) => screen.getByTestId(id).props.accessibilityState?.selected === true;
const segment = (name: string) => screen.getByRole("tab", { name });
/** The bar of the tab that is shown (the others stay mounted and hidden). */
const bar = () => screen.getByTestId("tab-top-bar");

beforeEach(async () => { await AsyncStorage.clear(); });

const TABS = [["tab-qg", "home", null], ["tab-progress", "sessions", "Progrès"], ["tab-record", "record", "Séance"], ["tab-adventure", "adventure", "Aventure"], ["tab-community", "community", "Communauté"]] as const;

test("every tab has the same bar: the portrait, one title, the bell, nothing else, except the friends of Communauté", async () => {
  show();
  for (const [id, name, title] of TABS) {
    // The centre button opens a sheet (rootNavigation.test.tsx); the page of this tab is reached by a link.
    if (id === "tab-record") act(() => nav.navigate("Record" as never));
    else fireEvent.press(screen.getByTestId(id));
    // Aventure takes the whole screen, title included (L5): it receives the height of the status bar, the four others start under the bar.
    const map = id === "tab-adventure";
    expect((await screen.findByTestId(`screen-${name}`)).props.children).toBe(`${name} top=${map ? 24 : 0}`);
    expect(lit(id)).toBe(true);
    const b = within(map ? screen.getByTestId("tab-adventure-screen") : bar());
    if (map) expect(screen.queryByTestId("tab-top-bar")).toBeNull();
    else expect(b.getAllByRole("header")).toHaveLength(1);
    if (title && !map) expect(b.getByRole("header").props.children).toBe(title);
    expect(b.getAllByRole("button").map((x) => x.props.testID)).toEqual(["tab-profile-button", ...(name === "community" ? ["tab-friends-button"] : []), "tab-inbox-button"]);
    expect(b.getByTestId("tab-inbox-button").props.accessibilityLabel).toBe("Notifications");
    expect(b.getByTestId("tab-profile-button").props.accessibilityLabel).toBe("Profil");
  }
});

test("the title of Accueil is the day", () => {
  jest.useFakeTimers({ now: new Date(2026, 11, 24, 9), doNotFake: ["nextTick", "setImmediate", "setTimeout", "queueMicrotask"] });
  try {
    show();
    expect(within(bar()).getByRole("header").props.children).toBe("Jeudi");
  } finally { jest.useRealTimers(); }
});

test("the bell and the portrait are full targets: 44 points on iOS, 48 on Android", () => {
  show();
  for (const id of ["tab-inbox-button", "tab-profile-button"]) {
    const s = StyleSheet.flatten(screen.getByTestId(id).props.style);
    expect([s.width, s.height]).toEqual([TARGET, TARGET]);
  }
  expect(TARGET).toBe(Platform.OS === "android" ? 48 : 44);
});

test("Progrès: Séances, Statistiques, Records; each opens its screen, the tab stays lit", async () => {
  show();
  fireEvent.press(screen.getByTestId("tab-progress"));
  expect(await screen.findByTestId("screen-sessions")).toBeTruthy();
  expect(within(screen.getByLabelText("Progrès")).getAllByRole("tab").map((x) => x.props.accessibilityLabel)).toEqual(["Séances", "Statistiques", "Records"]);
  fireEvent.press(segment("Statistiques"));
  expect(screen.getByTestId("screen-stats").props.children).toBe("stats top=0");
  // The view that is left stays mounted, hidden from the eye and from the screen reader: its filters and its place are kept.
  expect(screen.queryByTestId("screen-sessions")).toBeNull();
  expect(screen.getByTestId("screen-sessions", { includeHiddenElements: true })).toBeTruthy();
  fireEvent.press(segment("Records"));
  expect(screen.getByTestId("screen-records")).toBeTruthy();
  expect(current()).toBe("Progress");
  expect(lit("tab-progress")).toBe(true);
});

test("Progrès reopens the last view chosen, even after the app was closed", async () => {
  const first = show();
  fireEvent.press(screen.getByTestId("tab-progress"));
  await screen.findByTestId("screen-sessions");
  fireEvent.press(segment("Records"));
  fireEvent.press(screen.getByTestId("tab-qg"));
  fireEvent.press(screen.getByTestId("tab-progress"));
  expect(screen.getByTestId("screen-records")).toBeTruthy();
  first.unmount();
  show();
  fireEvent.press(screen.getByTestId("tab-progress"));
  expect(await screen.findByTestId("screen-records")).toBeTruthy();
});

test("a link names the view: it wins over the last one, and a second link too", async () => {
  await AsyncStorage.setItem("titan.progress-view.v1:a", JSON.stringify("records"));
  show();
  act(() => (nav.navigate as (...a: unknown[]) => void)("Progress", { tab: "stats" }));
  expect(await screen.findByTestId("screen-stats")).toBeTruthy();
  fireEvent.press(segment("Séances"));
  expect(screen.getByTestId("screen-sessions")).toBeTruthy();
  fireEvent.press(screen.getByTestId("tab-qg"));
  act(() => (nav.navigate as (...a: unknown[]) => void)("Progress", { tab: "stats" }));
  expect(await screen.findByTestId("screen-stats")).toBeTruthy();
});

test("the bell has a dot, and says it, when the data already on the phone holds something that waits; nothing is asked to the server", () => {
  const qc = client();
  const spy = jest.spyOn(qc, "fetchQuery");
  qc.setQueryData(keys.social("a"), { me: { id: "a", friend_code: "TN-A", findable: true }, friends: [], requests_in: [{ id: "r1", name: "Sam", avatar: "keeper", at: "2026-12-20T10:00:00Z" }], requests_out: [], moments: [], challenges: [], expedition: null });
  const view = show(qc);
  expect(screen.getByTestId("tab-inbox-button").props.accessibilityLabel).toBe("Notifications, 1 en attente");
  expect(screen.getByTestId("inbox-dot")).toBeTruthy();
  expect(qc.isFetching()).toBe(0);
  expect(spy).not.toHaveBeenCalled();
  view.unmount();
  show();
  expect(screen.queryByTestId("inbox-dot")).toBeNull();
});

test("la pastille de Progrès est aussi dite : le nombre de séances qui attendent leur envoi, puis plus rien", () => {
  // At the usual text size the library draws the bar; at large sizes it is AccessibleTabBar (tabLabels.test.tsx).
  const window = Dimensions.get("window"), screenSize = Dimensions.get("screen");
  Dimensions.set({ window: { ...window, width: 390, height: 844, fontScale: 1 }, screen: screenSize });
  mockQueue.items = [{}];
  try {
    show();
    expect(screen.queryByTestId("accessible-tab-bar")).toBeNull();
    expect(screen.getByTestId("tab-progress").props.accessibilityLabel).toBe("Progrès : séances, statistiques, records, 1 séance en attente");
    screen.unmount();
    Dimensions.set({ window: { ...window, width: 390, height: 844, fontScale: 2 }, screen: screenSize });
    show();
    expect(screen.getByTestId("accessible-tab-bar")).toBeTruthy();
    expect(screen.getByTestId("tab-progress").props.accessibilityLabel).toBe("Progrès : séances, statistiques, records, 1 séance en attente");
    screen.unmount();
    mockQueue.items = [];
    show();
    expect(screen.getByTestId("tab-progress").props.accessibilityLabel).toBe("Progrès : séances, statistiques, records");
  } finally { mockQueue.items = []; Dimensions.set({ window, screen: screenSize }); }
});
