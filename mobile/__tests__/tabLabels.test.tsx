import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";
import type { BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { AccessibleTabBar, TabLabel, tabLayout } from "../src/navigation/Tabs";
jest.mock("../src/data/queue", () => ({ useQueue: () => ({ items: [] }) }));
/** The widest word of the bar, « Communauté », at 11 pt on iOS (Jest runs as iOS). */
const COMMUNAUTE = 71;
test("five full destination labels remain available at 200 percent on a small phone", () => {
 const layout = tabLayout(320, 2, 16);
 expect(layout.columns).toBe(2);
 // Two of the longest word fit side by side, icon above: nothing is left to cut.
 expect(320 / layout.columns - 8).toBeGreaterThanOrEqual(COMMUNAUTE * 2);
 expect(layout.itemHeight).toBeGreaterThanOrEqual(44);
 expect(layout.height).toBeGreaterThan(tabLayout(320, 1, 16).height);
 render(<TabLabel color="#fff">Aventure</TabLabel>);
 expect(screen.getByText("Aventure").props.maxFontSizeMultiplier).toBe(2);
 expect(screen.getByText("Aventure").props.numberOfLines).toBeUndefined();
});
test.each([320, 360, 390, 600, 844])("width %i retains touch targets and text space", width => {
 for (const scale of [1, 1.5, 2]) {
  const layout = tabLayout(width, scale, 16);
  expect(width / layout.columns).toBeGreaterThanOrEqual(44);
  if (!layout.tight) expect(width / layout.columns).toBeGreaterThanOrEqual(COMMUNAUTE * scale);
  expect(layout.itemHeight).toBeGreaterThanOrEqual(44);
  expect(layout.height).toBeGreaterThanOrEqual(Math.ceil(5 / layout.columns) * layout.itemHeight + 16);
 }
});
test("a narrow phone shares the bar by the length of the words, so « Communauté » stays whole; a wider one keeps five equal places (NAV-02)", () => {
 // « Communauté » is 71 points wide at 11 pt and 77 at 12: more than a fifth of these phones.
 expect(tabLayout(320, 1, 16)).toMatchObject({ columns: 5, tight: true });
 expect(tabLayout(360, 1, 16)).toMatchObject({ columns: 5, tight: true });
 expect(tabLayout(393, 1.15, 16)).toMatchObject({ columns: 5, tight: true });
 expect(tabLayout(412, 1, 16)).toMatchObject({ columns: 5, tight: false });
 // The smallest phone has no room left for larger words: they go on several rows instead of being cut.
 expect(tabLayout(320, 1.1, 16).columns).toBeLessThan(5);
 expect(tabLayout(360, 1.1, 16).columns).toBe(5);
});
test("F38: enlarged words share the rows evenly, the longest is never alone when three can sit together", () => {
 const routes = ["QG", "Progress", "Record", "Adventure", "Community"].map(name => ({ key: name, name }));
 const props = { state: { index: 0, routes }, insets: { top: 0, bottom: 16, left: 0, right: 0 }, descriptors: Object.fromEntries(routes.map(r => [r.key, { options: { title: r.name } }])), navigation: { emit: jest.fn(), navigate: jest.fn() } } as unknown as BottomTabBarProps;
 for (const [width, fontScale, shape] of [[360, 1.3, [3, 2]], [412, 1.3, [3, 2]], [320, 2, [2, 2, 1]]] as const) {
  render(<AccessibleTabBar {...props} width={width} fontScale={fontScale} />);
  expect([width, fontScale, screen.getAllByTestId("tab-row").map(r => within(r).getAllByRole("tab").length)]).toEqual([width, fontScale, shape]);
  screen.unmount();
 }
});
test("large-text navigation retains selection, labels, badges and preventable events", () => {
 const routes = ["QG", "Progress", "Record", "Adventure", "Community"].map(name => ({ key: name, name }));
 const titles = ["Accueil", "Progrès", "Séance", "Aventure", "Communauté"];
 const emit = jest.fn(() => ({ defaultPrevented: false })), navigate = jest.fn();
 const props = { state: { index: 0, routes }, insets: { top: 0, bottom: 16, left: 0, right: 0 }, descriptors: Object.fromEntries(routes.map((r, i) => [r.key, { options: { title: titles[i], tabBarAccessibilityLabel: r.name === "Record" ? "Enregistrer une séance" : r.name === "Progress" ? "Progrès, 2 séances en attente" : titles[i], tabBarButtonTestID: `tab-${r.name}`, tabBarBadge: r.name === "Progress" ? 2 : undefined } }])), navigation: { emit, navigate } } as unknown as BottomTabBarProps;
 render(<AccessibleTabBar {...props} width={320} fontScale={2} />);
 expect(screen.getAllByRole("tab")).toHaveLength(5);
 // A place takes the width of its word: a share of the row (« 50% ») is what used to cut « Commu-nauté ».
 for (const tab of screen.getAllByRole("tab")) {
  const { width, flexBasis, flexShrink } = StyleSheet.flatten(tab.props.style);
  expect({ width, flexBasis, flexShrink }).toEqual({ width: undefined, flexBasis: "auto", flexShrink: 0 });
 }
 for (const title of titles) expect(screen.getByText(title).props.numberOfLines).toBeUndefined();
 expect(screen.getByRole("tab", { name: "Accueil", selected: true })).toBeTruthy();
 expect(screen.getByRole("tab", { name: "Progrès, 2 séances en attente" })).toBeTruthy();
 expect(screen.getByText("2")).toBeTruthy();
 fireEvent.press(screen.getByRole("tab", { name: "Enregistrer une séance" }));
 expect(navigate).toHaveBeenCalledWith("Record", undefined);
 emit.mockReturnValue({ defaultPrevented: true });
 fireEvent.press(screen.getByRole("tab", { name: "Aventure" }));
 expect(navigate).toHaveBeenCalledTimes(1);
});
test("at 200 percent a 390 point phone keeps the bar on two rows: a third one hid a third of the screen", () => {
 expect(tabLayout(390, 2, 16).columns).toBe(3);
 expect(tabLayout(360, 2, 16).columns).toBe(3);
 expect(tabLayout(390, 2, 16).height).toBeLessThan(tabLayout(320, 2, 16).height);
});
