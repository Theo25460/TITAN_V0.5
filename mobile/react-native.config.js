// V2.1 / C1 (docs/IOS_ARCHITECTURE_C1.md), E3 (owner decision of 8 December 2026: AdMob on iPhone).
// The Google Mobile Ads SDK is linked into the iOS app ONLY when the build is an iPhone build with ads (EXPO_PUBLIC_TITAN_IOS_ADS=test
// or live). The iOS SDK aborts at launch without a GADApplicationIdentifier, which app.config.ts writes in exactly the same builds
// (Google's sample app id in test mode, the owner's TITAN_IOS_ADMOB_APP_ID in live mode). Every other iOS build carries no advertising
// SDK at all. Android is untouched: this only decides the iOS pod. The JS side never loads the module in a build without ads.
const iosAds = process.env.EXPO_PUBLIC_TITAN_IOS_ADS === "test" || process.env.EXPO_PUBLIC_TITAN_IOS_ADS === "live";
module.exports = {
  dependencies: iosAds ? {} : { "react-native-google-mobile-ads": { platforms: { ios: null } } },
};
