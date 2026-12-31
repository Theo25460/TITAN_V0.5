/* E3 — the occasional ad of the iPhone app, end to end on a simulated clock and a fake SDK: arrival on a compatible screen, one ad
   per 210 s window for the whole app, never for a right without ads or during a session, no fill, banner visibility window,
   leaving the screen. No native code, no network, Google's test units only. */
import { act, render, screen } from "@testing-library/react-native";
import { Text, View } from "react-native";

process.env.EXPO_PUBLIC_TITAN_IOS_ADS = "test";
let mockContext: Record<string, unknown>;
const mockLoadNative = jest.fn();
const mockBannerProps: Record<string, unknown>[] = [];
// A screen's focus, as the navigator gives it: a context here, so a change re-renders the (memoised) slot like the real hook does.
jest.mock("@react-navigation/native", () => {
  const React = require("react"); // eslint-disable-line @typescript-eslint/no-require-imports
  const Focus = React.createContext(false);
  return { ...jest.requireActual("@react-navigation/native"), __Focus: Focus, useIsFocused: () => React.useContext(Focus) };
});
// The advertising context, reactive like the real hook (profile, consent, session…): setContext() re-renders the slots that read it.
const mockContextListeners = new Set<() => void>();
const setContext = (next: Record<string, unknown>) => { mockContext = next; mockContextListeners.forEach((l) => l()); };
jest.mock("../src/ads/useAds", () => {
  const React = require("react"); // eslint-disable-line @typescript-eslint/no-require-imports
  return {
    useAdsStart: () => undefined,
    useAdContext: () => React.useSyncExternalStore((l: () => void) => { mockContextListeners.add(l); return () => mockContextListeners.delete(l); }, () => mockContext),
  };
});
jest.mock("../src/ads/sdk", () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const { View: V } = require("react-native");
  return {
    loadIosNative: (unitId: string) => mockLoadNative(unitId),
    iosBannerParts: () => ({ BannerAd: (props: Record<string, unknown>) => { mockBannerProps.push(props); return <V testID="banner-view" />; }, size: "INLINE", request: { requestNonPersonalizedAdsOnly: true } }),
  };
});

/* eslint-disable @typescript-eslint/no-require-imports */
const { IosAdSlot, _resetIosAdSlotsForTests } = require("../src/components/IosAdSlot");
const { iosCadence } = require("../src/ads/iosCadence");
const { IOS_TEST_UNITS } = require("../src/ads/iosAdIds");
const { __Focus: FocusContext } = require("@react-navigation/native");
/* eslint-enable @typescript-eslint/no-require-imports */

const free = { enabled: true, interstitial: false, now: 0, premium: false, profileKnown: true, adsAge: true, houseAge: false, googleOut: false, sells: false, consent: true, sdkReady: true, online: true, sessionActive: false, busy: false };
function native(over: Record<string, unknown> = {}) {
  const listeners: (() => void)[] = [];
  const Part = ({ children }: { children?: React.ReactNode }) => <View>{children}</View>;
  const handle = {
    ad: { headline: "Chaussures de trail", body: "Livraison rapide.", callToAction: "Voir", advertiser: "Marque", icon: null, mediaContent: null, ...over },
    parts: { NativeAdView: ({ children, testID }: { children?: React.ReactNode; testID?: string }) => <View testID={testID}>{children}</View>, NativeAsset: Part, NativeMediaView: () => <View testID="media" />, types: { ICON: "icon", HEADLINE: "headline", ADVERTISER: "advertiser", BODY: "body", CALL_TO_ACTION: "callToAction" } },
    onImpression: (l: () => void) => { listeners.push(l); return () => undefined; },
    destroy: jest.fn(),
  };
  return { handle, impress: () => listeners.forEach((l) => l()) };
}
/** The three compatible screens, one focused (the real navigator keeps unfocused screens mounted). */
function Screens({ on }: { on: string }) {
  return (
    <>
      {(["dashboard", "statistics", "feed"] as const).map((s) => (
        <FocusContext.Provider key={s} value={on === s}>
          <IosAdSlot screen={s} />
        </FocusContext.Provider>
      ))}
      <Text>contenu</Text>
    </>
  );
}
const flush = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const advance = async (s: number) => { await act(async () => { jest.advanceTimersByTime(s * 1000); }); };

beforeEach(() => {
  jest.useFakeTimers();
  mockContext = { ...free };
  mockLoadNative.mockReset();
  mockBannerProps.length = 0;
  _resetIosAdSlotsForTests();
  iosCadence.reset();
  iosCadence.resume();
});
afterEach(() => { jest.useRealTimers(); });

test("nothing is requested or drawn before 210 s of active use, whatever the screens visited", async () => {
  const view = render(<Screens on="dashboard" />);
  await advance(100);
  view.rerender(<Screens on="statistics" />);
  await advance(100);
  view.rerender(<Screens on="feed" />);
  await advance(9); // 209 s
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(mockLoadNative).not.toHaveBeenCalled();
  expect(mockBannerProps).toHaveLength(0);
  expect(screen.queryByText("Publicité")).toBeNull();
});

