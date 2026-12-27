/* V2.1 / C1 — iOS architecture prototype (docs/IOS_ARCHITECTURE_C1.md). These tests pin the iOS configuration decisions and the
   "Android-only native module" boundary. They run under jest-expo, whose default platform is iOS: the runtime checks below therefore
   exercise the real iOS branches of the shared code (with the native side absent, as it is in an iOS build). They prove nothing about
   a signed build or a device: that needs a Mac, Xcode and an Apple account (C3). */
import fs from "fs";
import path from "path";
import { Platform } from "react-native";

const root = path.join(__dirname, "..");
const ENV_KEYS = ["TITAN_IOS_BUNDLE_ID", "TITAN_IOS_BUILD_NUMBER", "TITAN_APPLE_TEAM_ID", "TITAN_EXPO_PROJECT_ID", "TITAN_GOOGLE_SERVICES_FILE"] as const;

type Cfg = {
  platforms: string[];
  android: { package: string };
  ios: {
    bundleIdentifier: string;
    buildNumber: string;
    deploymentTarget: string;
    supportsTablet: boolean;
    appleTeamId?: string;
    associatedDomains?: string[];
    config: { usesNonExemptEncryption: boolean };
    infoPlist: Record<string, unknown>;
    privacyManifests: { NSPrivacyTracking: boolean; NSPrivacyTrackingDomains: string[]; NSPrivacyAccessedAPITypes: { NSPrivacyAccessedAPIType: string; NSPrivacyAccessedAPITypeReasons: string[] }[] };
  };
  plugins: (string | [string, Record<string, unknown>])[];
};

function loadConfig(env: Partial<Record<(typeof ENV_KEYS)[number], string>> = {}): Cfg {
  const saved = Object.fromEntries(ENV_KEYS.map((k) => [k, process.env[k]]));
  for (const k of ENV_KEYS) delete process.env[k];
  Object.assign(process.env, env);
  try {
    let cfg: Cfg | undefined;
    jest.isolateModules(() => {
      cfg = require("../app.config").default as Cfg;
    });
    return cfg!;
  } finally {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  }
}
const plugin = (cfg: Cfg, name: string) => cfg.plugins.find((p) => (Array.isArray(p) ? p[0] : p) === name);

