/* E3 — placeholder completed by the AdMob iOS lot (see this file's history): whether THIS iOS build carries the advertising module. */
import { Platform } from "react-native";

export const IOS_ADS_BUILD = Platform.OS === "ios" && (process.env.EXPO_PUBLIC_TITAN_IOS_ADS === "test" || process.env.EXPO_PUBLIC_TITAN_IOS_ADS === "live");
