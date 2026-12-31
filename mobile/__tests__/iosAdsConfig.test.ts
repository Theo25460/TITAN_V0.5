/* E3 — AdMob on iPhone: identifiers are never guessed, never Android's, and the build configuration follows the three modes. */
import { execFileSync } from "node:child_process";
import path from "node:path";
import { LIVE_UNITS, TEST_UNITS } from "../src/ads/adIds";
import { IOS_TEST_APP_ID, IOS_TEST_UNITS, IOS_UNIT_FORMAT, IOS_UNIT_NAMES, iosUnitId, validLiveUnit, type IosAdUnit } from "../src/ads/iosAdIds";

const root = path.join(__dirname, "..");
const UNITS = Object.keys(IOS_UNIT_NAMES) as IosAdUnit[];

test("the five placements are the owner's five AdMob units, by name; a name is never used as an identifier", () => {
  expect(IOS_UNIT_NAMES).toEqual({
    dashboardBanner: "TITAN_iOS_Banner_Dashboard", statisticsBanner: "TITAN_iOS_Banner_Statistics", feedNative: "TITAN_iOS_Native_Feed",
    dashboardNative: "TITAN_iOS_Native_Dashboard", rewardedRpg: "TITAN_iOS_Rewarded_RPG",
  });
  expect(IOS_UNIT_FORMAT).toEqual({ dashboardBanner: "banner", statisticsBanner: "banner", feedNative: "native", dashboardNative: "native", rewardedRpg: "rewarded" });
  for (const name of Object.values(IOS_UNIT_NAMES)) expect(validLiveUnit(name)).toBeNull();
});

test("test mode only ever asks for Google's documented iOS demo units; off asks for nothing", () => {
  expect(IOS_TEST_UNITS).toEqual({ banner: "ca-app-pub-3940256099942544/2435281174", native: "ca-app-pub-3940256099942544/3986624511", rewarded: "ca-app-pub-3940256099942544/1712485313" });
  expect(IOS_TEST_APP_ID).toBe("ca-app-pub-3940256099942544~1458002511");
  for (const u of UNITS) {
    expect(iosUnitId(u, "off")).toBeNull();
    expect(iosUnitId(u, "test")).toBe(IOS_TEST_UNITS[IOS_UNIT_FORMAT[u]]);
  }
});

test("live mode uses the owner's iOS ids only: missing, malformed, Android or test values are never requested", () => {
  const none = Object.fromEntries(UNITS.map((u) => [u, null])) as Record<IosAdUnit, string | null>;
  for (const u of UNITS) expect(iosUnitId(u, "live", none)).toBeNull();
  const real = "ca-app-pub-1234567890123456/1234567890";
  expect(validLiveUnit(real)).toBe(real);
  expect(iosUnitId("feedNative", "live", { ...none, feedNative: validLiveUnit(real) })).toBe(real);
  for (const bad of [undefined, "", "ca-app-pub-123/456", "ca-app-pub-1234567890123456~1234567890", ...Object.values(LIVE_UNITS), ...Object.values(TEST_UNITS), ...Object.values(IOS_TEST_UNITS)]) expect(validLiveUnit(bad)).toBeNull();
});

