#!/usr/bin/env node
/* V2.1 / C1 — iOS pre-flight (docs/IOS_ARCHITECTURE_C1.md). Read-only: it signs, uploads and spends nothing.
   Run before any iOS build:   node scripts/ios-preflight.mjs [--ios-dir ios]
   Checks
   1. build switches: the Android ones (ads, Google Play Billing, Google sign-in) stay OFF on iOS; the iPhone ones (E3: ads off/test/live
      with the owner's ids in live mode, App Store billing) are coherent;
   2. what autolinking would put in the iOS app: no Android-only module, and the advertising SDK only in a build with ads;
   3. with --ios-dir (after `npm run prebuild:ios`): bundle id, deployment target, privacy manifest, the location background mode
      only, and no push entitlement, background fetch, Face ID or "always" location text that TITAN does not use.
   Exit code 0 = all checks pass, 1 = at least one failure (each one is printed with its reason). */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const require = createRequire(path.join(root, "package.json"));
const failures = [];
const passes = [];
const check = (ok, label, why) => (ok ? passes.push(label) : failures.push(`${label} — ${why}`));

// 1. Build switches. The Android switches never ship in an iOS build; iOS has its own (E3).
for (const [name, why] of [
  ["EXPO_PUBLIC_TITAN_ADS", "this is the Android advertising switch (Android units, interstitial): the iPhone switch is EXPO_PUBLIC_TITAN_IOS_ADS"],
  ["EXPO_PUBLIC_TITAN_BILLING", "src/lib/playBilling.ts is the Google Play flow: the iPhone switch is EXPO_PUBLIC_TITAN_IOS_BILLING (App Store, src/lib/appleBilling.ts)"],
  ["EXPO_PUBLIC_TITAN_GOOGLE", "decision A2: no Google sign-in on iOS (guideline 4.8 would require Sign in with Apple next to it)"],
]) check(process.env[name] !== "1", `${name} is off`, why);
// E3 — iPhone advertising (decision of 8 December 2026): off, test (Google's sample app id and test units) or live (the owner's ids).
const iosAds = ["test", "live"].includes(process.env.EXPO_PUBLIC_TITAN_IOS_ADS ?? "") ? process.env.EXPO_PUBLIC_TITAN_IOS_ADS : "off";
check(["", "test", "live"].includes(process.env.EXPO_PUBLIC_TITAN_IOS_ADS ?? ""), "EXPO_PUBLIC_TITAN_IOS_ADS is unset, test or live", `unexpected value "${process.env.EXPO_PUBLIC_TITAN_IOS_ADS}"`);
const UNIT = /^ca-app-pub-\d{16}\/\d{10}$/;
const TEST_PUBLISHER = "ca-app-pub-3940256099942544";
const ANDROID_PUBLISHER_APP = "ca-app-pub-8126986266950187~1902494129";
// E5: same source as the app (app.config.ts, src/ads/iosAdIds.ts): a variable wins when it is set, otherwise config/ios-admob.json.
const admobFile = JSON.parse(fs.readFileSync(path.join(root, "config/ios-admob.json"), "utf8"));
const FILE_UNIT = { BANNER_DASHBOARD: "TITAN_iOS_Banner_Dashboard", BANNER_STATISTICS: "TITAN_iOS_Banner_Statistics", NATIVE_FEED: "TITAN_iOS_Native_Feed", NATIVE_DASHBOARD: "TITAN_iOS_Native_Dashboard", REWARDED_RPG: "TITAN_iOS_Rewarded_RPG" };
if (iosAds === "live") {
  const appId = (process.env.TITAN_IOS_ADMOB_APP_ID || admobFile.appId || "").trim();
  check(/^ca-app-pub-\d{16}~\d{10}$/.test(appId) && appId !== ANDROID_PUBLISHER_APP && !appId.startsWith(TEST_PUBLISHER), "live ads: TITAN_IOS_ADMOB_APP_ID is the owner's iOS app id", "missing, malformed, the Android app id or Google's sample id");
  for (const name of ["BANNER_DASHBOARD", "BANNER_STATISTICS", "NATIVE_FEED", "NATIVE_DASHBOARD", "REWARDED_RPG"]) {
    const value = (process.env[`EXPO_PUBLIC_TITAN_IOS_AD_${name}`] || admobFile.units?.[FILE_UNIT[name]] || "").trim();
    check(UNIT.test(value) && !value.startsWith(TEST_PUBLISHER), `live ads: EXPO_PUBLIC_TITAN_IOS_AD_${name} is a real unit id`, value ? "malformed or a Google test unit" : "missing: this placement would never be requested");
  }
}
for (const name of ["EXPO_PUBLIC_TITAN_IOS_AD_INTERVAL_SEC", "EXPO_PUBLIC_TITAN_IOS_AD_BANNER_SEC"]) {
  const raw = process.env[name];
  const [min, max] = name.endsWith("INTERVAL_SEC") ? [180, 240] : [20, 30];
  check(raw === undefined || raw === "" || (/^\d+$/.test(raw) && Number(raw) >= min && Number(raw) <= max), `${name} unset or within ${min}–${max} s`, `"${raw}" is outside the owner's range (the app would clamp it)`);
}
// E3 — iPhone purchases (decision A1): the switch is 1 or unset; product ids are optional overrides of the shared ids.
check(["", "1"].includes(process.env.EXPO_PUBLIC_TITAN_IOS_BILLING ?? ""), "EXPO_PUBLIC_TITAN_IOS_BILLING is unset or 1", `unexpected value "${process.env.EXPO_PUBLIC_TITAN_IOS_BILLING}"`);

