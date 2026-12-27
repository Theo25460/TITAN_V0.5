import type { ExpoConfig } from "expo/config";

// Play Console identity: the application created for TITAN keeps its package name. The Trusted Web Activity prototype
// used versionCode 300 on the internal track: every native build must stay strictly above it.
const PACKAGE = "fr.titanapp.app";
const MIN_VERSION_CODE = 1000;
const versionCode = Math.max(MIN_VERSION_CODE, Number.parseInt(process.env.TITAN_VERSION_CODE ?? "", 10) || MIN_VERSION_CODE);
const version = process.env.TITAN_VERSION_NAME || "1.0.0";
// R9: the distance of a Health Connect session. Off unless a person switches it on for a build, after the Play declaration and the privacy
// policy that name it (mobile/docs/SANTE_CONNECT_PLAY.md). src/lib/healthConnect.ts reads the same variable.
const HEALTH_DISTANCE = process.env.EXPO_PUBLIC_TITAN_HC_DISTANCE === "1" ? ["android.permission.health.READ_DISTANCE"] : [];

// V2.1 / C1 — iOS architecture prototype (docs/IOS_ARCHITECTURE_C1.md). The bundle identifier mirrors the Android package and stays a
// PROPOSAL until the owner registers it in an Apple Developer account (no account exists yet: nothing is signed or uploaded from here).
// The Apple Team ID is never guessed: it only comes from TITAN_APPLE_TEAM_ID, and universal links (applinks) are only declared with it,
// because the website's apple-app-site-association file must name the same team.
/* N8: the notices of the Cordée on the phone (docs/human-design-iii/PUBLICATION.md). The identifier of the Expo project that carries them; it is not a
   secret. Empty, which is the case today: the build cannot receive any, the app does not offer them, and the iPhone build asks for no push right.
   Android also needs the Firebase file of the app; its path is given at build time and the file never enters the repository. */
const EXPO_PROJECT_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(process.env.TITAN_EXPO_PROJECT_ID ?? "") ? process.env.TITAN_EXPO_PROJECT_ID! : "";
const GOOGLE_SERVICES_FILE = EXPO_PROJECT_ID ? process.env.TITAN_GOOGLE_SERVICES_FILE || "" : "";
const IOS_BUNDLE_ID = process.env.TITAN_IOS_BUNDLE_ID || PACKAGE;
const IOS_BUILD_NUMBER = String(Math.max(1, Number.parseInt(process.env.TITAN_IOS_BUILD_NUMBER ?? "", 10) || 1));
const APPLE_TEAM_ID = /^[A-Z0-9]{10}$/.test(process.env.TITAN_APPLE_TEAM_ID ?? "") ? process.env.TITAN_APPLE_TEAM_ID : undefined;

