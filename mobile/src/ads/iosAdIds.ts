/* E3 — AdMob on iPhone (owner decision of 8 December 2026). Five placements, never a permanent banner, never an ad at launch.
   Nothing here is a secret (ad unit ids are public by design), but nothing is guessed either: the names below are the AdMob NAMES of
   the owner's units, not identifiers. Three modes, chosen at build time:
   - default: the iOS app carries NO advertising SDK at all (the pod is not even linked, react-native.config.js);
   - EXPO_PUBLIC_TITAN_IOS_ADS=test: Google's documented TEST units only (safe to tap, no revenue, no policy risk);
   - EXPO_PUBLIC_TITAN_IOS_ADS=live: the owner's real iOS units, from mobile/config/ios-admob.json (or one variable each); never in a
     development build.
     A unit whose variable is missing or malformed is simply never requested (the other placements keep working).
   Android ids (adIds.ts) are never reused on iOS: a live value equal to an Android unit or to a test unit is refused. */
import { Platform } from "react-native";
import { ADS_BUILD, LIVE_UNITS, TEST_UNITS } from "./adIds";

export type IosAdUnit = "dashboardBanner" | "statisticsBanner" | "feedNative" | "dashboardNative" | "rewardedRpg";
/** The screens that may host one ad, at most, per window. */
export type IosAdScreen = "dashboard" | "statistics" | "feed";

/** The owner's AdMob unit names (documentation and logs only). */
export const IOS_UNIT_NAMES: Record<IosAdUnit, string> = {
  dashboardBanner: "TITAN_iOS_Banner_Dashboard",
  statisticsBanner: "TITAN_iOS_Banner_Statistics",
  feedNative: "TITAN_iOS_Native_Feed",
  dashboardNative: "TITAN_iOS_Native_Dashboard",
  rewardedRpg: "TITAN_iOS_Rewarded_RPG",
};
export const IOS_UNIT_FORMAT: Record<IosAdUnit, "banner" | "native" | "rewarded"> = {
  dashboardBanner: "banner", statisticsBanner: "banner", feedNative: "native", dashboardNative: "native", rewardedRpg: "rewarded",
};

/** Google's documented iOS demo units and sample app id (https://developers.google.com/admob/ios/test-ads and /quick-start, read 8 Dec 2026). */
export const IOS_TEST_UNITS = { banner: "ca-app-pub-3940256099942544/2435281174", native: "ca-app-pub-3940256099942544/3986624511", rewarded: "ca-app-pub-3940256099942544/1712485313" } as const;
export const IOS_TEST_APP_ID = "ca-app-pub-3940256099942544~1458002511";

const RAW_MODE = process.env.EXPO_PUBLIC_TITAN_IOS_ADS;
const DEV = typeof __DEV__ !== "undefined" && __DEV__;
/** "live" silently becomes "test" in a development build: a real unit is never requested from a debug session. */
export const IOS_ADS_MODE: "off" | "test" | "live" = Platform.OS !== "ios" ? "off" : RAW_MODE === "live" ? (DEV ? "test" : "live") : RAW_MODE === "test" ? "test" : "off";
export const IOS_ADS_BUILD = IOS_ADS_MODE !== "off";
/** True when THIS app shows ads, whatever the phone: what the app says about itself ("free, with ads" or "free, no ads") reads it. */
export const SHOWS_ADS = ADS_BUILD || (Platform.OS === "ios" && IOS_ADS_BUILD);

const UNIT = /^ca-app-pub-\d{16}\/\d{10}$/;
const FORBIDDEN = new Set<string>([...Object.values(LIVE_UNITS), ...Object.values(TEST_UNITS), ...Object.values(IOS_TEST_UNITS)]);
/** A live unit id as the owner typed it in the build environment, or null when absent, malformed, an Android unit or a test unit. */
export const validLiveUnit = (value: string | undefined): string | null => (value && UNIT.test(value) && !FORBIDDEN.has(value) ? value : null);

/* The owner fills mobile/config/ios-admob.json once (npm run ios:ads:check validates it). A build variable, when set, wins over it.
   One literal `process.env.EXPO_PUBLIC_…` per unit: Expo only inlines variables that are read by their full name. */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const FILE = (require("../../config/ios-admob.json") as { units?: Partial<Record<string, string>> }).units ?? {};
const pick = (variable: string | undefined, unit: IosAdUnit) => validLiveUnit(variable || FILE[IOS_UNIT_NAMES[unit]] || undefined);
const LIVE: Record<IosAdUnit, string | null> = {
  dashboardBanner: pick(process.env.EXPO_PUBLIC_TITAN_IOS_AD_BANNER_DASHBOARD, "dashboardBanner"),
  statisticsBanner: pick(process.env.EXPO_PUBLIC_TITAN_IOS_AD_BANNER_STATISTICS, "statisticsBanner"),
  feedNative: pick(process.env.EXPO_PUBLIC_TITAN_IOS_AD_NATIVE_FEED, "feedNative"),
  dashboardNative: pick(process.env.EXPO_PUBLIC_TITAN_IOS_AD_NATIVE_DASHBOARD, "dashboardNative"),
  rewardedRpg: pick(process.env.EXPO_PUBLIC_TITAN_IOS_AD_REWARDED_RPG, "rewardedRpg"),
};
/** Tests and the build check only: the live ids this build would request. */
export const _liveUnitsForTests = () => ({ ...LIVE });

/** The unit id to request for a placement, or null: off, or live without a valid id for this placement (then nothing is requested). */
export function iosUnitId(unit: IosAdUnit, mode: "off" | "test" | "live" = IOS_ADS_MODE, live: Record<IosAdUnit, string | null> = LIVE): string | null {
  if (mode === "off") return null;
  return mode === "test" ? IOS_TEST_UNITS[IOS_UNIT_FORMAT[unit]] : live[unit];
}

/** Server switches (public.titan_feature_flags_v1, titan-app.fr/admin › Drapeaux): absent, false, unreadable or offline = closed.
    They are the kill switch: closing one stops new requests within minutes, without a new build or an App Review.
    - ads.ios: every advertising surface of the iPhone app (and Google's consent form);
    - ads.ios.rewarded: the optional rewarded ad of the Atelier, on top of ads.ios. */
export const IOS_ADS_FLAG = "ads.ios";
export const IOS_REWARDED_FLAG = "ads.ios.rewarded";
