// V2.1 / C1 (docs/IOS_ARCHITECTURE_C1.md): the Google Mobile Ads SDK is NOT linked into the iOS app. Ads are deferred on iOS (parent
// V2.1 tab), and the iOS SDK aborts at launch without a GADApplicationIdentifier, which TITAN does not have (no iOS AdMob app exists).
// Android is untouched: this only removes the iOS pod. The JS side never loads the module off Android (src/ads/useAds.ts).
module.exports = {
  dependencies: {
    "react-native-google-mobile-ads": { platforms: { ios: null } },
  },
};
