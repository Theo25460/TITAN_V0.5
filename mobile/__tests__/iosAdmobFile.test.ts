/* E3 — the one file of iPhone AdMob identifiers (config/ios-admob.json) and its check (npm run ios:ads:check). */
import { readFileSync } from "fs";
import * as path from "path";

const UNITS = ["TITAN_iOS_Banner_Dashboard", "TITAN_iOS_Banner_Statistics", "TITAN_iOS_Native_Feed", "TITAN_iOS_Native_Dashboard", "TITAN_iOS_Rewarded_RPG"];

test("the committed file holds the five unit names and no identifier yet (nothing is ever guessed)", () => {
  const file = JSON.parse(readFileSync(path.join(__dirname, "../config/ios-admob.json"), "utf8"));
  expect(Object.keys(file.units)).toEqual(UNITS);
  expect(file.appId).toBe("");
  expect(Object.values(file.units).every((v) => v === "")).toBe(true);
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
