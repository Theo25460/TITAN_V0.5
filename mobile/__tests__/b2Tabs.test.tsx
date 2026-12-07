/* B2 R-14 / R-15 (C-10, C-11), navigation A (screens.nav_b1): Journal and Communauté have a title under the status bar; Progrès is the
   second segment of Journal and lights the Journal button; Profil is one tap away from every tab. The screens themselves are stand-ins:
   what is proven here is the frame around them. */
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { createNavigationContainerRef, NavigationContainer } from "@react-navigation/native";
import { SafeAreaProvider } from "react-native-safe-area-context";

let mockB1 = true;
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: [] }) }));
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: () => mockB1, useServerFlags: () => () => mockB1 }));
function mockStandIn(name: string) {
  return function StandIn() {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { useSafeAreaInsets: insetsOf } = require("react-native-safe-area-context");
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const { Text: Label } = require("react-native");
    return <Label testID={`screen-${name}`}>{`${name} top=${insetsOf().top}`}</Label>;
  };
}
jest.mock("../src/screens/home/HomeScreen", () => ({ HomeScreen: mockStandIn("home") }));
jest.mock("../src/screens/progress/JournalScreen", () => ({ JournalScreen: mockStandIn("journal") }));
jest.mock("../src/screens/progress/ProgressScreen", () => ({ ProgressScreen: mockStandIn("progress") }));
jest.mock("../src/screens/community/CommunityScreen", () => ({ CommunityScreen: mockStandIn("community") }));
jest.mock("../src/screens/session/RecordScreen", () => ({ RecordScreen: mockStandIn("record") }));
jest.mock("../src/screens/adventure/AdventureScreen", () => ({ AdventureScreen: mockStandIn("adventure") }));
jest.mock("../src/screens/profile/ProfileScreen", () => ({ ProfileScreen: mockStandIn("profile") }));

/* eslint-disable @typescript-eslint/no-require-imports */
const { Tabs } = require("../src/navigation/Tabs");
const { aliasB1 } = require("../src/navigation/TabTop");
/* eslint-enable @typescript-eslint/no-require-imports */

const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const nav = createNavigationContainerRef();
const show = () => render(<SafeAreaProvider initialMetrics={metrics}><NavigationContainer ref={nav}><Tabs /></NavigationContainer></SafeAreaProvider>);
const current = () => nav.getCurrentRoute()?.name;
const lit = (id: string) => screen.getByTestId(id).props.accessibilityState?.selected === true;

beforeEach(() => { mockB1 = true; });

test("Journal: a title under the status bar, the screen below it, Journal | Progrès, and Profil", async () => {
  show();
  fireEvent.press(screen.getByTestId("tab-journal"));
  expect(current()).toBe("JournalTab");
  const frame = screen.getByTestId("tab-journal-screen");
  expect(frame).toBeTruthy();
  expect(within(frame).getByRole("header").props.children).toBe("Journal");
  const bar = within(frame).getByTestId("tab-top-bar");
  expect(JSON.stringify(bar.props.style)).toContain('"paddingTop":32'); // 24 of status bar + 8
  // The screen inside starts under the bar: it is told there is no status bar left to avoid.
  expect(screen.getByTestId("screen-journal").props.children).toBe("journal top=0");
  // Progrès is Journal's second segment, and the Journal button stays lit there.
  fireEvent.press(screen.getAllByRole("tab", { name: "Progrès" })[0]!);
  expect(current()).toBe("Progress");
  expect(screen.getByTestId("screen-progress").props.children).toBe("progress top=0");
  expect(lit("tab-journal")).toBe(true);
  // Back with the segment, or with the Journal button.
  fireEvent.press(screen.getAllByRole("tab", { name: "Journal" }).find((t) => t.props.testID !== "tab-journal")!);
  expect(current()).toBe("JournalTab");
  act(() => nav.navigate("Progress" as never));
  fireEvent.press(screen.getByTestId("tab-journal"));
  expect(current()).toBe("JournalTab");
});

test("Communauté: its title under the status bar; Profil from every tab, and no button is lit on Profil", () => {
  show();
  fireEvent.press(screen.getByTestId("tab-community"));
  expect(screen.getByTestId("screen-community").props.children).toBe("community top=0");
  expect(within(screen.getByTestId("tab-community-screen")).getByRole("header").props.children).toBe("Communauté");
  for (const tab of ["tab-community", "tab-journal", "tab-record", "tab-adventure"]) {
    fireEvent.press(screen.getByTestId(tab));
    const buttons = screen.getAllByTestId("tab-profile-button");
    fireEvent.press(buttons[buttons.length - 1]!);
    expect(current()).toBe("Profile");
    for (const id of ["tab-qg", "tab-journal", "tab-record", "tab-adventure", "tab-community"]) expect(lit(id)).toBe(false);
  }
});

test("Séance and Aventure keep their own full-bleed header: the screen keeps the status-bar inset, the Profil button sits over it", () => {
  show();
  fireEvent.press(screen.getByTestId("tab-record"));
  expect(screen.getByTestId("screen-record").props.children).toBe("record top=24");
  expect(screen.getByTestId("tab-record-screen")).toBeTruthy();
  fireEvent.press(screen.getByTestId("tab-adventure"));
  expect(screen.getByTestId("screen-adventure").props.children).toBe("adventure top=24");
});

test("today's navigation (flag closed) is untouched: no bar, no segment, Progrès its own lit tab", () => {
  mockB1 = false;
  show();
  fireEvent.press(screen.getByTestId("tab-progress"));
  expect(screen.getByTestId("screen-progress").props.children).toBe("progress top=24");
  expect(screen.queryByTestId("tab-top-bar")).toBeNull();
  expect(screen.queryByTestId("tab-profile-button")).toBeNull();
  expect(lit("tab-progress")).toBe(true);
});

test("the alias only moves the light from Progrès to Journal", () => {
  const routes = ["QG", "JournalTab", "Record", "Adventure", "CommunityTab", "Progress", "Profile"].map((name) => ({ name }));
  expect(aliasB1({ index: 5, routes }).index).toBe(1);
  expect(aliasB1({ index: 6, routes }).index).toBe(6);
  expect(aliasB1({ index: 2, routes }).index).toBe(2);
});
