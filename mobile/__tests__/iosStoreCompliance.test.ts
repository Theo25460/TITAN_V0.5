/* V2.1 / C3 — App Store acceptance checks that do not need a device (docs/C3_TESTFLIGHT_SORTIE_IOS.md).
   - 2.3.10: the iPhone app and its App Store listing name no other mobile platform or store (Google Play, Android, Health Connect).
   - 5.1 / App Privacy: the privacy manifest declares the collected data types, none for tracking, and they match the C3 answers.
   - 3.1.1: no price, purchase or "other way to buy" text in the iOS-only messages or the App Store listing. */
import * as fs from "fs";
import * as path from "path";
import { CATALOGS } from "../src/i18n/messages";

const OTHER_PLATFORM = /Google Play|Play Store|Play-Store|Android|Santé Connect|Health Connect/i;
/* E3: the iPhone app can show ads (EXPO_PUBLIC_TITAN_IOS_ADS). The ad provider is named where the law wants it named — the privacy
   summary — and nowhere else in the iOS wording: it is a provider, not another store or platform (2.3.10). */
const AD_PROVIDER = /AdMob/i;
const AD_PROVIDER_ALLOWED = ["settings.legal.summaryAdsIos", "settings.privacy.adsNoteIos"];
const ROOT = path.join(__dirname, "..");
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("iOS-only messages", () => {
  const iosKeys = Object.keys(CATALOGS.fr).filter((k) => /Ios$/.test(k));
  test("there are iOS variants to check", () => expect(iosKeys.length).toBeGreaterThan(20));
  test.each(["fr", "en", "de"] as const)("%s: no other store or platform named in an iOS variant", (lang) => {
    const bad = iosKeys.filter((k) => OTHER_PLATFORM.test(JSON.stringify((CATALOGS[lang] as Record<string, unknown>)[k])));
    expect(bad).toEqual([]);
  });
  test.each(["fr", "en", "de"] as const)("%s: the ad provider is named in the two privacy texts only", (lang) => {
    const named = iosKeys.filter((k) => AD_PROVIDER.test(JSON.stringify((CATALOGS[lang] as Record<string, unknown>)[k])));
    expect(named.sort()).toEqual(AD_PROVIDER_ALLOWED);
  });
  test.each(["fr", "en", "de"] as const)("%s: no price or purchase call to action in an iOS variant", (lang) => {
    const bad = iosKeys.filter((k) => /€|\$|£|\bprix\b|\bprice\b|\bPreis\b|achète|buy now|kaufen/i.test(JSON.stringify((CATALOGS[lang] as Record<string, unknown>)[k])));
    expect(bad).toEqual([]);
  });
});

describe("screens reachable on iOS pick the iOS wording", () => {
  test.each([
    ["src/screens/settings/DeleteAccountScreen.tsx", "settings.delete.subscriptionIos"],
    ["src/screens/settings/TitanPlusScreen.tsx", "settings.plus.iosFree"],
    ["src/screens/settings/HistoryImportScreen.tsx", "Ios.${code}"],
  ])("%s uses %s on iOS", (file, key) => {
    const src = read(file);
    expect(src).toContain(key);
    expect(src).toMatch(/Platform\.OS === "ios"/);
  });
  // L3 : Carrière est devenue une période de Statistiques ; les mots de Progrès sont les mêmes sur les deux téléphones et ne nomment aucune plateforme.
  test.each(["fr", "en", "de"] as const)("%s: Progrès names no store or platform, whatever the phone", (lang) => {
    const mots = Object.entries(CATALOGS[lang] as Record<string, unknown>).filter(([k]) => k.startsWith("progres."));
    expect(mots.length).toBeGreaterThan(150);
    expect(mots.filter(([, v]) => OTHER_PLATFORM.test(JSON.stringify(v))).map(([k]) => k)).toEqual([]);
  });
  // E3 (C2-P2-7): the dynamic iOS variants (import reasons) are not named *Ios at the end of the key.
  test.each(["fr", "en", "de"] as const)("%s: dynamic iOS variants name no other store or platform", (lang) => {
    const cat = CATALOGS[lang] as Record<string, unknown>;
    const keys = Object.keys(cat).filter((k) => /\.reasonIos\./.test(k));
    expect(keys.length).toBeGreaterThanOrEqual(1);
    expect(keys.filter((k) => OTHER_PLATFORM.test(JSON.stringify(cat[k])))).toEqual([]);
  });
});