// 2. Autolinking for iOS.
const autolinking = (...args) => JSON.parse(execFileSync(process.execPath, [require.resolve("expo-modules-autolinking/bin/expo-modules-autolinking.js"), ...args], { cwd: root, encoding: "utf8" }));
const expoModules = autolinking("resolve", "--platform", "apple", "--json").modules.map((m) => m.packageName);
const rnModules = Object.entries(autolinking("react-native-config", "--platform", "ios", "--json").dependencies)
  .filter(([, v]) => v.platforms?.ios)
  .map(([k]) => k);
const linked = new Set([...expoModules, ...rnModules]);
for (const pkg of ["react-native-health-connect"]) {
  check(!linked.has(pkg), `${pkg} not linked on iOS`, "Android-only; linking it adds an unused (or crashing) native SDK");
}
// E5: TITAN's own step counter is linked on iPhone too (Core Motion, modules/titan-pedometer/ios).
check(linked.has("titan-pedometer"), "titan-pedometer linked on iOS (Core Motion step counter)", "the iPhone step counter needs its native module");
// E3: the advertising SDK is linked in an iPhone build with ads, and only there.
check(linked.has("react-native-google-mobile-ads") === (iosAds !== "off"), iosAds === "off" ? "react-native-google-mobile-ads not linked on iOS (build without ads)" : `react-native-google-mobile-ads linked on iOS (ads: ${iosAds})`, "the pod and the EXPO_PUBLIC_TITAN_IOS_ADS switch disagree (react-native.config.js)");
// expo-iap stays linked: it is the StoreKit 2 client of the iOS subscriptions (decision A1, src/lib/appleBilling.ts).
for (const pkg of ["@maplibre/maplibre-react-native", "expo-iap", "expo-location", "expo-notifications", "expo-secure-store", "react-native-safe-area-context", "react-native-screens"]) {
  check(linked.has(pkg), `${pkg} linked on iOS`, "a module the shared screens need is missing from the iOS link list");
}

