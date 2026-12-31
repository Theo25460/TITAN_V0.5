/* The rewarded ad the athlete may choose (Personnaliser): twelve coins, once a day in all, whatever the phone. The server decides and pays
   (functions/admob-ssv.mjs, titan_ad_reward_grant_v1); this file only says whether this build has one, and which ad unit it asks for.
   iPhone: iosAdIds.ts, switch ads.ios.rewarded on top of ads.ios.
   Android: its own switch, ads.android.rewarded, and that one alone. Opening it shows no banner and no other ad.
   The Android unit does not exist yet. Until the owner has created it, a build asks for Google's test unit, or for nothing at all. The day it
   exists, its id comes from the build (EXPO_PUBLIC_TITAN_AD_REWARDED): no id is written here. */
import { Platform } from "react-native";
import { ADMOB_APP_ID, ADS_BUILD, ADS_LIVE, LIVE_UNITS } from "./adIds";
import { IOS_ADS_BUILD, iosUnitId } from "./iosAdIds";

export const ANDROID_REWARDED_FLAG = "ads.android.rewarded";
/** Google's documented Android demo unit (https://developers.google.com/admob/android/test-ads, read 29 Dec 2026). */
export const ANDROID_TEST_REWARDED = "ca-app-pub-3940256099942544/5224354917";

const ANDROID = Platform.OS === "android";
export const REWARDED_BUILD = ANDROID ? ADS_BUILD : IOS_ADS_BUILD;

// eslint-disable-next-line @typescript-eslint/no-require-imports
const IOS_UNITS = Object.values((require("../../config/ios-admob.json") as { units?: Record<string, string> }).units ?? {});
/** The owner's Android unit: of the same AdMob account as the application, and neither an iPhone unit nor one that already serves elsewhere. */
export function validAndroidRewarded(value: string | undefined): string | null {
  const known: string[] = [...Object.values(LIVE_UNITS), ...IOS_UNITS];
  return value && /^ca-app-pub-\d{16}\/\d{10}$/.test(value) && value.split("/")[0] === ADMOB_APP_ID.split("~")[0] && !known.includes(value) ? value : null;
}
export const androidRewardedUnit = (live = ADS_LIVE, value = process.env.EXPO_PUBLIC_TITAN_AD_REWARDED): string | null => (live ? validAndroidRewarded(value) : ANDROID_TEST_REWARDED);

/** The unit to ask for on this phone, or null: then there is no card. */
export const rewardedUnit = (): string | null => (!REWARDED_BUILD ? null : ANDROID ? androidRewardedUnit() : iosUnitId("rewardedRpg"));