// E3 — AdMob on iPhone (owner decision of 8 December 2026). Three build modes, the same switch as src/ads/iosAdIds.ts:
//   unset : no advertising SDK in the iOS app (react-native.config.js removes the pod), nothing below is written;
//   test  : Google's sample app id (https://developers.google.com/admob/ios/quick-start) and test units only;
//   live  : the owner's own iOS AdMob app id, given by TITAN_IOS_ADMOB_APP_ID. It is never guessed and never the Android one:
//           a live build without a valid iOS app id fails HERE, at configuration time, instead of shipping an app that would
//           abort at launch or serve the wrong account.
const ANDROID_ADMOB_APP_ID = "ca-app-pub-8126986266950187~1902494129";
const IOS_ADMOB_TEST_APP_ID = "ca-app-pub-3940256099942544~1458002511";
const IOS_ADS_MODE = process.env.EXPO_PUBLIC_TITAN_IOS_ADS === "live" ? "live" : process.env.EXPO_PUBLIC_TITAN_IOS_ADS === "test" ? "test" : "off";
// The owner's identifiers live in config/ios-admob.json (npm run ios:ads:check); a build variable, when set, wins over the file.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const IOS_ADMOB_FILE = require("./config/ios-admob.json") as { appId?: string; skAdNetworkIds?: string[] };
const IOS_ADMOB_APP_ID_INPUT = process.env.TITAN_IOS_ADMOB_APP_ID || IOS_ADMOB_FILE.appId || "";
const OWNER_IOS_ADMOB_APP_ID = /^ca-app-pub-\d{16}~\d{10}$/.test(IOS_ADMOB_APP_ID_INPUT) ? IOS_ADMOB_APP_ID_INPUT : undefined;
if (IOS_ADS_MODE === "live" && (!OWNER_IOS_ADMOB_APP_ID || OWNER_IOS_ADMOB_APP_ID === ANDROID_ADMOB_APP_ID || OWNER_IOS_ADMOB_APP_ID === IOS_ADMOB_TEST_APP_ID)) {
  throw new Error("EXPO_PUBLIC_TITAN_IOS_ADS=live needs the iOS app id of TITAN in AdMob (ca-app-pub-…~…) in config/ios-admob.json or TITAN_IOS_ADMOB_APP_ID, not the Android app id nor Google's sample id. Check with: npm run ios:ads:check");
}
const IOS_ADMOB_APP_ID = IOS_ADS_MODE === "live" ? OWNER_IOS_ADMOB_APP_ID : IOS_ADS_MODE === "test" ? IOS_ADMOB_TEST_APP_ID : undefined;
// SKAdNetwork: Google's own identifier is always declared with ads; the buyers' identifiers Google lists
// (https://developers.google.com/admob/ios/quick-start, "Update your Info.plist") are pasted by the owner into
// TITAN_IOS_SKADNETWORK_IDS (comma-separated) so the list can follow Google's page without a code change.
const SKADNETWORK = /^[a-z0-9]{6,20}\.skadnetwork$/;
const IOS_SKADNETWORK_INPUT: string[] = process.env.TITAN_IOS_SKADNETWORK_IDS ? process.env.TITAN_IOS_SKADNETWORK_IDS.split(",") : Array.isArray(IOS_ADMOB_FILE.skAdNetworkIds) ? IOS_ADMOB_FILE.skAdNetworkIds : [];
const IOS_SKADNETWORK_IDS = [...new Set(["cstr6suwn9.skadnetwork", ...IOS_SKADNETWORK_INPUT.map((v: string) => String(v).trim().toLowerCase()).filter((v: string) => SKADNETWORK.test(v))])];
// What the Google Mobile Ads SDK collects in a build with ads, declared next to TITAN's own five types. No tracking: the app asks for no
// tracking permission and requests non-personalised ads only (src/ads/sdk.ts). Source: Google's page
// (https://developers.google.com/admob/ios/privacy/data-disclosure), to be read again before each submission, and mirrored in the App Privacy answers (docs/v2/e-final/e3/ADMOB_IOS.md).
const ADVERTISING = ["NSPrivacyCollectedDataTypePurposeThirdPartyAdvertising"];
const ADS_AND_ANALYTICS = ["NSPrivacyCollectedDataTypePurposeThirdPartyAdvertising", "NSPrivacyCollectedDataTypePurposeAnalytics"];
// Checked on 08/12/2026 against Google's page (data collected by Google Mobile Ads SDK 13.12.0): the same six kinds of data, and
// Google calls the performance data "user-associated", so that one is declared as linked. None is used for tracking by TITAN.
const IOS_ADS_COLLECTED: { NSPrivacyCollectedDataType: string; NSPrivacyCollectedDataTypeLinked: boolean; NSPrivacyCollectedDataTypeTracking: boolean; NSPrivacyCollectedDataTypePurposes: string[] }[] = IOS_ADMOB_APP_ID
  ? ([
      ["NSPrivacyCollectedDataTypeCoarseLocation", ADVERTISING, false],
      ["NSPrivacyCollectedDataTypeDeviceID", ADS_AND_ANALYTICS, false],
      ["NSPrivacyCollectedDataTypeProductInteraction", ADVERTISING, false],
      ["NSPrivacyCollectedDataTypeAdvertisingData", ADS_AND_ANALYTICS, false],
      ["NSPrivacyCollectedDataTypeCrashData", ADS_AND_ANALYTICS, false],
      ["NSPrivacyCollectedDataTypePerformanceData", ADS_AND_ANALYTICS, true],
    ] as [string, string[], boolean][]).map(([type, purposes, linked]) => ({ NSPrivacyCollectedDataType: type, NSPrivacyCollectedDataTypeLinked: linked, NSPrivacyCollectedDataTypeTracking: false, NSPrivacyCollectedDataTypePurposes: purposes }))
  : [];