test("the window opening does not pop an ad onto the screen being read: the next arrival on a compatible screen does", async () => {
  const ad = native();
  mockLoadNative.mockResolvedValue(ad.handle);
  const view = render(<Screens on="dashboard" />);
  await advance(400); // far beyond the window, without navigating
  await flush();
  expect(mockLoadNative).not.toHaveBeenCalled();
  view.rerender(<Screens on="feed" />); // the athlete opens the activity feed
  await flush();
  expect(mockLoadNative).toHaveBeenCalledTimes(1);
  expect(mockLoadNative).toHaveBeenCalledWith(IOS_TEST_UNITS.native);
  expect(screen.getByTestId("ios-ad-feed")).toBeTruthy();
  expect(screen.getByText("Publicité")).toBeTruthy(); // the ad is labelled as an ad
  expect(screen.getByText("Chaussures de trail")).toBeTruthy();
  expect(screen.getByText("Voir")).toBeTruthy();
  expect(screen.queryByTestId("media")).toBeNull(); // image-only ad: compact card
});

test("one ad per window for the whole app: after an impression no other screen asks, until 210 s later", async () => {
  const ad = native();
  mockLoadNative.mockResolvedValue(ad.handle);
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(mockLoadNative).toHaveBeenCalledTimes(1);
  act(() => ad.impress());
  for (const next of ["statistics", "feed", "dashboard", "statistics", "feed"]) {
    view.rerender(<Screens on={next} />);
    await advance(10);
  }
  expect(mockLoadNative).toHaveBeenCalledTimes(1);
  expect(mockBannerProps).toHaveLength(0);
  expect(ad.handle.destroy).toHaveBeenCalledTimes(1); // the card left with its screen
  await advance(160); // 210 s after the impression
  view.rerender(<Screens on="statistics" />);
  await flush();
  expect(mockBannerProps.length).toBeGreaterThan(0);
  expect(mockBannerProps[0]).toMatchObject({ unitId: IOS_TEST_UNITS.banner, requestOptions: { requestNonPersonalizedAdsOnly: true } });
});

test("no request at all for an account without ads, unknown rights, no consent, a session in progress, offline or a closed switch", async () => {
  for (const blocked of [{ premium: true }, { profileKnown: false }, { adsAge: false }, { consent: false }, { sdkReady: false }, { sessionActive: true }, { online: false }, { enabled: false }]) {
    mockContext = { ...free, ...blocked };
    iosCadence.reset();
    iosCadence.resume();
    const view = render(<Screens on="statistics" />);
    await advance(300);
    view.rerender(<Screens on="dashboard" />);
    await flush();
    view.rerender(<Screens on="feed" />);
    await flush();
    expect(mockLoadNative).not.toHaveBeenCalled();
    expect(mockBannerProps).toHaveLength(0);
    view.unmount();
  }
});

test("a right acquired while an ad is on screen removes it at once", async () => {
  const ad = native();
  mockLoadNative.mockResolvedValue(ad.handle);
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="feed" />);
  await flush();
  expect(screen.getByTestId("ios-ad-feed")).toBeTruthy();
  act(() => setContext({ ...free, premium: true })); // TITAN+ bought or restored
  await flush();
  expect(screen.queryByTestId("ios-ad-feed")).toBeNull();
  expect(ad.handle.destroy).toHaveBeenCalled();
});

test("no fill: the space collapses, nothing is retried in a loop, and the dashboard's next opportunity tries its banner", async () => {
  mockLoadNative.mockRejectedValue(new Error("no fill"));
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(mockLoadNative).toHaveBeenCalledTimes(1);
  expect(screen.queryByTestId("ios-ad-dashboard")).toBeNull();
  expect(screen.queryByTestId("ios-ad-dashboard-loading", { includeHiddenElements: true })).toBeNull();
  for (const next of ["feed", "dashboard", "feed", "dashboard"]) { // fast navigation right after a failure
    view.rerender(<Screens on={next} />);
    await advance(5);
  }
  expect(mockLoadNative).toHaveBeenCalledTimes(1);
  await advance(45); // the 60 s back-off has passed
  view.rerender(<Screens on="feed" />);
  await flush();
  view.rerender(<Screens on="dashboard" />);
  await flush();
  // the feed took the opportunity first (native again); the dashboard, later, uses its banner
  expect(mockLoadNative).toHaveBeenCalledTimes(2);
});

