/* What Google is really told before its SDK starts (ads/sdk.ts). Only an account of 15 or more gets there. The native module is a fake. */
const mockTold: [string, unknown][] = [], mockAsked: unknown[] = [];
jest.mock("react-native-google-mobile-ads", () => ({
  __esModule: true,
  default: () => ({ setRequestConfiguration: async (c: unknown) => { mockTold.push(["set", c]); }, initialize: async () => { mockTold.push(["init", null]); } }),
  AdsConsent: { requestInfoUpdate: async () => undefined, getConsentInfo: async () => ({ canRequestAds: true }), loadAndShowConsentFormIfRequired: async () => ({ canRequestAds: true, status: "OBTAINED" }) },
  MaxAdContentRating: { G: "G", PG: "PG" }, AgeRestrictedTreatment: { UNSPECIFIED: "unspecified" }, AdEventType: {},
  InterstitialAd: { createForAdRequest: (_u: string, o: unknown) => { mockAsked.push(o); return { load: () => undefined, show: async () => undefined, addAdEventListener: (_t: unknown, l: () => void) => { l; return () => undefined; } }; } },
}));
import { adsManager, sessionInterstitial } from "../src/ads/sdk";

test("the rating is told before the SDK starts, once, and no ad is said to be for a child", async () => {
  await adsManager.start();
  await adsManager.start();
  sessionInterstitial.prepare();
  expect(mockTold).toEqual([["set", { maxAdContentRating: "PG", ageRestrictedTreatment: "unspecified" }], ["init", null]]);
  expect(mockAsked).toEqual([{ requestNonPersonalizedAdsOnly: false }]);
  expect(sessionInterstitial.isPending()).toBe(true);
});
