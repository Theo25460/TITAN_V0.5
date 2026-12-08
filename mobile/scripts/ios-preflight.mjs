#!/usr/bin/env node
/* V2.1 / C1 — iOS pre-flight (docs/IOS_ARCHITECTURE_C1.md). Read-only: it signs, uploads and spends nothing.
   Run before any iOS build:   node scripts/ios-preflight.mjs [--ios-dir ios]
   Checks
   1. build switches that must stay OFF on iOS until their iOS path exists (ads, Google Play Billing, Google sign-in);
   2. what autolinking would put in the iOS app: no Android-only or deferred native module;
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

// 1. Build switches.
for (const [name, why] of [
  ["EXPO_PUBLIC_TITAN_ADS", "AdMob is not linked on iOS (no iOS AdMob app, no ATT flow): ads are deferred"],
  ["EXPO_PUBLIC_TITAN_BILLING", "src/lib/playBilling.ts is the Google Play flow; the iOS StoreKit adapter and the server check of Apple transactions (decision A1) do not exist yet (C2)"],
  ["EXPO_PUBLIC_TITAN_GOOGLE", "decision A2: no Google sign-in on iOS (guideline 4.8 would require Sign in with Apple next to it)"],
]) check(process.env[name] !== "1", `${name} is off`, why);

// 2. Autolinking for iOS.
const autolinking = (...args) => JSON.parse(execFileSync(process.execPath, [require.resolve("expo-modules-autolinking/bin/expo-modules-autolinking.js"), ...args], { cwd: root, encoding: "utf8" }));
const expoModules = autolinking("resolve", "--platform", "apple", "--json").modules.map((m) => m.packageName);
const rnModules = Object.entries(autolinking("react-native-config", "--platform", "ios", "--json").dependencies)
  .filter(([, v]) => v.platforms?.ios)
  .map(([k]) => k);
const linked = new Set([...expoModules, ...rnModules]);
for (const pkg of ["react-native-google-mobile-ads", "react-native-health-connect", "titan-pedometer"]) {
  check(!linked.has(pkg), `${pkg} not linked on iOS`, "Android-only or deferred on iOS; linking it adds an unused (or crashing) native SDK");
}
// expo-iap stays linked: it is the StoreKit 2 client chosen for the iOS subscriptions (decision A1), inactive until the C2 adapter.
for (const pkg of ["expo-iap", "expo-location", "expo-notifications", "expo-secure-store", "react-native-safe-area-context", "react-native-screens"]) {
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
    check(!("aps-environment" in ent), "no push entitlement", "TITAN only schedules local notifications");
    check(!(info.UIBackgroundModes || []).includes("fetch"), "no background fetch mode", "no background fetch task exists");
    check(JSON.stringify(info.UIBackgroundModes || []) === JSON.stringify(["location"]), "only the location background mode", "decision A3: GPS recording with the screen locked; expo-location refuses to start without it");
    check(!info.NSFaceIDUsageDescription, "no Face ID text", "TITAN never uses Face ID");
    check(!info.NSLocationAlwaysUsageDescription && !info.NSLocationAlwaysAndWhenInUseUsageDescription, "no 'always' location text", "location is when-in-use only");
    check(typeof info.NSLocationWhenInUseUsageDescription === "string" && /TITAN/.test(info.NSLocationWhenInUseUsageDescription), "when-in-use location text is TITAN's", "the default English library text would be shown");
    check(info.ITSAppUsesNonExemptEncryption === false, "export compliance answered", "ITSAppUsesNonExemptEncryption must be false");
    check(!!privacy && privacy.NSPrivacyTracking === false && (privacy.NSPrivacyAccessedAPITypes || []).length >= 4, "privacy manifest present, no tracking", "PrivacyInfo.xcprivacy missing or incomplete");
    // C3: the collected data types must match the App Privacy answers (docs/C3_TESTFLIGHT_SORTIE_IOS.md §6): none for tracking.
    const collected = (privacy?.NSPrivacyCollectedDataTypes || []).map((d) => d.NSPrivacyCollectedDataType.replace("NSPrivacyCollectedDataType", "")).sort();
    check(JSON.stringify(collected) === JSON.stringify(["EmailAddress", "Fitness", "OtherUserContent", "PreciseLocation", "UserID"]), "collected data types declared (5)", `NSPrivacyCollectedDataTypes is [${collected}]`);
    check((privacy?.NSPrivacyCollectedDataTypes || []).every((d) => d.NSPrivacyCollectedDataTypeTracking === false), "no collected data used for tracking", "a collected data type is marked for tracking");
    const fonts = info.UIAppFonts || [];
    check(fonts.length === 8, "8 TITAN fonts registered", `UIAppFonts has ${fonts.length} entries`);
    check(!("GADApplicationIdentifier" in info) || !linked.has("react-native-google-mobile-ads"), "AdMob absent or configured", "AdMob linked without an app id would abort at launch");
    // C2: three languages, each with its localized system strings (app name, location prompt) in the Xcode project.
    const langs = ["fr", "en", "de"];
    check(JSON.stringify(info.CFBundleLocalizations || []) === JSON.stringify(langs), "app languages fr, en, de declared", "CFBundleLocalizations drives the per-app language list in iOS Settings");
    for (const l of langs) {
      const f = path.join(iosDir, app, "Supporting", `${l}.lproj`, "InfoPlist.strings");
      const txt = fs.existsSync(f) ? fs.readFileSync(f, "utf8") : "";
      check(/NSLocationWhenInUseUsageDescription = "TITAN [^"]+";/.test(txt), `${l}: localized location prompt`, `${f} missing or without the TITAN location text`);
    }
    check(langs.every((l) => new RegExp(`\\b${l}\\b`).test((pbx.match(/knownRegions = \(([^)]*)\)/) || [])[1] || "")), "Xcode project knows fr, en, de", "knownRegions must list the three languages");
  }
}

for (const p of passes) console.log(`PASS  ${p}`);
for (const f of failures) console.log(`FAIL  ${f}`);
console.log(failures.length ? `\n${failures.length} check(s) failed.` : `\nAll ${passes.length} iOS pre-flight checks passed (configuration only: no build, signature or device test).`);
process.exit(failures.length ? 1 : 0);
