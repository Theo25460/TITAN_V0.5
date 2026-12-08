/* V2.1 / C3 — App Store acceptance checks that do not need a device (docs/C3_TESTFLIGHT_SORTIE_IOS.md).
   - 2.3.10: the iPhone app and its App Store listing name no other mobile platform or store (Google Play, Android, Health Connect).
   - 5.1 / App Privacy: the privacy manifest declares the collected data types, none for tracking, and they match the C3 answers.
   - 3.1.1: no price, purchase or "other way to buy" text in the iOS-only messages or the App Store listing. */
import * as fs from "fs";
import * as path from "path";
import { CATALOGS } from "../src/i18n/messages";

const OTHER_PLATFORM = /Google Play|Play Store|Play-Store|Android|Santé Connect|Health Connect|AdMob/i;
const ROOT = path.join(__dirname, "..");
const read = (f: string) => fs.readFileSync(path.join(ROOT, f), "utf8");

describe("iOS-only messages", () => {
  const iosKeys = Object.keys(CATALOGS.fr).filter((k) => /Ios$/.test(k));
  test("there are iOS variants to check", () => expect(iosKeys.length).toBeGreaterThan(20));
  test.each(["fr", "en", "de"] as const)("%s: no other store or platform named in an iOS variant", (lang) => {
    const bad = iosKeys.filter((k) => OTHER_PLATFORM.test(JSON.stringify((CATALOGS[lang] as Record<string, unknown>)[k])));
    expect(bad).toEqual([]);
  });
  test.each(["fr", "en", "de"] as const)("%s: no price or purchase call to action in an iOS variant", (lang) => {
    const bad = iosKeys.filter((k) => /€|\$|£|\bprix\b|\bprice\b|\bPreis\b|achète|buy now|kaufen/i.test(JSON.stringify((CATALOGS[lang] as Record<string, unknown>)[k])));
    expect(bad).toEqual([]);
  });
});

describe("screens reachable on iOS pick the iOS wording", () => {
  test.each([
    ["src/screens/settings/DeleteAccountScreen.tsx", "settings.delete.subscriptionIos"],
    ["src/screens/progress/CareerScreen.tsx", "progress.career.caloriesIos"],
    ["src/screens/settings/TitanPlusScreen.tsx", "settings.plus.iosFree"],
  ])("%s uses %s on iOS", (file, key) => {
    const src = read(file);
    expect(src).toContain(key);
    expect(src).toMatch(/Platform\.OS === "ios"/);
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
  test("no tracking, no tracking domain", () => {
    expect(manifest.NSPrivacyTracking).toBe(false);
    expect(manifest.NSPrivacyTrackingDomains).toEqual([]);
  });
  test("the five collected data types of the App Privacy answers, linked, never for tracking, app functionality only", () => {
    const types = manifest.NSPrivacyCollectedDataTypes;
    expect(types.map((d: { NSPrivacyCollectedDataType: string }) => d.NSPrivacyCollectedDataType).sort()).toEqual([
      "NSPrivacyCollectedDataTypeEmailAddress",
      "NSPrivacyCollectedDataTypeFitness",
      "NSPrivacyCollectedDataTypeOtherUserContent",
      "NSPrivacyCollectedDataTypePreciseLocation",
      "NSPrivacyCollectedDataTypeUserID",
    ]);
    for (const d of types) {
      expect(d.NSPrivacyCollectedDataTypeLinked).toBe(true);
      expect(d.NSPrivacyCollectedDataTypeTracking).toBe(false);
      expect(d.NSPrivacyCollectedDataTypePurposes).toEqual(["NSPrivacyCollectedDataTypePurposeAppFunctionality"]);
    }
  });
});