test("a banner shows once, leaves after its visibility window, keeps its place until the screen is left, and never refreshes", async () => {
  const view = render(<Screens on="dashboard" />);
  await advance(210);
  view.rerender(<Screens on="statistics" />);
  await flush();
  expect(screen.getByTestId("ios-ad-statistics")).toBeTruthy();
  const props = mockBannerProps.at(-1) as { onAdLoaded: (d: { height: number }) => void };
  act(() => props.onAdLoaded({ height: 64 }));
  expect(iosCadence.activeMs()).toBe(0); // the window restarted at the display
  await advance(24);
  expect(screen.getByTestId("banner-view")).toBeTruthy();
  await advance(1); // 25 s
  expect(screen.queryByTestId("banner-view")).toBeNull();
  expect(screen.getByTestId("ios-ad-statistics-ended", { includeHiddenElements: true })).toBeTruthy(); // same place, empty: nothing moved
  const requests = mockBannerProps.length;
  await advance(120);
  expect(mockBannerProps.length).toBe(requests); // no new banner while the athlete stays
  view.rerender(<Screens on="feed" />);
  await flush();
  expect(screen.queryByTestId("ios-ad-statistics-ended", { includeHiddenElements: true })).toBeNull();
});

test("a video ad gets its media view; a banner that fails to load collapses", async () => {
  const ad = native({ mediaContent: { hasVideoContent: true, aspectRatio: 1.78 } });
  mockLoadNative.mockResolvedValue(ad.handle);
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="feed" />);
  await flush();
  expect(screen.getByTestId("media")).toBeTruthy();
  act(() => ad.impress());
  view.rerender(<Screens on="dashboard" />);
  await advance(210);
  view.rerender(<Screens on="statistics" />);
  await flush();
  const props = mockBannerProps.at(-1) as { onAdFailedToLoad: () => void };
  act(() => props.onAdFailedToLoad());
  expect(screen.queryByTestId("ios-ad-statistics")).toBeNull();
});

/* Owner decision of 31 December 2026: the card of TITAN+, at the pace of the ads of Google. */
const young = { ...free, sells: true, adsAge: false, houseAge: true, consent: false, sdkReady: false };
test("13-14 or an age not said: our card, one per window, and nothing asked to Google", async () => {
  mockContext = { ...young };
  const view = render(<Screens on="dashboard" />);
  await flush();
  expect(screen.queryByTestId("house-dashboard")).toBeNull();
  await advance(210);
  expect(screen.queryByTestId("house-dashboard")).toBeNull(); // it never pops onto the screen being read
  view.rerender(<Screens on="statistics" />);
  await flush();
  expect(screen.getByTestId("house-statistics")).toBeTruthy();
  view.rerender(<Screens on="dashboard" />);
  await advance(100);
  view.rerender(<Screens on="feed" />);
  await flush();
  for (const s of ["dashboard", "statistics", "feed"]) expect(screen.queryByTestId(`house-${s}`)).toBeNull(); // the same window
  expect(mockLoadNative).not.toHaveBeenCalled();
  expect(mockBannerProps).toHaveLength(0);
});

test("our card leaves at once with TITAN+, and comes back with the next window", async () => {
  mockContext = { ...young };
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(screen.getByTestId("house-dashboard")).toBeTruthy();
  act(() => setContext({ ...young, premium: true }));
  expect(screen.queryByTestId("house-dashboard")).toBeNull();
  act(() => setContext({ ...young }));
  view.rerender(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(screen.getByTestId("house-dashboard")).toBeTruthy();
});

test("15 or more: Google first; without an ad from it, our card takes the same window", async () => {
  mockContext = { ...free, sells: true };
  mockLoadNative.mockRejectedValue(new Error("no fill"));
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(mockLoadNative).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId("house-dashboard")).toBeTruthy();
  await advance(10); // the time to load runs out after the answer: nothing changes
  expect(screen.getByTestId("house-dashboard")).toBeTruthy();
  view.rerender(<Screens on="feed" />);
  await advance(210);
  view.rerender(<Screens on="statistics" />);
  await flush();
  expect(screen.queryByTestId("house-statistics")).toBeNull();
  await advance(7); // the banner never answered
  expect(screen.getByTestId("house-statistics")).toBeTruthy();
});

test.each([["offline", { online: false }], ["a session", { sessionActive: true }], ["TITAN+", { premium: true }], ["the switch closed", { enabled: false }], ["a build that sells nothing", { sells: false }], ["a visitor", { houseAge: false }]])("no card of ours: %s", async (_label, over) => {
  mockContext = { ...young, ...over };
  const view = render(<Screens on="statistics" />);
  await advance(210);
  view.rerender(<Screens on="dashboard" />);
  await flush();
  expect(screen.queryByTestId("house-dashboard")).toBeNull();
});

test("an ad of Google that comes late never takes the place of our card under the finger", async () => {
  mockContext = { ...free, sells: true };
  const n = native();
  let late: (h: unknown) => void = () => undefined;
  mockLoadNative.mockReturnValue(new Promise((r) => { late = r; }));
  const shown = render(<Screens on="" />);
  await advance(210);
  shown.rerender(<Screens on="dashboard" />);
  await flush();
  await advance(6); // the time to load ran out
  expect(screen.getByTestId("house-dashboard")).toBeTruthy();
  await act(async () => { late(n.handle); });
  await flush();
  expect(screen.getByTestId("house-dashboard")).toBeTruthy();
  expect(n.handle.destroy).toHaveBeenCalled();
});
