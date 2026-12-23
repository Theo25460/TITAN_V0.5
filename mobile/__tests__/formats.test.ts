/* TXT-04 — 2 h 24, 27,1 km, 5:11 /km: the same table as the website (tests/fixtures/formats.json), read through the entry point every native
   screen uses. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Format } from "../src/core";

const cases = JSON.parse(readFileSync(join(__dirname, "../../tests/fixtures/formats.json"), "utf8")) as {
  duree: [number | null, string][]; distance: [number | null, string][]; allure: [number, number, string][]; poids: [number, string][]; nombre: [number, number, string][];
};
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

test("numbers read the same on the website, Android and iOS", () => {
  for (const [v, expected] of cases.duree) expect(plain(Format.duration(v as number))).toBe(expected);
  for (const [v, expected] of cases.distance) expect(plain(Format.distance(v as number))).toBe(expected);
  for (const [km, minutes, expected] of cases.allure) expect(plain(Format.pace(km, minutes))).toBe(expected);
  for (const [v, expected] of cases.poids) expect(plain(Format.weight(v))).toBe(expected);
  for (const [v, digits, expected] of cases.nombre) expect(plain(Format.number(v, digits))).toBe(expected);
});
