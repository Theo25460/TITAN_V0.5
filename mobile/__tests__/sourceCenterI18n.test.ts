/* E4.1 — E4-11: the Centre des sources was French in English and German (texts of src/core/web/source-center.js shown as is).
   Every fixed text of the module has an EN and DE wording, and every state the module can produce, with its dates and counts,
   comes out without French in EN and DE; French stays byte for byte the module's own output. */
import { readFileSync } from "fs";
import { join } from "path";
import { Sources } from "../src/core";
import { setLocaleForTests } from "../src/i18n";
import { FIXED, localizeDiagnosis, sourceText } from "../src/i18n/sourceCenterText";

afterEach(() => setLocaleForTests("fr"));
const D = 86400000;
const now = Date.parse("2026-11-23T10:00:00Z");
const ago = (d: number) => new Date(now - d * D).toISOString();
const run = (o: object) => ({ started_at: ago(1), finished_at: ago(1), outcome: "ok", window_from: ago(8), window_to: ago(1), counts: { imported: 3 }, ...o });
const consent = { granted: true, granted_at: ago(60) };
const hc = (entry: object, device: object | null = { availability: "ready", access: { steps: true, exercise: true } }) => Sources.diagnose("health_connect", entry as never, { now, device: device as never, here: true });
const garmin = (entry: object) => Sources.diagnose("garmin", entry as never, { now, here: false });
const archive = (batch: object | null) => Sources.diagnose("archive", { batch } as never, { now });

/** One diagnosis per state the module can say, with dates and plural counts. */
const all = () => [
  hc({}, { availability: "unavailable", access: {} }), hc({}, { availability: "update_required", access: {} }),
  hc({}), garmin({}), Sources.diagnose("health_connect", {} as never, { now, here: false }),
  hc({ consent: { granted: false, revoked_at: ago(3) }, counts: { imported: 2 } }), hc({ consent: { granted: false } }),
  garmin({ consent: { granted: false, revoked_by: "provider", revoked_at: ago(2) }, counts: { imported: 1 } }),
  hc({ consent }, { availability: "ready", access: { steps: false, exercise: false } }),
  garmin({ consent, link: { linked: false, ended_at: ago(4) } }), garmin({ consent, link: { linked: false } }),
  hc({ consent, runs: [run({ outcome: "failed", error_code: "HC_UNAVAILABLE", started_at: ago(0.5) }), run({})] }),
  hc({ consent, runs: [run({ outcome: "failed", error_code: "WHATEVER", started_at: ago(0.5) })] }),
  hc({ consent, runs: [run({ outcome: "partial", error_code: "NETWORK", started_at: ago(0.5), counts: { imported: 1, failed: 2 } })] }),
  hc({ consent, runs: [run({ outcome: "partial", started_at: ago(0.5), counts: { imported: 2, failed: 1 } })] }),
  hc({ consent, runs: [run({ started_at: ago(10), finished_at: ago(10), window_to: ago(10) })] }),
  hc({ consent: { granted: true, granted_at: ago(5) }, runs: [run({ started_at: ago(40), finished_at: ago(40), window_to: ago(40) })] }),
  hc({ consent }),
  hc({ consent, runs: [run({ outcome: "empty", counts: {} })], counts: { review: 2 } }),
  hc({ consent, runs: [run({})], sports: [{ sport: "running", n: 2 }] }),
  hc({ consent, runs: [run({ counts: { imported: 1 }, excluded: { unmapped_type: 2, too_short: 1, refused: 1 } })] }),
  garmin({ consent, link: { linked: true } }), garmin({ consent, link: { linked: true, last_event_at: ago(20) } }),
  garmin({ consent, link: { linked: true, last_event_at: ago(1) }, counts: { imported: 4, linked: 2 } }),
  garmin({ consent, link: { linked: true, last_event_at: ago(1) }, counts: { imported: 1, linked: 1 } }),
  archive(null), archive({ status: "open", next_row: 40, total_rows: 120, file_name: "export.csv", id: "b" }),
  archive({ status: "withdrawn", withdrawn_at: ago(3) }), archive({ status: "done", finished_at: ago(2), counts: { added: 1 } }),
  archive({ status: "done", finished_at: ago(2), counts: { added: 7 } }),
  Sources.diagnose("gpx", null as never, { now }),
].map((d) => d!);
const texts = (d: ReturnType<typeof all>[number]) => [d.name, d.label, d.detail, d.collect, d.replayNote, d.withdraw, d.coverage.rule,
  ...d.coverage.fields.flatMap((f) => [f.label, f.note]), ...d.exclusions.map((e) => e.label), ...d.actions.map((a) => a.label), d.lastSuccessText, d.lastAttemptText].filter((x): x is string => !!x);
