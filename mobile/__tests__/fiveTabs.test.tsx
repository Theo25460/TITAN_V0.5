/* L1 (NAV-02, NAV-11): one navigation on Android and iOS. Five visible tabs, the same words, the same order and the same marks in the
   three languages, whatever a server flag says. */
import { render } from "@testing-library/react-native";
import fs from "node:fs";
import path from "node:path";
import { Platform } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { setLocaleForTests, type Locale } from "../src/i18n";

const mockScreens: { name: string; options: Record<string, unknown> }[] = [];
let mockScreenOptions: ((p: { route: { name: string } }) => Record<string, unknown>) | undefined;
let mockFlag = false;
let mockItems: unknown[] = [];
jest.mock("../src/data/auth", () => ({ useOwner: () => "a", useAuth: () => ({ owner: "a", status: "signedIn" }) }));
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ owner: "a", items: mockItems }) }));
jest.mock("../src/data/flags", () => ({ ...jest.requireActual("../src/data/flags"), useServerFlag: () => mockFlag, useServerFlags: () => () => mockFlag }));
jest.mock("@react-navigation/bottom-tabs", () => ({
  ...jest.requireActual("@react-navigation/bottom-tabs"),
  createBottomTabNavigator: () => ({
    Navigator: ({ children, screenOptions }: { children: React.ReactNode; screenOptions: typeof mockScreenOptions }) => { mockScreenOptions = screenOptions; return children; },
    Screen: ({ name, options }: { name: string; options: Record<string, unknown> }) => { mockScreens.push({ name, options }); return null; },
  }),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { Tabs } = require("../src/navigation/Tabs");
/* eslint-enable @typescript-eslint/no-require-imports */
const metrics = { frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 24, left: 0, right: 0, bottom: 16 } };
const tabs = () => {
  mockScreens.length = 0;
  render(<SafeAreaProvider initialMetrics={metrics}><Tabs /></SafeAreaProvider>);
  return mockScreens;
};

afterEach(() => { setLocaleForTests("fr"); mockFlag = false; mockItems = []; });

const WORDS: Record<Locale, string[]> = {
  fr: ["Accueil", "Progrès", "Séance", "Aventure", "Communauté"],
  en: ["Home", "Progress", "Session", "Adventure", "Community"],
  de: ["Start", "Fortschritt", "Einheit", "Abenteuer", "Community"],
};

describe.each(["ios", "android"] as const)("on %s", (os) => {
  const real = Platform.OS;
  beforeEach(() => { Object.defineProperty(Platform, "OS", { value: os, configurable: true }); });
  afterEach(() => { Object.defineProperty(Platform, "OS", { value: real, configurable: true }); });

  test.each(Object.entries(WORDS) as [Locale, string[]][])("%s: the five tabs, in order, all visible", (locale, words) => {
    setLocaleForTests(locale);
    const list = tabs();
    expect(list.map((s) => s.name)).toEqual(["QG", "Progress", "Record", "Adventure", "Community"]);
    expect(list.map((s) => s.options.title)).toEqual(words);
    expect(list.some((s) => s.options.tabBarButton)).toBe(false);
    // What is read aloud starts with the word that is shown.
    for (const [i, s] of list.entries()) expect(String(s.options.tabBarAccessibilityLabel).startsWith(words[i]!)).toBe(true);
    expect(list.map((s) => s.options.tabBarButtonTestID)).toEqual(["tab-qg", "tab-progress", "tab-record", "tab-adventure", "tab-community"]);
  });
});

test("the server flag of the old trial changes nothing", () => {
  const closed = tabs().map((s) => ({ name: s.name, title: s.options.title }));
  mockFlag = true;
  expect(tabs().map((s) => ({ name: s.name, title: s.options.title }))).toEqual(closed);
  for (const file of ["Tabs.tsx", "TabTop.tsx", "RootNavigator.tsx", "linking.ts", "types.ts"])
    expect(fs.readFileSync(path.join(__dirname, "../src/navigation", file), "utf8")).not.toMatch(/nav_b1|NAV_B1|JournalTab|CommunityTab\b/);
});

test("the same marks as the website: home, chart, plus, compass, group", () => {
  tabs();
  const mark = (name: string) => {
    const icon = (mockScreenOptions!({ route: { name } }).tabBarIcon as (p: object) => React.ReactElement<{ name?: string; children?: unknown }>)({ color: "#fff", focused: false, size: 24 });
    return JSON.stringify(icon, (k, v) => (k === "_owner" || k === "_store" ? undefined : v)).match(/"name":"(\w+)"/)?.[1];
  };
  expect(["QG", "Progress", "Record", "Adventure", "Community"].map(mark)).toEqual(["home", "chart", "plus", "compass", "group"]);
});

test("a session that waits to be sent is counted on Progrès, and only there", () => {
  mockItems = [{}, {}];
  expect(tabs().map((s) => s.options.tabBarBadge)).toEqual([undefined, 2, undefined, undefined, undefined]);
});