describe("App Store listings (fr, en, de)", () => {
  const blocks = (lang: string) => [...read(`docs/store/app-store.${lang}.md`).matchAll(/```text\n([\s\S]*?)```/g)].map((m) => m[1]);
  test.each(["fr", "en", "de"])("%s: listing fields name no other store or platform and no price", (lang) => {
    const fields = blocks(lang);
    expect(fields.length).toBeGreaterThanOrEqual(8);
    expect(fields.filter((f) => OTHER_PLATFORM.test(f) || /€|\$|£/.test(f))).toEqual([]);
  });
  test.each(["fr", "en", "de"])("%s: support, privacy and marketing URLs are pages of the website in this repository", (lang) => {
    const text = read(`docs/store/app-store.${lang}.md`);
    const urls = [...text.matchAll(/```text\n(https:\/\/titan-app\.fr\/[^\s`]*)\n```/g)].map((m) => m[1]);
    expect(urls).toHaveLength(3);
    for (const u of urls) {
      const p = new URL(u).pathname.replace(/^\//, "");
      const file = p === "" || p.endsWith("/") ? `${p}index.html` : `${p}.html`;
      expect([u, fs.existsSync(path.join(ROOT, "..", file))]).toEqual([u, true]);
    }
  });
});

describe("privacy manifest (PrivacyInfo.xcprivacy source)", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const config = require("../app.config").default;
  const manifest = config.ios.privacyManifests;
  // E3 (C1-13): AsyncStorage keeps its files out of the iCloud backup unless the Info.plist says otherwise (library default, read in
  // RNCAsyncStorage.mm of 2.2.0). The fresh-install check of src/lib/secureStorage.ts relies on it.
  test("AsyncStorage stays out of the iCloud backup", () => {
    expect((config.ios.infoPlist ?? {}).RCTAsyncStorageExcludeFromBackup).not.toBe(false);
  });
  test("no tracking, no tracking domain", () => {
    expect(manifest.NSPrivacyTracking).toBe(false);
    expect(manifest.NSPrivacyTrackingDomains).toEqual([]);
  });
  /* The build with ads and purchases is read in iosAdsConfig.test.ts. What the app stores of its owner's health is asked by src/data/accords.ts. */
  test("the collected data types of the App Privacy answers, one entry each, never for tracking, app functionality only", () => {
    const types = manifest.NSPrivacyCollectedDataTypes as { NSPrivacyCollectedDataType: string; NSPrivacyCollectedDataTypeLinked: boolean; NSPrivacyCollectedDataTypeTracking: boolean; NSPrivacyCollectedDataTypePurposes: string[] }[];
    const name = (d: (typeof types)[number]) => d.NSPrivacyCollectedDataType.replace("NSPrivacyCollectedDataType", "");
    expect(types.map(name).sort()).toEqual([
      "CrashData", "EmailAddress", "EmailsOrTextMessages", "Fitness", "GameplayContent", "Health", "OtherDataTypes", "OtherUserContent", "PreciseLocation", "UserID",
    ]);
    // A report of an error carries no account: the only kind of data that is not linked.
    for (const d of types) {
      expect([name(d), d.NSPrivacyCollectedDataTypeLinked]).toEqual([name(d), name(d) !== "CrashData"]);
      expect(d.NSPrivacyCollectedDataTypeTracking).toBe(false);
      expect(d.NSPrivacyCollectedDataTypePurposes).toEqual(["NSPrivacyCollectedDataTypePurposeAppFunctionality"]);
    }
  });
  test("the guide of the consoles names every kind of data the build with ads and purchases declares", () => {
    const guide = read("docs/DECLARATIONS_DONNEES.md");
    const source = [...read("app.config.ts").matchAll(/collected\("([A-Za-z]+)"/g)].map((m) => m[1]);
    expect(source).toHaveLength(16);
    expect(source.filter((type) => !guide.includes(`\`${type}\``))).toEqual([]);
  });
});