const withdrawLines = () => (["health_connect", "garmin"] as const).flatMap((s) => [0, 1, 3].flatMap((n) => Sources.withdrawText(s, { counts: { imported: n } } as never)));
const FRENCH = /[éèêàùç]|\b(séances?|lecture|aujourd|ton|tes|reçues?|depuis|le|et|octobre|novembre)\b/i;
/** Plural fragments of the module's sentences, translated with their sentence by the rules. */
const FRAGMENT = /^(séances? (ajoutées?|confirmées?|reçues?|déjà importées? rest(e|ent))|non confirmées?|activités?)$|^\}/;

test("every fixed text of the module has its EN and DE wording", () => {
  const src = readFileSync(join(__dirname, "../src/core/web/source-center.js"), "utf8");
  const literals = [...src.matchAll(/"([^"\n]*[a-zà-ÿ’][^"\n]*)"/g)].map((m) => m[1])
    .filter((s) => /[A-ZÀ-Ÿa-zà-ÿ’]{2,}/.test(s) && /[ éèàêôûç’]|^[A-ZÉ][a-zé]+$/.test(s) && !/^[a-z_]+$/.test(s) && !/^(use strict|fr-FR|numeric|2-digit|short|long|running|undefined)$/.test(s));
  const missing = literals.filter((s) => !FIXED[s] && !FRAGMENT.test(s) && !/^(Fréquence|Garmin|Distance|Sport)$/.test(s) && FRENCH.test(s));
  expect(missing).toEqual([]);
});

test.each(["en", "de"] as const)("every state of the centre comes out without French in %s", (lang) => {
  setLocaleForTests(lang);
  const left = [...all().flatMap((d) => texts(localizeDiagnosis(d))), ...withdrawLines().map(sourceText)].filter((s) => FRENCH.test(s.replace(/Garmin Connect|TITAN/g, "")));
  expect(left).toEqual([]);
});

test("French is the module's own output, untouched", () => {
  setLocaleForTests("fr");
  for (const d of all()) expect(localizeDiagnosis(d)).toBe(d);
  expect(withdrawLines().map(sourceText)).toEqual(withdrawLines());
});

test("dates and counts are carried into the sentence", () => {
  setLocaleForTests("en");
  const gap = localizeDiagnosis(hc({ consent: { granted: true, granted_at: ago(5) }, runs: [run({ started_at: ago(40), finished_at: ago(40), window_to: ago(40) })] }));
  expect(gap.label).toBe("To resume");
  expect(gap.detail).toMatch(/^Last successful reading: 14 Oct(ober)?,? .*The period from \d{1,2} October to today has not been read again\. Before 24 October, Health Connect can no longer give anything/);
  const expired = localizeDiagnosis(hc({ consent }, { availability: "ready", access: { steps: false, exercise: false } }));
  expect(expired.label).toBe("Authorisation expired");
  expect(expired.detail).toMatch(/removed in Health Connect, or reset by Android after a long period of inactivity/);
  setLocaleForTests("de");
  const done = localizeDiagnosis(archive({ status: "done", finished_at: ago(2), counts: { added: 7 } }));
  expect(done.detail).toBe("Letztes Paket am 21. November abgeschlossen: 7 Einheiten hinzugefügt.");
  const garminOk = localizeDiagnosis(garmin({ consent, link: { linked: true, last_event_at: ago(1) }, counts: { imported: 4, linked: 2 } }));
  expect(garminOk.detail).toMatch(/^Letzte empfangene Aktivität: 22\. Nov\.?,? 10:00\. 4 Aktivitäten in deinem Journal, 2 mit einer bereits eingetragenen Einheit verknüpft\.$/);
  expect(garminOk.actions.length).toBe(0);
  const hcOk = localizeDiagnosis(hc({ consent, runs: [run({})] }));
  expect(hcOk.actions.map((a) => (a as { frLabel?: string }).frLabel)).toContain("Relire maintenant");
  expect(hcOk.actions.map((a) => a.label)).toContain("Jetzt neu lesen");
});
