/* What Google is really told, for each age, before its SDK starts and when the account changes (ads/sdk.ts). The native module is a fake. */
const mockTold: [string, unknown][] = [], mockAsked: unknown[] = [];
jest.mock("react-native-google-mobile-ads", () => ({
  __esModule: true,
  default: () => ({ setRequestConfiguration: async (c: unknown) => { mockTold.push(["set", c]); }, initialize: async () => { mockTold.push(["init", null]); } }),
  AdsConsent: { requestInfoUpdate: async () => undefined, getConsentInfo: async () => ({ canRequestAds: true }), loadAndShowConsentFormIfRequired: async () => ({ canRequestAds: true, status: "OBTAINED" }) },
  MaxAdContentRating: { G: "G", PG: "PG" }, AgeRestrictedTreatment: { TEEN: "teen", UNSPECIFIED: "unspecified" }, AdEventType: {},
  InterstitialAd: { createForAdRequest: (_u: string, o: unknown) => { mockAsked.push(o); return { load: () => undefined, show: async () => undefined, addAdEventListener: (_t: unknown, l: () => void) => { l; return () => undefined; } }; } },
}));
import { adsManager, sessionInterstitial } from "../src/ads/sdk";

test("each age is told before the SDK starts, again when the account changes, and an ad loaded for the one before is dropped", async () => {
  await adsManager.start(false);
  sessionInterstitial.prepare();
  await adsManager.start(true);
  sessionInterstitial.prepare();
  await adsManager.start(false);
  sessionInterstitial.prepare();
  const older = { maxAdContentRating: "PG", ageRestrictedTreatment: "unspecified" }, teen = { maxAdContentRating: "G", ageRestrictedTreatment: "teen" };
  expect(mockTold).toEqual([["set", older], ["init", null], ["set", teen], ["init", null], ["set", older], ["init", null]]);
  expect(mockAsked).toEqual([{ requestNonPersonalizedAdsOnly: false }, { requestNonPersonalizedAdsOnly: true }, { requestNonPersonalizedAdsOnly: false }]);
});
