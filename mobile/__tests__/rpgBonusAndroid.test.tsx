/* The rewarded ad on Android: the iPhone card and the server's rule, behind its own switch. It opens no other ad, waits for the button before
   Google's form, is never personalised, and exists only from the Monday of the village. No network, no real unit. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { declaredAdult, declaredTeen, undeclared } from "../test-fixtures/accords";

process.env.EXPO_PUBLIC_TITAN_ADS = "1";
// eslint-disable-next-line @typescript-eslint/no-require-imports
require("react-native").Platform.OS = "android";
const mockFlags: Record<string, boolean> = {};
const mockProfile = { data: { is_elite: false } };
const mockState = { phase: "idle", canRequestAds: false, privacyOptions: false, teen: false };
let mockAnswer = { phase: "ready", canRequestAds: true };
const mockStart = jest.fn(), mockHeard = new Set<() => void>(), mockCreated: { unitId: string; userId: string; on: Record<string, () => void> }[] = [];
let mockStatus: Record<string, unknown>;
jest.mock("../src/data/flags", () => ({ useServerFlag: (key: string, enabled = true) => enabled && mockFlags[key] === true }));
jest.mock("../src/data/auth", () => ({ useOwner: () => "owner-a", useAuth: () => ({ owner: "owner-a" }) }));
jest.mock("../src/data/hooks", () => ({ useProfile: () => mockProfile }));
jest.mock("../src/data/drafts", () => ({ useDrafts: () => ({ ready: true, timer: { elapsed: 0, started: null } }) }));
jest.mock("../src/lib/network", () => ({ useOnline: () => true }));
jest.mock("../src/lib/useGpsRecording", () => ({ useGpsRecording: () => ({ rec: null }) }));
jest.mock("../src/data/village", () => ({ useVillageOuvert: () => true, relireVillage: async () => undefined }));
jest.mock("../src/ui/Message", () => ({ useMessage: () => () => undefined }));
jest.mock("../src/data/api", () => ({ ownerRpc: async () => mockStatus }));
jest.mock("../src/ads/sdk", () => ({
  adsManager: {
    get: () => mockState,
    subscribe: (l: () => void) => { mockHeard.add(l); return () => mockHeard.delete(l); },
    start: async (teen = false) => { mockStart(teen); Object.assign(mockState, mockAnswer, { teen }); mockHeard.forEach((l) => l()); return mockState; },
  },
  createRewarded: (unitId: string, userId: string) => {
    const on: Record<string, () => void> = {}, hear = (k: string) => (l: () => void) => { on[k] = l; return () => undefined; };
    mockCreated.push({ unitId, userId, on });
    return { load: () => undefined, show: async () => undefined, onLoaded: hear("loaded"), onEarned: hear("earned"), onClosed: hear("closed"), onError: hear("error") };
  },
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const { RpgBonusCard } = require("../src/components/RpgBonusCard");
const { queryClient } = require("../src/data/queryClient");
const { androidRewardedUnit, ANDROID_TEST_REWARDED, validAndroidRewarded } = require("../src/ads/rewarded");
const { LIVE_UNITS, TEST_UNITS } = require("../src/ads/adIds");
const IOS = require("../config/ios-admob.json");
/* eslint-enable @typescript-eslint/no-require-imports */

const status = (over: Record<string, unknown> = {}) => ({ today: 0, dailyMax: 1, left: 1, bonusCredits: 12, lastAt: null, lastCredits: null, lastOutcome: null, coins: true, direct: false, ready: true, week: 25, ...over });
const show = () => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}><RpgBonusCard confirmTries={3} confirmEveryMs={5} /></QueryClientProvider>);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 20)); });

beforeEach(async () => {
  for (const k of Object.keys(mockFlags)) delete mockFlags[k];
  mockFlags["ads.android.rewarded"] = true;
  Object.assign(mockState, { phase: "idle", canRequestAds: false, teen: false });
  mockAnswer = { phase: "ready", canRequestAds: true };
  mockProfile.data = { is_elite: false };
  mockStatus = status();
  mockCreated.length = 0;
  mockStart.mockReset();
  queryClient.clear();
  await declaredAdult("owner-a");
});