const BG = "#05070A";

const config: ExpoConfig = {
  name: "TITAN",
  slug: "titan",
  scheme: "titan",
  version,
  orientation: "portrait",
  userInterfaceStyle: "dark",
  backgroundColor: BG,
  icon: "./assets/brand/icon.png",
  // iOS is declared so that `expo prebuild --platform ios` and `expo export --platform ios` work; Android builds name their platform
  // explicitly (CI: `expo prebuild --platform android`), and the generated android/ project is unchanged by the ios block below.
  platforms: ["android", "ios"],
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    buildNumber: IOS_BUILD_NUMBER,
    ...(APPLE_TEAM_ID ? { appleTeamId: APPLE_TEAM_ID, associatedDomains: ["applinks:titan-app.fr"] } : {}),
    // Expo SDK 57 pods (expo-modules-core, expo-location, expo-notifications…) declare iOS 16.4 as their minimum: a lower target would
    // make `pod install` fail. iOS 16 runs on iPhone 8 and later.
    deploymentTarget: "16.4",
    // iPhone only for the V2.1 launch (parent tab): the layouts are phone layouts; iPad would need its own review screenshots and checks.
    supportsTablet: false,
    // HTTPS through the system stack only, no custom cryptography: the export compliance question is answered once, here.
    config: { usesNonExemptEncryption: false },
    infoPlist: {
      // The app is French-first; C2 adds EN/DE. Without this, system dialogs would follow the app's single declared language.
      CFBundleDevelopmentRegion: "fr",
      CFBundleAllowMixedLocalizations: true,
    },
    // Required-reason APIs used by React Native, Expo modules and AsyncStorage (static pods' own manifests are not always read by Apple).
    // No tracking, no tracking domains. C3: the data types the app sends to TITAN's server, all linked to the account, none used for
    // tracking, all for the app's functionality only (no analytics SDK, no ads on iOS). They must match the App Privacy answers in App
    // Store Connect (docs/C3_TESTFLIGHT_SORTIE_IOS.md §6): e-mail (account), user ID (account id, pseudonym), fitness (sessions),
    // precise location (GPS sessions and saved routes, only during a recording the athlete starts), other user content (notes, names
    // of guilds/challenges, coach feedback). Support mail goes through the Mail app, outside TITAN; nothing else is collected.
    privacyManifests: {
      NSPrivacyTracking: false,
      NSPrivacyTrackingDomains: [],
      NSPrivacyCollectedDataTypes: [
        ...[
          "NSPrivacyCollectedDataTypeEmailAddress",
          "NSPrivacyCollectedDataTypeUserID",
          "NSPrivacyCollectedDataTypeFitness",
          "NSPrivacyCollectedDataTypePreciseLocation",
          "NSPrivacyCollectedDataTypeOtherUserContent",
        ].map((type) => ({
          NSPrivacyCollectedDataType: type,
          NSPrivacyCollectedDataTypeLinked: true,
          NSPrivacyCollectedDataTypeTracking: false,
          NSPrivacyCollectedDataTypePurposes: ["NSPrivacyCollectedDataTypePurposeAppFunctionality"],
        })),
        // E3: only in an iPhone build with ads (empty otherwise, so the manifest of a build without ads is unchanged).
        ...IOS_ADS_COLLECTED,
      ],
      NSPrivacyAccessedAPITypes: [
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryUserDefaults", NSPrivacyAccessedAPITypeReasons: ["CA92.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryFileTimestamp", NSPrivacyAccessedAPITypeReasons: ["C617.1", "0A2A.1", "3B52.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategorySystemBootTime", NSPrivacyAccessedAPITypeReasons: ["35F9.1"] },
        { NSPrivacyAccessedAPIType: "NSPrivacyAccessedAPICategoryDiskSpace", NSPrivacyAccessedAPITypeReasons: ["E174.1", "85F4.1"] },
      ],
    },
  },
  android: {
    package: PACKAGE,
    versionCode,
    ...(GOOGLE_SERVICES_FILE ? { googleServicesFile: GOOGLE_SERVICES_FILE } : {}),
    adaptiveIcon: {
      foregroundImage: "./assets/brand/adaptive-foreground.png",
      monochromeImage: "./assets/brand/adaptive-monochrome.png",
      backgroundColor: BG,
    },
    // PLT-03 — predictive back stays off with React Native 0.86.3, on purpose. ReactActivity registers its back callback on Android 16
    // only (AndroidVersion.isAtLeastTargetSdk36): with the gesture on, Android 13 to 15 would leave the app from any screen instead of
    // going back one, and on Android 16 the callback is always enabled, so no preview is drawn either. __tests__/retourPredictif.test.ts
    // reads the installed version and fails the day this is no longer true: turn it on then, and check it on a phone.
    predictiveBackGestureEnabled: false,
    // Session tokens and the pending-session queue must not be restored onto another device by Android backups.
    allowBackup: false,
    // AUD-12: invitation links (https://titan-app.fr/social?ami=… / ?guilde=…) open the app's Community screen once
    // https://titan-app.fr/.well-known/assetlinks.json lists the Play signing fingerprint (TWA_SHA256_FINGERPRINTS on Netlify).
    // Until then Android simply opens the website, which pre-fills the same code: nothing breaks. Only /social and, since V1.8.1, /defi
    // (challenge and Grande Cordée invitation links, native card in Communauté › Défis) are claimed.
    intentFilters: [
      {
        action: "VIEW",
        autoVerify: true,
        data: [{ scheme: "https", host: "titan-app.fr", pathPrefix: "/social" }, { scheme: "https", host: "titan-app.fr", pathPrefix: "/defi" }],
        category: ["BROWSABLE", "DEFAULT"],
      },
    ],
    softwareKeyboardLayoutMode: "resize",
    permissions: ["android.permission.INTERNET", "android.permission.ACCESS_NETWORK_STATE", "com.android.vending.BILLING", "android.permission.POST_NOTIFICATIONS", "android.permission.VIBRATE", "android.permission.health.READ_STEPS", "android.permission.health.READ_EXERCISE", ...HEALTH_DISTANCE, "android.permission.RECEIVE_BOOT_COMPLETED", "android.permission.ACCESS_FINE_LOCATION", "android.permission.ACCESS_COARSE_LOCATION", "android.permission.FOREGROUND_SERVICE", "android.permission.FOREGROUND_SERVICE_LOCATION"],
    blockedPermissions: [
      "android.permission.READ_EXTERNAL_STORAGE",
      "android.permission.WRITE_EXTERNAL_STORAGE",
      "android.permission.SYSTEM_ALERT_WINDOW",
      "android.permission.SCHEDULE_EXACT_ALARM",
      "android.permission.USE_EXACT_ALARM",
      "android.permission.READ_PHONE_STATE",
      "android.permission.RECORD_AUDIO",
      "android.permission.CAMERA",
      // Never needed: the recording runs as a user-started foreground service, which needs no background location.
      "android.permission.ACCESS_BACKGROUND_LOCATION",
      "android.permission.READ_MEDIA_IMAGES",
      "android.permission.READ_MEDIA_VIDEO",
      // com.google.android.gms.permission.AD_ID ships only in a build with ads (EXPO_PUBLIC_TITAN_ADS=1): AdMob then needs the advertising id
      // (consent-gated by UMP) to serve and cap ads normally. A build without ads blocks it, so its Play declarations can honestly say
      // "no advertising id" (release audit, 18 Nov 2026: the SDK is never started without ads, yet the permission was declared).
      ...(process.env.EXPO_PUBLIC_TITAN_ADS === "1" ? [] : ["com.google.android.gms.permission.AD_ID"]),
      // The Privacy Sandbox APIs below stay blocked: TITAN uses no attribution or topics.
      "android.permission.ACCESS_ADSERVICES_ATTRIBUTION",
      "android.permission.ACCESS_ADSERVICES_AD_ID",
      "android.permission.ACCESS_ADSERVICES_TOPICS",
      // Added by libraries but unused by TITAN: Wi-Fi details (netinfo), biometric unlock (secure-store),
      // install referrer (expo-application) and launcher badge counters (notifications).
      "android.permission.ACCESS_WIFI_STATE",
      "android.permission.USE_BIOMETRIC",
      "android.permission.USE_FINGERPRINT",
      "com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE",
      "android.permission.READ_APP_BADGE",
      "com.sec.android.provider.badge.permission.READ",
      "com.sec.android.provider.badge.permission.WRITE",
      "com.htc.launcher.permission.READ_SETTINGS",
      "com.htc.launcher.permission.UPDATE_SHORTCUT",
      "com.sonyericsson.home.permission.BROADCAST_BADGE",
      "com.sonymobile.home.permission.PROVIDER_INSERT_BADGE",
      "com.anddoes.launcher.permission.UPDATE_COUNT",
      "com.majeur.launcher.permission.UPDATE_BADGE",
      "com.huawei.android.launcher.permission.CHANGE_BADGE",
      "com.huawei.android.launcher.permission.READ_SETTINGS",
      "com.huawei.android.launcher.permission.WRITE_SETTINGS",
      "com.oppo.launcher.permission.READ_SETTINGS",
      "com.oppo.launcher.permission.WRITE_SETTINGS",
      "me.everything.badger.permission.BADGE_COUNT_READ",
      "me.everything.badger.permission.BADGE_COUNT_WRITE",
    ],
  },
  // C2: localized iOS system strings (InfoPlist.strings: app name, location prompt) for fr/en/de. iOS keys only, so the Android
  // resources are untouched; Android permission dialogs are worded by the system in the phone's language.
  locales: { fr: "./locales/fr.json", en: "./locales/en.json", de: "./locales/de.json" },
  plugins: [
    // FIRST on purpose: Expo runs the mods of the last registered plugin first, so the clean-up registered first runs last, after
    // expo-notifications (push entitlement) and expo-task-manager (background fetch) have written their defaults. iOS files only.
    "./plugins/with-ios-hygiene",
    [
      "react-native-google-mobile-ads",
      {
        // Final AdMob application id (owner-provided). It is the app id, NOT an ad unit id.
        androidAppId: ANDROID_ADMOB_APP_ID,
        // E3: written only in an iPhone build with ads; iOS keys only, the Android project is unchanged.
        ...(IOS_ADMOB_APP_ID ? { iosAppId: IOS_ADMOB_APP_ID, skAdNetworkItems: IOS_SKADNETWORK_IDS } : {}),
        // Nothing starts before Google's consent form has run (see src/ads/manager.ts).
        delayAppMeasurementInit: true,
        optimizeInitialization: true,
        optimizeAdLoading: true,
      },
    ],
    [
      "expo-location",
      {
        // Foreground service only: location is read while the athlete has started a recording (visible notification).
        isAndroidBackgroundLocationEnabled: false,
        isAndroidForegroundServiceEnabled: true,
        // Monochrome TITAN glyph in the status bar while recording (same asset as the other notifications).
        androidForegroundServiceIcon: "./assets/brand/notification.png",
        locationWhenInUsePermission: "TITAN utilise ta position uniquement pendant une séance que tu enregistres.",
        // iOS: "when in use" authorisation only (no "always" prompt text). Owner decision A3 (07/12/2026): the recording continues with the
        // screen locked, like the Android foreground service. That needs the `location` background mode, which expo-location ALSO requires
        // to start at all on iOS (startLocationUpdatesAsync throws without it); iOS shows its blue location indicator meanwhile.
        locationAlwaysAndWhenInUsePermission: false,
        locationAlwaysPermission: false,
        isIosBackgroundLocationEnabled: true,
        // E5: the step counter reads Core Motion on iPhone (modules/titan-pedometer/ios): "Motion & Fitness" text, asked only when the
        // person switches the counter on, after TITAN's own explanation (locales/*.json carry the EN/DE versions).
        motionUsagePermission: "TITAN lit ton nombre de pas pour l’afficher dans l’app. Rien ne quitte ton téléphone.",
      },
    ],
    [
      "expo-splash-screen",
      {
        backgroundColor: BG,
        image: "./assets/brand/splash-mark.png",
        imageWidth: 160,
        resizeMode: "contain",
      },
    ],
    [
      "expo-font",
      {
        fonts: [
          "./assets/fonts/TitanDisplay-Heavy.ttf",
          "./assets/fonts/TitanDisplay-Bold.ttf",
          "./assets/fonts/TitanText-Regular.ttf",
          "./assets/fonts/TitanText-Medium.ttf",
          "./assets/fonts/TitanText-SemiBold.ttf",
          "./assets/fonts/TitanText-Bold.ttf",
          "./assets/fonts/TitanText-ExtraBold.ttf",
          "./assets/fonts/TitanFigure-Light.ttf",
          "./assets/fonts/TitanFigure-Bold.ttf",
        ],
      },
    ],
    [
      "expo-notifications",
      {
        icon: "./assets/brand/notification.png",
        color: "#3DD9E8",
        defaultChannel: "reminders",
      },
    ],
    // iOS: TITAN never uses Face ID (tokens sit in the Keychain without biometrics), so no Face ID prompt text is declared.
    ["expo-secure-store", { faceIDPermission: false }],
    "react-native-health-connect",
    // N4: the map of an outing. iPhone: the library comes as a Swift package, added when the pods are installed. No key, no account, no telemetry.
    "@maplibre/maplibre-react-native",
    // C2: the three languages of the app. iOS lists them in CFBundleLocalizations (per-app language in Réglages iOS) and Android 13+
    // gets a locale_config (per-app language in the system settings). The app reads the chosen one with getLocales() (src/i18n).
    ["expo-localization", { supportedLocales: ["fr", "en", "de"] }],
    [
      "expo-build-properties",
      {
        android: {
          minSdkVersion: 26, // Health Connect needs API 26
          compileSdkVersion: 36,
          targetSdkVersion: 36,
          enableMinifyInReleaseBuilds: true,
          enableShrinkResourcesInReleaseBuilds: true,
          // Only the emulator test build talks to the local Supabase replica over http://10.0.2.2.
          usesCleartextTraffic: process.env.TITAN_E2E === "1",
        },
      },
    ],
    // R9: a watch file shared from another application opens the session form (src/lib/sharedFile.ts). Android has no type for « .fit », which
    // travels as application/octet-stream. One file at a time. iPhone: nothing (a share extension is another target to sign).
    ["expo-sharing", { ios: { enabled: false }, android: { enabled: true, singleShareMimeTypes: ["application/gpx+xml", "application/vnd.garmin.tcx+xml", "application/vnd.ant.fit", "application/fit", "application/xml", "text/xml", "application/octet-stream"] } }],
    "./plugins/with-release-signing",
    "./plugins/with-play-billing",
    "./plugins/with-app-shortcuts",
    "./plugins/with-optional-screen-features",
    "./plugins/with-async-storage-size",
  ],
  extra: {
    supabaseUrl: "https://oubmftfufwwzwpgvrcag.supabase.co",
    siteUrl: "https://titan-app.fr",
    ...(EXPO_PROJECT_ID ? { push: EXPO_PROJECT_ID } : {}),
  },
};

export default config;