describe("iOS app config (prototype, nothing signed)", () => {
  test("iOS is declared next to Android, with the Android package mirrored as the proposed bundle id", () => {
    const cfg = loadConfig();
    expect(cfg.platforms).toEqual(["android", "ios"]);
    expect(cfg.ios.bundleIdentifier).toBe("fr.titanapp.app");
    expect(cfg.ios.bundleIdentifier).toBe(cfg.android.package);
    expect(cfg.ios.buildNumber).toBe("1");
    expect(cfg.ios.supportsTablet).toBe(false);
    expect(cfg.ios.config.usesNonExemptEncryption).toBe(false);
    expect(cfg.ios.infoPlist.CFBundleDevelopmentRegion).toBe("fr");
  });

  test("the deployment target is the Expo SDK 57 floor (16.4): a lower one breaks pod install", () => {
    const cfg = loadConfig();
    expect(cfg.ios.deploymentTarget).toBe("16.4");
    const podspec = fs.readFileSync(path.join(root, "node_modules/expo-modules-core/ExpoModulesCore.podspec"), "utf8");
    expect(podspec).toMatch(/:ios\s*=>\s*'16\.4'/);
  });

  test("no Apple team is guessed: universal links are only declared with a valid TITAN_APPLE_TEAM_ID", () => {
    expect(loadConfig().ios.appleTeamId).toBeUndefined();
    expect(loadConfig().ios.associatedDomains).toBeUndefined();
    expect(loadConfig({ TITAN_APPLE_TEAM_ID: "not-a-team" }).ios.associatedDomains).toBeUndefined();
    const withTeam = loadConfig({ TITAN_APPLE_TEAM_ID: "ABCDE12345" });
    expect(withTeam.ios.appleTeamId).toBe("ABCDE12345");
    expect(withTeam.ios.associatedDomains).toEqual(["applinks:titan-app.fr"]);
  });

  test("bundle id and build number can be set per build", () => {
    const cfg = loadConfig({ TITAN_IOS_BUNDLE_ID: "fr.titanapp.app.beta", TITAN_IOS_BUILD_NUMBER: "42" });
    expect(cfg.ios.bundleIdentifier).toBe("fr.titanapp.app.beta");
    expect(cfg.ios.buildNumber).toBe("42");
    expect(loadConfig({ TITAN_IOS_BUILD_NUMBER: "abc" }).ios.buildNumber).toBe("1");
  });

  test("privacy manifest: no tracking, and every required-reason category React Native/Expo use is declared", () => {
    const pm = loadConfig().ios.privacyManifests;
    expect(pm.NSPrivacyTracking).toBe(false);
    expect(pm.NSPrivacyTrackingDomains).toEqual([]);
    const types = Object.fromEntries(pm.NSPrivacyAccessedAPITypes.map((t) => [t.NSPrivacyAccessedAPIType, t.NSPrivacyAccessedAPITypeReasons]));
    expect(types.NSPrivacyAccessedAPICategoryUserDefaults).toContain("CA92.1");
    expect(types.NSPrivacyAccessedAPICategoryFileTimestamp).toContain("C617.1");
    expect(types.NSPrivacyAccessedAPICategorySystemBootTime).toContain("35F9.1");
    expect(types.NSPrivacyAccessedAPICategoryDiskSpace).toContain("E174.1");
  });

  test("location: when-in-use only, no 'always' text, background mode on (decision A3); motion text for the step counter (E5)", () => {
    const loc = plugin(loadConfig(), "expo-location") as [string, Record<string, unknown>];
    expect(typeof loc[1].locationWhenInUsePermission).toBe("string");
    expect(loc[1].locationAlwaysAndWhenInUsePermission).toBe(false);
    expect(loc[1].locationAlwaysPermission).toBe(false);
    // expo-location's startLocationUpdatesAsync throws on iOS without the `location` background mode.
    expect(loc[1].isIosBackgroundLocationEnabled).toBe(true);
    const swift = fs.readFileSync(path.join(root, "node_modules/expo-location/ios/LocationModule.swift"), "utf8");
    expect(swift).toMatch(/hasBackgroundModeEnabled\("location"\)/);
    expect(loc[1].motionUsagePermission).toMatch(/^TITAN .*pas/);
    for (const l of ["fr", "en", "de"]) expect(JSON.parse(fs.readFileSync(path.join(root, `locales/${l}.json`), "utf8")).ios.NSMotionUsageDescription).toMatch(/^TITAN /);
    // Android keeps its foreground service exactly as before.
    expect(loc[1].isAndroidForegroundServiceEnabled).toBe(true);
    expect(loc[1].isAndroidBackgroundLocationEnabled).toBe(false);
  });

  test("Face ID is never declared, and the iOS clean-up plugin is registered FIRST (so its mods run last)", () => {
    const cfg = loadConfig();
    expect(plugin(cfg, "expo-secure-store")).toEqual(["expo-secure-store", { faceIDPermission: false }]);
    expect(cfg.plugins[0]).toBe("./plugins/with-ios-hygiene");
  });
});

describe("iOS clean-up plugin", () => {
  const { cleanInfoPlist, cleanEntitlements } = require("../plugins/with-ios-hygiene");

  test("drops the unused background fetch mode but keeps the location mode", () => {
    expect(cleanInfoPlist({ UIBackgroundModes: ["fetch"] })).toEqual({});
    expect(cleanInfoPlist({ UIBackgroundModes: ["fetch", "location"] })).toEqual({ UIBackgroundModes: ["location"] });
    expect(cleanInfoPlist({ CFBundleName: "TITAN" })).toEqual({ CFBundleName: "TITAN" });
  });

  test("drops the push entitlement: TITAN only schedules local notifications", () => {
    expect(cleanEntitlements({ "aps-environment": "development" })).toEqual({});
    expect(cleanEntitlements({ "com.apple.developer.associated-domains": ["applinks:titan-app.fr"] })).toEqual({ "com.apple.developer.associated-domains": ["applinks:titan-app.fr"] });
  });
});