test.each([
  ["its switch is closed", () => { mockFlags["ads.android.rewarded"] = false; }],
  ["only the other ads are open", () => { mockFlags["ads.android.rewarded"] = false; mockFlags["ads.android"] = true; mockFlags["ads.ios.rewarded"] = true; }],
  ["the Monday has not come", () => { mockStatus = { today: 0, dailyMax: 3, left: 3, bonusCredits: 25, lastAt: null, lastCredits: null, lastOutcome: null }; }],
  ["the day's coins are taken, on any phone", () => { mockStatus = status({ today: 1, left: 0, ready: false }); }],
  ["no age, or less than 15, was declared", () => undeclared("owner-a")],
  ["the person refused Google's form", () => { Object.assign(mockState, { phase: "denied" }); }],
])("no card when %s", async (_why, arrange) => {
  await arrange();
  show();
  await settle();
  expect(screen.queryByTestId("rpg-bonus-card")).toBeNull();
  expect(mockStart).not.toHaveBeenCalled();
});

test("Google's form waits for the button; the ad watched, the server pays and the card leaves", async () => {
  show();
  fireEvent.press(await screen.findByTestId("rpg-bonus-watch"));
  await waitFor(() => expect(mockCreated).toHaveLength(1));
  expect(mockStart).toHaveBeenCalledTimes(1);
  expect(mockCreated[0]).toMatchObject({ unitId: ANDROID_TEST_REWARDED, userId: "owner-a" });
  const { on } = mockCreated[0]!;
  await act(async () => { on.loaded!(); on.earned!(); on.closed!(); });
  mockStatus = status({ today: 1, left: 0, ready: false, lastAt: "2027-01-04T10:00:00Z", lastCredits: 12, lastOutcome: "granted" });
  expect(await screen.findByText("12 pièces de plus.")).toBeTruthy();
  await waitFor(() => expect(screen.queryByTestId("rpg-bonus-watch")).toBeNull());
});

test("a refusal asks for no ad, and is not asked again", async () => {
  mockAnswer = { phase: "denied", canRequestAds: false };
  show();
  fireEvent.press(await screen.findByTestId("rpg-bonus-watch"));
  expect(await screen.findByTestId("rpg-bonus-note")).toBeTruthy();
  expect(mockCreated).toHaveLength(0);
  expect(screen.queryByTestId("rpg-bonus-watch")).toBeNull();
});

test("Google's test unit until the owner's exists; a wrong one is never asked for", () => {
  const compte = LIVE_UNITS.hq.split("/")[0];
  expect(androidRewardedUnit(false, `${compte}/1234567890`)).toBe(ANDROID_TEST_REWARDED);
  expect(androidRewardedUnit(true, `${compte}/1234567890`)).toBe(`${compte}/1234567890`);
  for (const bad of [undefined, "", "TITAN_Android_Rewarded", `${compte}~1234567890`, "ca-app-pub-1234567890123456/1234567890", ANDROID_TEST_REWARDED, TEST_UNITS.banner, ...Object.values(LIVE_UNITS), ...Object.values(IOS.units)]) expect(validAndroidRewarded(bad)).toBeNull();
});

test("the request is never personalised, on either phone", () => {
  const code = jest.requireActual("fs").readFileSync(require.resolve("../src/ads/sdk"), "utf8") as string;
  expect(code).toMatch(/RewardedAd\.createForAdRequest\(unitId, \{ \.\.\.IOS_REQUEST,/);
  expect(code).toMatch(/IOS_REQUEST = \{ requestNonPersonalizedAdsOnly: true \}/);
});

test("13 and 14: no card while « ads.teens » is closed, an ad or nothing once it is open, and Google is set for this age", async () => {
  declaredTeen("owner-a", true);
  const closed = show();
  await settle();
  expect(screen.queryByTestId("rpg-bonus-card")).toBeNull();
  closed.unmount();
  mockFlags["ads.teens"] = true;
  Object.assign(mockState, { phase: "ready", canRequestAds: true, teen: false }); // set for the account before
  mockAnswer = { phase: "denied", canRequestAds: false };
  declaredTeen("owner-a"); // no parent answered: no card, nothing asked to Google
  const without = show();
  await settle();
  expect(screen.queryByTestId("rpg-bonus-card")).toBeNull();
  expect(mockStart).not.toHaveBeenCalled();
  without.unmount();
  declaredTeen("owner-a", true);
  show();
  await act(async () => { fireEvent.press(await screen.findByTestId("rpg-bonus-watch")); });
  await settle();
  expect(mockStart).toHaveBeenCalledWith(true);
  expect(mockCreated).toHaveLength(0);
});
