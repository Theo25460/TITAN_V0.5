/* TXT-04 — 2 h 24, 27,1 km, 5:11 /km: the same table as the website (tests/fixtures/formats.json), read through the entry point every native
   screen uses. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Format } from "../src/core";
import { setLocaleForTests } from "../src/i18n";
import { keepTogether, textChildren } from "../src/ui/keepTogether";

const cases = JSON.parse(readFileSync(join(__dirname, "../../tests/fixtures/formats.json"), "utf8")) as {
  duree: [number | null, string][]; distance: [number | null, string][]; allure: [number, number, string][]; poids: [number, string][]; nombre: [number, number, string][]; insecables: [string, string][];
};
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, " ");

test("numbers read the same on the website, Android and iOS", () => {
  for (const [v, expected] of cases.duree) expect(plain(Format.duration(v as number))).toBe(expected);
  for (const [v, expected] of cases.distance) expect(plain(Format.distance(v as number))).toBe(expected);
  for (const [km, minutes, expected] of cases.allure) expect(plain(Format.pace(km, minutes))).toBe(expected);
  for (const [v, expected] of cases.poids) expect(plain(Format.weight(v))).toBe(expected);
  for (const [v, digits, expected] of cases.nombre) expect(plain(Format.number(v, digits))).toBe(expected);
});

test("a number and its unit never part at the end of a line (« ~ » marks the non-breaking space)", () => {
  for (const [given, expected] of cases.insecables) expect(keepTogether(given)).toBe(expected.replaceAll("~", "\u00a0"));
  expect(textChildren([14, " km", null, " en ", "2 h 24"])).toBe("14\u00a0km en 2\u00a0h\u00a024");
});

test("R3: a weight keeps its two decimals in the three languages", () => {
  try {
    for (const [locale, expected] of [["fr", "61,25 kg"], ["en", "61.25 kg"], ["de", "61,25 kg"]] as const) {
      setLocaleForTests(locale);
      expect(plain(Format.weight(61.25))).toBe(expected);
      expect(plain(Format.recordValue("kg", 61.25))).toBe(expected);
    }
  } finally { setLocaleForTests("fr"); }
});
