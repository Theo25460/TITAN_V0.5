/* B2 — navigation A (screens.nav_b1, closed by default) and « Toutes les fonctions » on Android. */
import { fireEvent, render, screen } from "@testing-library/react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider } from "react-native-safe-area-context";

let mockFlag = false;
const mockScreens: { name: string; options: Record<string, unknown> }[] = [];
const mockNavigate = jest.fn();
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ items: [] }) }));
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: () => mockFlag, useServerFlags: () => (key: string) => key === "screens.nav_b1" && mockFlag }));
jest.mock("@react-navigation/native", () => ({ ...jest.requireActual("@react-navigation/native"), useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock("@react-navigation/bottom-tabs", () => ({
  ...jest.requireActual("@react-navigation/bottom-tabs"),
  createBottomTabNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: ({ name, options }: { name: string; options: Record<string, unknown> }) => { mockScreens.push({ name, options }); return null; },
  }),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { Tabs, AccessibleTabBar } = require("../src/navigation/Tabs");
const { FonctionsScreen } = require("../src/screens/settings/FonctionsScreen");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const tabs = () => {
  mockScreens.length = 0;
  render(<SafeAreaProvider initialMetrics={metrics}><Tabs /></SafeAreaProvider>);
  return mockScreens.map((s) => ({ name: s.name, title: s.options.title, shown: !s.options.tabBarButton }));
};

test("flag closed: the five tabs of today, unchanged", () => {
  mockFlag = false;
  expect(tabs()).toEqual([
    { name: "QG", title: "QG", shown: true }, { name: "Progress", title: "Progrès", shown: true }, { name: "Record", title: "Séance", shown: true },
    { name: "Adventure", title: "Aventure", shown: true }, { name: "Profile", title: "Profil", shown: true },
  ]);
});

test("flag open: Accueil, Journal, Séance, Aventure, Communauté; Progrès and Profil stay reachable without a button", () => {
  mockFlag = true;
  const list = tabs();
  expect(list.filter((t) => t.shown).map((t) => t.title)).toEqual(["Accueil", "Journal", "Séance", "Aventure", "Communauté"]);
  // Hidden, not removed: titan://progres, titan://profil and the QG avatar still land on a registered tab.
  expect(list.filter((t) => !t.shown).map((t) => t.name)).toEqual(["Progress", "Profile"]);
});

test("large text: the accessible bar never draws a hidden tab", () => {
  const routes = ["QG", "JournalTab", "Record", "Adventure", "CommunityTab", "Progress", "Profile"].map((name) => ({ key: name, name }));
  const props = { state: { index: 0, routes }, insets: { top: 0, bottom: 16, left: 0, right: 0 }, descriptors: Object.fromEntries(routes.map((r) => [r.key, { options: { title: r.name } }])), navigation: { emit: jest.fn(() => ({})), navigate: jest.fn() } } as unknown as BottomTabBarProps;
  render(<AccessibleTabBar {...props} width={320} fontScale={2} hidden={new Set(["Progress", "Profile"])} />);
  expect(screen.getAllByRole("tab")).toHaveLength(5);
});

test("Toutes les fonctions: a synonym finds the function and opens its native screen; an unknown word says so", () => {
  const view = render(<SafeAreaProvider initialMetrics={metrics}><FonctionsScreen /></SafeAreaProvider>);
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "boutique");
  fireEvent.press(screen.getByTestId("fonction-atelier"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Atelier", undefined);
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "stats");
  fireEvent.press(screen.getByTestId("fonction-progres"));
  expect(mockNavigate).toHaveBeenLastCalledWith("Tabs", { screen: "Progress" });
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "xyzzy");
  expect(screen.getByTestId("fonctions-empty")).toBeTruthy();
  // The website-only page is not offered on the phone; a function behind a closed flag is not listed.
  fireEvent.changeText(screen.getByTestId("fonctions-search"), "");
  expect(screen.queryByTestId("fonction-recours")).toBeNull();
  expect(screen.queryByTestId("fonction-live")).toBeNull();
  expect(screen.getByTestId("fonction-sortie")).toBeTruthy();
  view.unmount();
});
