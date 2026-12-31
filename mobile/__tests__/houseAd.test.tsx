/* Our ad for TITAN+ on Android (owner decision of 31 December 2026): at the places of the banners of Google, for an account of 13 or 14 or without a
   declared age, and for everyone when Google has nothing. Said to be an ad, the price of the store or none, and nothing asked to Google for it. */
import { NavigationContainerRefContext, NavigationContext } from "@react-navigation/native";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { declaredAdult, declaredTeen, undeclared, visitor } from "../test-fixtures/accords";

process.env.EXPO_PUBLIC_TITAN_ADS = "1";
process.env.EXPO_PUBLIC_TITAN_BILLING = "1";
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("react-native").Platform.OS = "android";
const mockState = { profile: { is_elite: false } as { is_elite: boolean } | undefined, online: true, timer: { elapsed: 0, started: null as number | null }, owner: "owner-a" as string | null };
const mockAds = { phase: "ready", canRequestAds: true, privacyOptions: false };
const mockBanner: { props: Record<string, () => void> | null; broken: boolean } = { props: null, broken: false };
const mockStart = jest.fn(), mockFlags: Record<string, boolean> = {};
jest.mock("../src/data/flags", () => ({ useServerFlag: (key: string, enabled = true) => enabled && mockFlags[key] === true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => { if (!mockState.owner) throw new Error("No signed-in account"); return mockState.owner; }, useAuth: () => ({ owner: mockState.owner }) }));
jest.mock("../src/data/hooks", () => ({ useProfile: () => ({ data: mockState.profile }) }));
jest.mock("../src/data/drafts", () => ({ useDrafts: () => ({ ready: true, timer: mockState.timer }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => mockState.online }));
jest.mock("../src/lib/gpsNative", () => ({ recorder: { load: async () => null, subscribe: () => () => undefined } }));
jest.mock("../src/ads/sdk", () => ({
  adsManager: { subscribe: () => () => undefined, get: () => mockAds, start: async () => { mockStart(); } },
  bannerParts: () => {
    if (mockBanner.broken) throw new Error("native module missing");
    const { Text } = jest.requireActual("react-native");
    return { size: "INLINE", BannerAd: (p: Record<string, () => void>) => { mockBanner.props = p; return <Text testID="fake-banner" />; } };
  },
}));
/* eslint-disable @typescript-eslint/no-require-imports */
const { AdBanner } = require("../src/components/AdBanner");
const { HouseScreen } = require("../src/components/HouseAd");
const { houseScreen } = require("../src/ads/house");
const { plusPrice } = require("../src/lib/plusPrice");
const { setLocaleForTests } = require("../src/i18n");
/* eslint-enable @typescript-eslint/no-require-imports */

const go = jest.fn(), nav = { navigate: go, isFocused: () => true, addListener: () => () => undefined };
const inside = (what: React.ReactNode) => (
  <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
    <NavigationContainerRefContext.Provider value={nav as never}><NavigationContext.Provider value={nav as never}>{what}</NavigationContext.Provider></NavigationContainerRefContext.Provider>
  </SafeAreaProvider>
);
const show = async (place = "hq") => { const view = render(inside(<AdBanner placement={place} />)); await act(async () => {}); return view; };
beforeEach(() => {
  Object.assign(mockState, { profile: { is_elite: false }, online: true, timer: { elapsed: 0, started: null }, owner: "owner-a" });
  Object.assign(mockAds, { phase: "idle", canRequestAds: false });
  Object.assign(mockBanner, { props: null, broken: false });
  for (const k of Object.keys(mockFlags)) delete mockFlags[k];
  mockFlags["ads.android"] = true;
  mockStart.mockClear(); go.mockClear(); plusPrice.read(null); setLocaleForTests("fr");
});

test.each([["13 and 14", declaredTeen], ["an age not said", undeclared]])("%s: the card at each place of a banner, and Google is never started", async (_who, hold) => {
  hold("owner-a");
  for (const place of ["hq", "journal", "stats"]) {
    const view = await show(place);
    expect(screen.getByTestId(`house-${place}`)).toBeTruthy();
    expect(screen.getByText("Publicité")).toBeTruthy();
    expect(screen.getByText("TITAN+ : aucune publicité")).toBeTruthy();
    expect(screen.getByText("Avant 18 ans, il faut l’accord d’un parent.")).toBeTruthy();
    expect(screen.queryByText(/€|\d,\d/)).toBeNull(); // the store has not said its price
    expect(screen.queryByTestId("fake-banner")).toBeNull();
    view.unmount();
  }
  expect(mockStart).not.toHaveBeenCalled();
});

test("the card opens the offer and has no cross: a banner of Google has none either", async () => {
  declaredTeen("owner-a");
  await show("hq");
  fireEvent.press(screen.getByTestId("house-hq"));
  expect(go).toHaveBeenCalledWith("TitanPlus");
  expect(screen.getAllByRole("button")).toHaveLength(1);
  expect(screen.queryByLabelText("Fermer la publicité")).toBeNull();
});

test("the price is the one the store gave, in its currency; none is written before, after a refusal, or in another language", async () => {
  declaredTeen("owner-a");
  plusPrice.read("CHF 5.00 / mois");
  let view = await show("hq");
  expect(screen.getByText("CHF 5.00 / mois")).toBeTruthy();
  view.unmount();
  setLocaleForTests("de"); // the period was written in French
  view = await show("hq");
  expect(screen.queryByTestId("house-hq-prix")).toBeNull();
  view.unmount();
  setLocaleForTests("fr");
  plusPrice.read(undefined); // TITAN+ is not sold here
  await show("hq");
  expect(screen.queryByTestId("house-hq-prix")).toBeNull();
});

test("15 or more: Google first; the card comes when it has no ad, was refused, broke, or never answers", async () => {
  declaredAdult("owner-a");
  let view = await show();
  expect(screen.queryByTestId("house-hq")).toBeNull(); // Google has not answered yet
  view.unmount();
  Object.assign(mockAds, { phase: "ready", canRequestAds: true });
  view = await show();
  expect(screen.getByTestId("fake-banner")).toBeTruthy();
  expect(screen.queryByTestId("house-hq")).toBeNull();
  act(() => mockBanner.props!.onAdFailedToLoad!());
  expect(screen.queryByTestId("fake-banner")).toBeNull();
  expect(screen.getByTestId("house-hq")).toBeTruthy();
  view.unmount();
  for (const phase of ["denied", "unasked", "error"]) {
    Object.assign(mockAds, { phase, canRequestAds: false });
    view = await show();
    expect(screen.getByTestId("house-hq")).toBeTruthy();
    view.unmount();
  }
  Object.assign(mockAds, { phase: "ready", canRequestAds: true });
  mockBanner.broken = true;
  view = await show();
  expect(screen.getByTestId("house-hq")).toBeTruthy();
  view.unmount();
  mockBanner.broken = false;
});

test("15 or more: Google does not answer within six seconds, the card takes the place", async () => {
  declaredAdult("owner-a");
  Object.assign(mockAds, { phase: "ready", canRequestAds: true });
  jest.useFakeTimers();
  try {
    await show("stats");
    expect(screen.getByTestId("fake-banner")).toBeTruthy();
    act(() => { jest.advanceTimersByTime(6100); });
    expect(screen.getByTestId("house-stats")).toBeTruthy();
  } finally { jest.useRealTimers(); }
});

test.each([
  ["TITAN+", () => { mockState.profile = { is_elite: true }; }],
  ["rights not read yet", () => { mockState.profile = undefined; }],
  ["offline", () => { mockState.online = false; }],
  ["a session under way", () => { mockState.timer = { elapsed: 0, started: Date.now() }; }],
  ["the switch of the ads closed", () => { mockFlags["ads.android"] = false; }],
  ["a visitor without an account", () => visitor("owner-a")],
])("no card: %s", async (_label, arrange) => {
  declaredTeen("owner-a");
  arrange();
  await show();
  expect(screen.queryByTestId("house-hq")).toBeNull();
  expect(mockStart).not.toHaveBeenCalled();
});

test("the full screen: said to be an ad, closed by the cross, the button or the back gesture, and gone with its account", async () => {
  mockState.owner = null;
  const view = render(inside(<HouseScreen />)); // mounted before anybody is signed in
  expect(screen.queryByTestId("house-screen")).toBeNull();
  mockState.owner = "owner-a";
  view.rerender(inside(<HouseScreen />));
  for (const leave of ["house-screen-close", "house-screen-leave"]) {
    act(() => { expect(houseScreen.show("owner-a")).toBe(true); });
    expect(screen.getByText("Publicité")).toBeTruthy();
    expect(screen.queryByTestId("house-screen-prix")).toBeNull();
    fireEvent.press(screen.getByTestId(leave));
    expect(screen.queryByTestId("house-screen")).toBeNull();
  }
  plusPrice.read("4,99 € / mois");
  act(() => { houseScreen.show("owner-a"); });
  expect(screen.getByTestId("house-screen-prix")).toHaveTextContent("4,99 € / mois");
  fireEvent.press(screen.getByTestId("house-screen-open"));
  expect(go).toHaveBeenCalledWith("TitanPlus");
  expect(screen.queryByTestId("house-screen")).toBeNull();
  act(() => { houseScreen.show("owner-a"); });
  mockState.owner = "owner-b";
  view.rerender(inside(<HouseScreen />));
  expect(screen.queryByTestId("house-screen")).toBeNull();
  view.unmount();
  expect(houseScreen.show("owner-a")).toBe(false);
});