// 3. Generated native project, when given.
const iosArg = process.argv.indexOf("--ios-dir");
if (iosArg > 0) {
  const iosDir = path.resolve(root, process.argv[iosArg + 1] || "ios");
  const plist = require("@expo/plist").default;
  const app = fs.readdirSync(iosDir).find((d) => fs.existsSync(path.join(iosDir, d, "Info.plist")));
  check(!!app, "native iOS project found", `no <target>/Info.plist under ${iosDir}`);
  if (app) {
    const read = (f) => plist.parse(fs.readFileSync(path.join(iosDir, app, f), "utf8"));
    const info = read("Info.plist");
    const ent = fs.existsSync(path.join(iosDir, app, `${app}.entitlements`)) ? read(`${app}.entitlements`) : {};
    const privacy = fs.existsSync(path.join(iosDir, app, "PrivacyInfo.xcprivacy")) ? read("PrivacyInfo.xcprivacy") : null;
    const pbx = fs.readFileSync(path.join(iosDir, `${app}.xcodeproj`, "project.pbxproj"), "utf8");
    check(/PRODUCT_BUNDLE_IDENTIFIER = "?fr\.titanapp\.[a-z]+"?;/.test(pbx), "bundle identifier set", "PRODUCT_BUNDLE_IDENTIFIER missing or unexpected");
    check(/IPHONEOS_DEPLOYMENT_TARGET = 16\.4;/.test(pbx), "deployment target 16.4", "Expo SDK 57 pods need iOS 16.4");
    // N4: MapLibre comes as a Swift package that its config plugin adds after the pods. Without that line the app does not build.
    const podfile = path.join(iosDir, "Podfile");
    check(fs.existsSync(podfile) && fs.readFileSync(podfile, "utf8").includes("$MLRN.post_install(installer)"), "MapLibre added to the Podfile", "the @maplibre/maplibre-react-native plugin is missing from app.config.ts, or the Podfile is older than it");
    check(!("aps-environment" in ent), "no push entitlement", "TITAN only schedules local notifications");
    check(!(info.UIBackgroundModes || []).includes("fetch"), "no background fetch mode", "no background fetch task exists");
    check(JSON.stringify(info.UIBackgroundModes || []) === JSON.stringify(["location"]), "only the location background mode", "decision A3: GPS recording with the screen locked; expo-location refuses to start without it");
    check(!info.NSFaceIDUsageDescription, "no Face ID text", "TITAN never uses Face ID");
    check(!info.NSLocationAlwaysUsageDescription && !info.NSLocationAlwaysAndWhenInUseUsageDescription, "no 'always' location text", "location is when-in-use only");
    check(typeof info.NSLocationWhenInUseUsageDescription === "string" && /TITAN/.test(info.NSLocationWhenInUseUsageDescription), "when-in-use location text is TITAN's", "the default English library text would be shown");
    check(typeof info.NSMotionUsageDescription === "string" && /TITAN/.test(info.NSMotionUsageDescription) && /pas/.test(info.NSMotionUsageDescription), "motion text is TITAN's and names the steps (E5)", "the iPhone step counter needs the Motion & Fitness text, not the library default");
    check(info.ITSAppUsesNonExemptEncryption === false, "export compliance answered", "ITSAppUsesNonExemptEncryption must be false");
    check(!!privacy && privacy.NSPrivacyTracking === false && (privacy.NSPrivacyAccessedAPITypes || []).length >= 4, "privacy manifest present, no tracking", "PrivacyInfo.xcprivacy missing or incomplete");
    // The collected data types must match the App Privacy answers (docs/DECLARATIONS_DONNEES.md): none for tracking.
    const collected = (privacy?.NSPrivacyCollectedDataTypes || []).map((d) => d.NSPrivacyCollectedDataType.replace("NSPrivacyCollectedDataType", "")).sort();
    const own = ["CrashData", "EmailAddress", "EmailsOrTextMessages", "Fitness", "GameplayContent", "Health", "OtherDataTypes", "OtherUserContent", "PreciseLocation", "UserID"];
    if (process.env.EXPO_PUBLIC_TITAN_IOS_BILLING === "1") own.push("PurchaseHistory");
    const ads = ["AdvertisingData", "CoarseLocation", "DeviceID", "PerformanceData", "ProductInteraction"];
    const expected = (iosAds === "off" ? own : [...own, ...ads]).sort();
    check(JSON.stringify(collected) === JSON.stringify(expected), `collected data types declared (${expected.length})`, `NSPrivacyCollectedDataTypes is [${collected}]`);
    check((privacy?.NSPrivacyCollectedDataTypes || []).every((d) => d.NSPrivacyCollectedDataTypeTracking === false), "no collected data used for tracking", "a collected data type is marked for tracking");
    const fonts = info.UIAppFonts || [];
    // The fonts of the charter (design/jetons.json), the single source of the theme: each one, and nothing else.
    const charter = Object.values(JSON.parse(fs.readFileSync(path.join(root, "..", "design", "jetons.json"), "utf8")).polices).map((p) => `${p.fichier}.ttf`).sort();
    check(JSON.stringify(fonts.map((f) => path.basename(f)).sort()) === JSON.stringify(charter), `${charter.length} TITAN fonts registered`, `UIAppFonts is [${fonts}], the charter has [${charter}]`);
    // E3: the SDK and its app id go together. Linked without an id it aborts at launch; an id without the SDK is a leftover.
    const gad = info.GADApplicationIdentifier;
    if (iosAds === "off") check(gad === undefined, "no AdMob app id in a build without ads", "GADApplicationIdentifier is set although the SDK is not linked");
    else {
      check(typeof gad === "string" && /^ca-app-pub-\d{16}~\d{10}$/.test(gad) && gad !== ANDROID_PUBLISHER_APP, "AdMob iOS app id present", "GADApplicationIdentifier missing, malformed or the Android app id: the SDK would abort at launch or serve the wrong app");
      check(iosAds === "live" ? !String(gad).startsWith(TEST_PUBLISHER) : String(gad).startsWith(TEST_PUBLISHER), iosAds === "live" ? "live ads use the owner's app id" : "test ads use Google's sample app id", "the app id does not match the advertising mode");
      check((info.SKAdNetworkItems || []).some((i) => i.SKAdNetworkIdentifier === "cstr6suwn9.skadnetwork"), "Google's SKAdNetwork identifier declared", "SKAdNetworkItems must list cstr6suwn9.skadnetwork");
      check(!info.NSUserTrackingUsageDescription, "no tracking permission text", "the app requests non-personalised ads only and must not ask for tracking");
    }
    // C2: three languages, each with its localized system strings (app name, location prompt) in the Xcode project.
    const langs = ["fr", "en", "de"];
    check(JSON.stringify(info.CFBundleLocalizations || []) === JSON.stringify(langs), "app languages fr, en, de declared", "CFBundleLocalizations drives the per-app language list in iOS Settings");
    for (const l of langs) {
      const f = path.join(iosDir, app, "Supporting", `${l}.lproj`, "InfoPlist.strings");
      const txt = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
      check(/NSLocationWhenInUseUsageDescription = "TITAN [^"]+";/.test(txt), `${l}: localized location prompt`, `${f} missing or without the TITAN location text`);
      check(/NSMotionUsageDescription = "TITAN [^"]+";/.test(txt), `${l}: localized motion prompt`, `${f} missing or without the TITAN motion text`);
    }
    check(langs.every((l) => new RegExp(`\\b${l}\\b`).test((pbx.match(/knownRegions = \(([^)]*)\)/) || [])[1] || "")), "Xcode project knows fr, en, de", "knownRegions must list the three languages");
  }
}

for (const p of passes) console.log(`PASS  ${p}`);
for (const f of failures) console.log(`FAIL  ${f}`);
console.log(failures.length ? `\n${failures.length} check(s) failed.` : `\nAll ${passes.length} iOS pre-flight checks passed (configuration only: no build, signature or device test).`);
process.exit(failures.length ? 1 : 0);
