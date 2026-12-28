/* C2 — language resolution, explicit fallback, plurals and local formats. */
import { Format, Sports } from "../src/core";
import { formatNumber, missingKeys, pluralCategory, resetMissingKeys, resolveDeviceLocale, rich, setLocaleForTests, t, getLocale } from "../src/i18n";
import { CATALOGS } from "../src/i18n/messages";
import { SPORT_NAMES } from "../src/i18n/sports";

afterEach(() => setLocaleForTests("fr"));

describe("language of the app", () => {
  test("the test phone is French (reference language)", () => expect(getLocale()).toBe("fr"));
  test("first phone language TITAN speaks wins, with its regional tag", () => {
    expect(resolveDeviceLocale([{ languageCode: "es", languageTag: "es-ES" }, { languageCode: "de", languageTag: "de-AT" }])).toEqual({ locale: "de", tag: "de-AT" });
    expect(resolveDeviceLocale([{ languageCode: "en", languageTag: "en-US" }])).toEqual({ locale: "en", tag: "en-US" });
  });
  test("a phone in a language TITAN does not speak gets English, explicitly", () => {
    expect(resolveDeviceLocale([{ languageCode: "it", languageTag: "it-IT" }])).toEqual({ locale: "en", tag: "en-GB" });
    expect(resolveDeviceLocale([])).toEqual({ locale: "en", tag: "en-GB" });
  });
});

describe("t()", () => {
  test("translates and fills placeholders", () => {
    expect(t("common.cancel")).toBe("Annuler");
    setLocaleForTests("en");
    expect(t("common.cancel")).toBe("Cancel");
    setLocaleForTests("de");
    expect(t("language.systemHint", { language: "Deutsch" })).toContain("Deutsch");
  });
  test("plurals follow each language's rule and write the count with local digits", () => {
    expect(t("common.sessions", { count: 0 })).toBe("0 séance");
    expect(t("common.sessions", { count: 1 })).toBe("1 séance");
    expect(t("common.sessions", { count: 1250 })).toBe("1\u00a0250 séances");
    setLocaleForTests("en");
    expect(t("common.sessions", { count: 0 })).toBe("0 sessions");
    expect(t("common.sessions", { count: 1 })).toBe("1 session");
    expect(t("common.sessions", { count: 1250 })).toBe("1,250 sessions");
    setLocaleForTests("de");
    expect(t("common.sessions", { count: 1 })).toBe("1 Einheit");
    expect(t("common.sessions", { count: 1250 })).toBe("1.250 Einheiten");
    expect(pluralCategory(1.5, "fr")).toBe("one");
    expect(pluralCategory(1.5, "en")).toBe("other");
  });
  test("a sentence missing in German falls back to French (never to the key) and is recorded", () => {
    setLocaleForTests("de");
    resetMissingKeys();
    const saved = CATALOGS.de["common.cancel"];
    delete CATALOGS.de["common.cancel"];
    try {
      expect(t("common.cancel")).toBe("Annuler");
      expect(missingKeys()).toEqual(["de:common.cancel"]);
    } finally {
      CATALOGS.de["common.cancel"] = saved;
    }
  });
  test("rich() keeps React nodes in place", () => {
    const node = rich("language.systemHint", { language: "<b>" }) as { props: { children: unknown[] } };
    expect(node.props.children).toHaveLength(3);
  });
});

describe("local formats (stored values unchanged)", () => {
  const d = new Date(2026, 8, 12, 7, 5);
  test("French output is the website's own", () => {
    expect(Format.duration(95)).toBe("1 h 35");
    expect(Format.distance(12.34)).toBe("12,3 km");
    expect(Format.number(1234.5, 1)).toBe("1\u00a0234,5");
  });
  test("English", () => {
    setLocaleForTests("en", "en-GB");
    expect(Format.duration(95)).toBe("1 h 35 min");
    expect(Format.distance(12.34)).toBe("12.3 km");
    expect(Format.distance(0.85)).toBe("850 m");
    expect(Format.number(1234.5, 1)).toBe("1,234.5");
    expect(Format.relativeDay(new Date(), new Date())).toBe("today");
    expect(Format.relativeDay(d, new Date(2026, 11, 7))).toBe("12 Sept");
    expect(Format.recordValue("reps", 12)).toBe("12 reps");
    expect(Format.pace(10, 52)).toBe("5:12 /km");
  });
  test("German", () => {
    setLocaleForTests("de", "de-DE");
    expect(Format.duration(95)).toBe("1 Std. 35 Min.");
    expect(Format.hours(570)).toBe("9,5 Std.");
    expect(Format.distance(12.34)).toBe("12,3 km");
    expect(Format.number(1234.5, 1)).toBe("1.234,5");
    expect(Format.relativeDay(new Date(Date.now() - 86_400_000), new Date())).toBe("gestern");
    expect(Format.longDate(d)).toBe("Samstag, 12. September");
    expect(Format.fullDay(d, d)).toBe("Samstag, 12. September");
    expect(Format.fullDay("2020-01-01T12:00:00", d)).toBe("Mittwoch, 1. Januar 2020");
    expect(Format.time(d)).toBe("07:05");
    expect(formatNumber(0.5, 1)).toBe("0,5");
  });
});

describe("sports: names translated, ids untouched", () => {
  test("label follows the language, the id and the family do not", () => {
    const fr = Sports.label("running");
    setLocaleForTests("en");
    const en = Sports.label("running");
    setLocaleForTests("de");
    const de = Sports.label("running");
    expect(new Set([fr, en, de]).size).toBe(3);
    expect(Sports.all().find((s) => s.id === "running")?.label).toBe(de);
    expect(Sports.familyOf("running")).toBe("endurance");
  });
  test("every catalogue sport has an English and a German name of its own", () => {
    const ids = Sports.all().map((s) => s.id);
    expect(ids.length).toBeGreaterThanOrEqual(260);
    for (const lang of ["en", "de"] as const) expect(ids.filter((id) => !SPORT_NAMES[lang][id]?.trim())).toEqual([]);
  });
  test("search finds a sport by its name in the app language", () => {
    setLocaleForTests("de");
    expect(Sports.search("Schwimm").map((s) => s.id)).toContain("swimming");
    setLocaleForTests("en");
    expect(Sports.search("swim").map((s) => s.id)).toContain("swimming");
  });
});

describe("translated website pages", () => {
  const { localizedWebUrl } = require("../src/lib/webHub");
  afterEach(() => setLocaleForTests("fr"));
  it("links help and legal pages to their EN/DE version and keeps the French address otherwise", () => {
    setLocaleForTests("fr");
    expect(localizedWebUrl("https://titan-app.fr/service")).toBe("https://titan-app.fr/service");
    setLocaleForTests("en");
    expect(localizedWebUrl("https://titan-app.fr/service")).toBe("https://titan-app.fr/en/support");
    expect(localizedWebUrl("https://titan-app.fr/legal_cgu")).toBe("https://titan-app.fr/legal_cgu");
    setLocaleForTests("de");
    expect(localizedWebUrl("https://titan-app.fr/supprimer-mon-compte#etapes")).toBe("https://titan-app.fr/de/konto-loeschen#etapes");
    expect(localizedWebUrl("https://titan-app.fr/legal_privacy")).toBe("https://titan-app.fr/de/datenschutz");
  });
});
