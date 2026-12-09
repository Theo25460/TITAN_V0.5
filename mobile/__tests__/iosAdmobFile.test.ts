/* E3 — the one file of iPhone AdMob identifiers (config/ios-admob.json) and its check (npm run ios:ads:check). */
import { readFileSync } from "fs";
import * as path from "path";

const UNITS = ["TITAN_iOS_Banner_Dashboard", "TITAN_iOS_Banner_Statistics", "TITAN_iOS_Native_Feed", "TITAN_iOS_Native_Dashboard", "TITAN_iOS_Rewarded_RPG"];

// E5: the owner's identifiers from AdMob › Apps › TITAN (iOS), e-mail of 09/12/2026. Public by design; never the Android ones.
const OWNER = {
  appId: "ca-app-pub-8126986266950187~1249706630",
  units: {
    TITAN_iOS_Banner_Dashboard: "ca-app-pub-8126986266950187/6142940665",
    TITAN_iOS_Banner_Statistics: "ca-app-pub-8126986266950187/2179644920",
    TITAN_iOS_Native_Feed: "ca-app-pub-8126986266950187/8410011355",
    TITAN_iOS_Native_Dashboard: "ca-app-pub-8126986266950187/1573140261",
    TITAN_iOS_Rewarded_RPG: "ca-app-pub-8126986266950187/9531521331",
  },
};

test("the committed file holds the five unit names with the owner's iPhone identifiers, exactly", () => {
  const file = JSON.parse(readFileSync(path.join(__dirname, "../config/ios-admob.json"), "utf8"));
  expect(Object.keys(file.units)).toEqual(UNITS);
  expect(file.appId).toBe(OWNER.appId);
  expect(file.units).toEqual(OWNER.units);
  const android = readFileSync(path.join(__dirname, "../src/ads/adIds.ts"), "utf8") + readFileSync(path.join(__dirname, "../app.config.ts"), "utf8");
  for (const id of [file.appId, ...Object.values(file.units)]) expect(android).not.toContain(id as string);
});

test("the app reads its live ids from that file by unit name (a build variable wins); a test build never requests them", () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ids = require("../src/ads/iosAdIds") as typeof import("../src/ads/iosAdIds");
  const file = JSON.parse(readFileSync(path.join(__dirname, "../config/ios-admob.json"), "utf8"));
  const live = ids._liveUnitsForTests();
  for (const [unit, name] of Object.entries(ids.IOS_UNIT_NAMES)) expect(live[unit as keyof typeof live]).toBe(ids.validLiveUnit(file.units[name] || undefined));
  expect(ids.iosUnitId("feedNative", "test")).toBe(ids.IOS_TEST_UNITS.native);
});
// The rules of the check itself (Android ids, test ids, publisher, duplicates, live completeness) are tested in tests/ios-admob-check.test.mjs.