/* N8: the notices of the Cordée. Nothing changes in a build made as today; the two pieces a build needs come together or not at all. */
describe("notices on the phone", () => {
  const PROJET = "00000000-0000-4000-8000-000000000000";
  type Avis = Cfg & { extra: { push?: string }; android: { googleServicesFile?: string } };
  afterEach(() => { delete process.env.TITAN_EXPO_PROJECT_ID; });

  test("a build made as today receives none: no project, no Firebase file, no push right", () => {
    for (const env of [{}, { TITAN_EXPO_PROJECT_ID: "oui" }, { TITAN_GOOGLE_SERVICES_FILE: "/tmp/google-services.json" }]) {
      const cfg = loadConfig(env) as Avis;
      expect(cfg.extra.push).toBeUndefined();
      expect(cfg.android.googleServicesFile).toBeUndefined();
    }
  });
  test("a build made with the project carries it, with the Firebase file of Android and the right of the iPhone", () => {
    const cfg = loadConfig({ TITAN_EXPO_PROJECT_ID: PROJET, TITAN_GOOGLE_SERVICES_FILE: "/tmp/google-services.json" }) as Avis;
    expect(cfg.extra.push).toBe(PROJET);
    expect(cfg.android.googleServicesFile).toBe("/tmp/google-services.json");
    const { cleanEntitlements } = require("../plugins/with-ios-hygiene");
    process.env.TITAN_EXPO_PROJECT_ID = PROJET;
    expect(cleanEntitlements({ "aps-environment": "development" })).toEqual({ "aps-environment": "production" });
    expect(cleanEntitlements({})).toEqual({ "aps-environment": "production" });
  });
});

describe("Android-only native modules stay out of the iOS app", () => {
  test("autolinking: Google Mobile Ads pod removed on iOS; expo-iap kept (StoreKit, decision A1); Android untouched", () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
    expect(pkg.expo?.autolinking).toBeUndefined();
    const iap = JSON.parse(fs.readFileSync(path.join(root, "node_modules/expo-iap/expo-module.config.json"), "utf8"));
    expect(iap.platforms).toContain("ios");
    const rn = require("../react-native.config.js");
    expect(rn.dependencies["react-native-google-mobile-ads"].platforms).toEqual({ ios: null });
    // Health Connect declares Android as its only platform; E5: the step counter is linked on iPhone too (Core Motion).
    expect(JSON.parse(fs.readFileSync(path.join(root, "modules/titan-pedometer/expo-module.config.json"), "utf8")).platforms).toEqual(["apple", "android"]);
    for (const p of ["node_modules/react-native-health-connect/expo-module.config.json"]) {
      expect(JSON.parse(fs.readFileSync(path.join(root, p), "utf8")).platforms).toEqual(["android"]);
    }
  });

  test("the store and Android-only packages are only required from their guarded modules", () => {
    // E3 (decision A1): expo-iap is the StoreKit 2 client on iPhone too, behind its own guarded module (appleBilling.ts, iOS builds
    // with EXPO_PUBLIC_TITAN_IOS_BILLING=1 only); the Google Play flow stays in playBilling.ts.
    const guarded: Record<string, string[]> = {
      "react-native-health-connect": ["src/lib/healthConnect.ts"],
      "react-native-google-mobile-ads": ["src/ads/sdk.ts"],
      "expo-iap": ["src/lib/appleBilling.ts", "src/lib/playBilling.ts"],
    };
    const files: string[] = [];
    const walk = (d: string) => fs.readdirSync(d, { withFileTypes: true }).forEach((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : /\.(ts|tsx|js)$/.test(e.name) && files.push(path.join(d, e.name))));
    walk(path.join(root, "src"));
    for (const [pkgName, owners] of Object.entries(guarded)) {
      const users = files.filter((f) => new RegExp(`(require\\(|from )["']${pkgName}["']`).test(fs.readFileSync(f, "utf8"))).map((f) => path.relative(root, f)).sort();
      expect(users).toEqual(owners);
    }
  });

  test("under the iOS platform, the shared code reports these capabilities as absent instead of crashing", () => {
    expect(Platform.OS).toBe("ios");
    const { healthConnect, _setHealthConnectForTests } = require("../src/lib/healthConnect");
    _setHealthConnectForTests(null);
    return healthConnect()
      .availability()
      .then((a: string) => {
        expect(a).toBe("unsupported");
        _setHealthConnectForTests(null);
      });
  });
});