describe("build configuration", () => {
  const config = (env: Record<string, string>) => {
    const out = execFileSync(process.execPath, [require.resolve("expo/bin/cli"), "config", "--type", "public", "--json"], { cwd: root, encoding: "utf8", env: { ...process.env, EXPO_OFFLINE: "1", EXPO_PUBLIC_TITAN_IOS_ADS: "", EXPO_PUBLIC_TITAN_IOS_BILLING: "", TITAN_IOS_ADMOB_APP_ID: "", TITAN_IOS_SKADNETWORK_IDS: "", ...env }, stdio: ["ignore", "pipe", "pipe"] });
    const c = JSON.parse(out) as { plugins: unknown[]; ios: { privacyManifests: { NSPrivacyTracking: boolean; NSPrivacyCollectedDataTypes: { NSPrivacyCollectedDataType: string; NSPrivacyCollectedDataTypeTracking: boolean }[] } } };
    const ads = (c.plugins.find((p) => Array.isArray(p) && p[0] === "react-native-google-mobile-ads") as [string, Record<string, unknown>])[1];
    return { ads, privacy: c.ios.privacyManifests };
  };
  const rnConfig = (mode: string) => JSON.parse(execFileSync(process.execPath, ["-e", "process.stdout.write(JSON.stringify(require('./react-native.config.js')))"], { cwd: root, encoding: "utf8", env: { ...process.env, EXPO_PUBLIC_TITAN_IOS_ADS: mode } }));

  test("without the switch the iPhone app carries no advertising SDK, no AdMob app id and its ten own data types", () => {
    const { ads, privacy } = config({});
    expect(ads.iosAppId).toBeUndefined();
    expect(ads.skAdNetworkItems).toBeUndefined();
    expect(ads.androidAppId).toBe("ca-app-pub-8126986266950187~1902494129");
    expect(privacy.NSPrivacyCollectedDataTypes).toHaveLength(10);
    expect(rnConfig("").dependencies["react-native-google-mobile-ads"].platforms).toEqual({ ios: null });
  }, 60_000);

  test("test mode links the SDK with Google's sample app id; nothing is ever marked for tracking", () => {
    const { ads, privacy } = config({ EXPO_PUBLIC_TITAN_IOS_ADS: "test", TITAN_IOS_SKADNETWORK_IDS: "abcd1234ef.skadnetwork, not an id ,CSTR6SUWN9.skadnetwork" });
    expect(ads.iosAppId).toBe(IOS_TEST_APP_ID);
    expect(ads.skAdNetworkItems).toEqual(["cstr6suwn9.skadnetwork", "abcd1234ef.skadnetwork"]);
    expect(privacy.NSPrivacyTracking).toBe(false);
    expect(privacy.NSPrivacyCollectedDataTypes).toHaveLength(15);
    expect(privacy.NSPrivacyCollectedDataTypes.every((d) => d.NSPrivacyCollectedDataTypeTracking === false)).toBe(true);
    expect(rnConfig("test").dependencies["react-native-google-mobile-ads"]).toBeUndefined();
  }, 60_000);

  test("the release build, with ads and purchases, declares health, purchases and advertising, one entry for each kind of data", () => {
    const { privacy } = config({ EXPO_PUBLIC_TITAN_IOS_ADS: "live", EXPO_PUBLIC_TITAN_IOS_BILLING: "1" });
    const types = privacy.NSPrivacyCollectedDataTypes.map((d) => d.NSPrivacyCollectedDataType.replace("NSPrivacyCollectedDataType", ""));
    expect(types).toHaveLength(16);
    expect(new Set(types).size).toBe(16);
    for (const type of ["Health", "PurchaseHistory", "AdvertisingData", "DeviceID"]) expect(types).toContain(type);
    expect(privacy.NSPrivacyCollectedDataTypes.every((d) => d.NSPrivacyCollectedDataTypeTracking === false)).toBe(true);
  }, 60_000);

  test("live mode refuses to configure without the owner's iOS app id, with the Android one or with Google's sample", () => {
    // E5: config/ios-admob.json now holds the owner's iPhone app id, so an empty variable falls back to it; a wrong one is still refused.
    expect(config({ EXPO_PUBLIC_TITAN_IOS_ADS: "live", TITAN_IOS_ADMOB_APP_ID: "" }).ads.iosAppId).toBe("ca-app-pub-8126986266950187~1249706630");
    for (const appId of ["TITAN", "ca-app-pub-8126986266950187~1902494129", IOS_TEST_APP_ID]) {
      expect(() => config({ EXPO_PUBLIC_TITAN_IOS_ADS: "live", TITAN_IOS_ADMOB_APP_ID: appId })).toThrow(/TITAN_IOS_ADMOB_APP_ID/);
    }
    expect(config({ EXPO_PUBLIC_TITAN_IOS_ADS: "live", TITAN_IOS_ADMOB_APP_ID: "ca-app-pub-1234567890123456~1234567890" }).ads.iosAppId).toBe("ca-app-pub-1234567890123456~1234567890");
  }, 120_000);
});
