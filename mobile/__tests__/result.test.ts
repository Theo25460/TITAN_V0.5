/* L2 (SEA-21 to SEA-25): the result of a session, in the same words and by the same rules as the website (js/app/moment.js).
   The sport first, then one useful sentence or nothing, then the XP and the beacon. */
import "../src/core";
import { Sports } from "../src/core";
import type { AdventureSnapshot, TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import entry from "../src/i18n/messages/entry";
import { resultBeacon, resultMeasures, resultSentence, resultXp, estimatedXp } from "../src/lib/result";

const NOW = new Date("2026-12-23T19:00:00");
let n = 0;
const make = (sport: string, day: string, fields: Record<string, unknown> = {}, details: Record<string, unknown> = {}): TrainingLog => {
  n += 1;
  return { id: `s${n}`, client_event_id: `e${n}`, sport, date: new Date(`${day}T18:30:00`).toISOString(), created_at: new Date(`${day}T18:31:00`).toISOString(), unit: "km", val: 0, xp: 0, syncStatus: "confirmed", details, ...fields } as unknown as TrainingLog;
};
const run = (day: string, km: number, min: number, more: Record<string, unknown> = {}) => make("running", day, { val: km, ...more }, { duration: min });
const lift = (day: string, kg: number, reps: number, name = "Développé couché") => make("weightlifting", day, { unit: "min", val: 45 }, { duration: 45, exercises: [{ name, kind: "weighted", setRows: [{ weight: kg, reps }, { weight: kg, reps }], volume: kg * reps * 2, totalReps: reps * 2 }] });
const flat = (s: string) => s.replace(/[\s  ]+/g, " ").trim();
const sentence = (log: TrainingLog, logs: TrainingLog[], week: { target: number; pauses: string[] } | null = null) => { const p = resultSentence(log, { logs, week, now: NOW }); return p && flat(`${p.strong}${p.rest}`); };
beforeEach(() => setLocaleForTests("fr"));

test("SEA-21, SEA-22: the first figure is a measure of the sport; three others at most, never the effort just given", () => {
  const cases: [TrainingLog, [string, string], string[]][] = [
    [run("2026-12-23", 8.2, 45.17), ["8,2", "km"], ["Durée", "Allure"]],
    [make("running", "2026-12-23", { val: 8.2 }, { duration: 45, elevation: 86, bio: { rpe: 7 } }), ["8,2", "km"], ["Durée", "Allure", "Dénivelé"]],
    [make("cycling", "2026-12-23", { val: 30 }, { duration: 67 }), ["30", "km"], ["Durée", "Vitesse"]],
    [make("swimming", "2026-12-23", { unit: "m", val: 1400 }, { duration: 31 }), ["1 400", "m"], ["Durée", "Allure"]],
    [make("tennis", "2026-12-23", { unit: "min", val: 90 }, { duration: 90, bio: { rpe: 5 } }), ["1 h 30", ""], []],
    [make("bouldering", "2026-12-23", { unit: "min", val: 75 }, { duration: 75, extras: { max_done: "6b", successful_routes: 22, attempts: 32 } }), ["6b", ""], ["Durée", "Réussites"]],
  ];
  for (const [log, big, others] of cases) {
    const [first, ...rest] = resultMeasures(log);
    expect([flat(first.value), first.unit]).toEqual(big);
    expect(rest.map((m) => m.name)).toEqual(others);
  }
  const [volume, ...rest] = resultMeasures(lift("2026-12-23", 80, 8));
  expect(volume.name).toBe("Volume");
  expect(rest.length).toBeLessThanOrEqual(3);
});

test("SEA-21: for the 260 sports there is always one large measure", () => {
  for (const { id } of Sports.all()) for (const log of [make(id, "2026-12-23", { unit: "min", val: 40 }, { duration: 40 }), make(id, "2026-12-23", { unit: "min", val: 40 })]) {
    const [first, ...rest] = resultMeasures(log);
    expect(first?.value).toBeTruthy();
    expect(rest.length).toBeLessThanOrEqual(3);
  }
});

test("SEA-25: a record is said first, with the previous one", () => {
  const before = run("2026-12-01", 14.2, 80), log = run("2026-12-23", 15.8, 82);
  expect(sentence(log, [before, log])).toBe("Ta plus longue distance : 15,8 km, contre 14,2 km avant.");
  const a = lift("2026-12-10", 80, 8), b = lift("2026-12-23", 82.5, 8);
  expect(sentence(b, [a, b])).toBe("Nouveau record : Développé couché à 82,5 kg, contre 80 kg avant.");
});

test("SEA-25: without a record, the last similar session, and only when it is better", () => {
  const long = run("2026-11-01", 20, 130), before = run("2026-12-12", 8, 46), better = run("2026-12-23", 8.2, 44);
  expect(sentence(better, [long, before, better])).toMatch(/^\d+ s par kilomètre plus vite que le 12 décembre\.$/);
  const worse = run("2026-12-23", 8.2, 52);
  expect(sentence(worse, [long, before, worse])).toBeNull();
  const same = run("2026-12-23", 8.05, 46.3);
  expect(sentence(same, [long, before, same])).toBeNull();
});

test("SEA-25: then the week, once, on the day its goal is reached", () => {
  const monday = run("2026-12-21", 5, 30), tuesday = make("yoga", "2026-12-22", { unit: "min", val: 30 }, { duration: 30 }), log = make("tennis", "2026-12-23", { unit: "min", val: 60 }, { duration: 60 });
  const week = { target: 3, pauses: [] };
  expect(sentence(log, [monday, tuesday, log], week)).toBe("Semaine tenue : 3 jours sur 3.");
  const again = make("tennis", "2026-12-23", { unit: "min", val: 50 }, { duration: 50 });
  expect(sentence(again, [monday, tuesday, log, again], week)).toBeNull();
  expect(sentence(log, [monday, log], week)).toBeNull();
  expect(sentence(log, [monday, tuesday, log], { target: 3, pauses: ["2026-12-21"] })).toBeNull();
});

test("the sentence exists in the three languages, with no French left", () => {
  const long = run("2026-11-01", 20, 130), before = run("2026-12-12", 8, 46), better = run("2026-12-23", 8.2, 44);
  setLocaleForTests("en");
  expect(sentence(better, [long, before, better])).toMatch(/^\d+ s per kilometre faster than on 12 December\.$/);
  setLocaleForTests("de");
  expect(sentence(better, [long, before, better])).toMatch(/^\d+ s pro Kilometer schneller als am 12\. Dezember\.$/);
});

test("XP is gained only once the server confirmed it; offline it is counted later", () => {
  const receipt = { log_id: "x", xp: 312, requested_xp: 312, level_after: 14, xp_after: 4797, credits: 31, leveled_up: 0 };
  const line = (o: Record<string, unknown> = {}) => { const x = resultXp({ log: run("2026-12-23", 8.2, 45), status: "confirmed", online: true, receipt: receipt as never, now: NOW, ...o }); return [x.state, flat(x.title), flat(x.note)]; };
  expect(line().slice(0, 2)).toEqual(["confirmed", "+312 XP"]);
  expect(line()[2]).toMatch(/^Niveau 14, encore [\d ]+$/);
  expect(line({ receipt: { ...receipt, leveled_up: 1, level_after: 15, xp_after: 20 } })).toEqual(["confirmed", "+312 XP", "Niveau 15 atteint"]);
  expect(line({ receipt: { ...receipt, xp: 120 } })).toEqual(["confirmed", "+120 XP", "Plafond atteint"]);
  expect(line({ receipt: { ...receipt, xp: 0 } })).toEqual(["confirmed", "Plafond d’XP atteint", ""]);
  expect(line({ receipt: { ...receipt, xp: 0, reward_held: true, held_xp: 300, release_at: new Date(NOW.getTime() + 86400000).toISOString() } })).toEqual(["held", "300 XP en vérification", "24 h au plus"]);
  // Before the confirmation: the same estimate as the website, said « à confirmer », never with a « + ».
  expect(line({ status: "pending", receipt: undefined })).toEqual(["pending", expect.stringMatching(/^\d+ XP à confirmer$/), ""]);
  expect(line({ status: "pending", receipt: undefined, online: false })).toEqual(["offline", "XP comptée à la prochaine connexion", ""]);
  // A visitor: kept on this phone until the server has it; no « + », no level. Once it is counted, the row says it like any other.
  const estimate = `${estimatedXp(run("2026-12-23", 8.2, 45))} XP`;
  expect(line({ status: "pending", receipt: undefined, visitor: true })).toEqual(["device", estimate, "Sur cet appareil"]);
  expect(line({ status: "pending", receipt: undefined, visitor: true, online: false })).toEqual(["device", estimate, "Sur cet appareil"]);
  expect(line({ visitor: true }).slice(0, 2)).toEqual(["confirmed", "+312 XP"]);
  const old = run("2026-10-01", 8, 45);
  expect(line({ log: old, status: "pending", receipt: undefined, visitor: true })[0]).toBe("historical");
  expect(line({ log: old })).toEqual(["historical", "Sans XP", "Plus de 30 jours"]);
  expect(line({ log: { ...old, details: { ...old.details, historical: true } } })).toEqual(["historical", "Sans XP", "Plus de 30 jours"]);
  // Opened again after the app was restarted: the receipt is gone, the amount kept in the journal is still said.
  expect(line({ receipt: undefined, log: run("2026-12-23", 8.2, 45, { xp: 88 }) })).toEqual(["confirmed", "+88 XP", ""]);
});

test("the beacon: only if this session moved it, and never before the server says so", () => {
  const log = run("2026-12-23", 8.2, 45);
  const shot = (c: Record<string, unknown> = {}, more: Record<string, unknown> = {}) => ({ owner: "me", selected_world: "marees", campaigns: [{ id: "marees", chapter: 4, target: 3, evidence: { days: 2, effort: 0, source_ids: [log.id] }, ...c }], ...more }) as unknown as AdventureSnapshot;
  const b = (snapshot: AdventureSnapshot | null, o: Record<string, unknown> = {}) => { const r = resultBeacon({ logId: log.id, owner: "me", status: "confirmed", held: false, historical: false, fresh: true, snapshot, ...o }); return r && [flat(r.title), flat(r.note), r.ready]; };
  expect(b(shot())).toEqual(["Balise 4", "2 jours sur 3", false]);
  expect(b(shot({ evidence: { days: 3, effort: 0, source_ids: [log.id] } }))).toEqual(["Balise 4", "3 jours sur 3", true]);
  expect(b(shot({ chapter: 9, effort_target: 150, evidence: { days: 3, effort: 110, source_ids: [log.id] } }))).toEqual(["Balise 9", "encore 40 min d’effort", false]);
  expect(b(shot({ evidence: { days: 2, effort: 0, source_ids: ["other"] } }))).toBeNull();
  expect(b(shot({}, { owner: "someone else" }))).toBeNull();
  expect(b(shot(), { status: "pending" })).toBeNull();
  expect(b(shot(), { held: true })).toBeNull();
  expect(b(shot(), { fresh: false })).toBeNull();
  expect(b(shot(), { historical: true })).toBeNull();
  expect(b(shot({ chapter: 0 }))).toBeNull();
  expect(b(null)).toBeNull();
});

test("twelve words per sentence at most, and none of the banned words", () => {
  const texts = Object.entries(entry.fr as unknown as Record<string, string | Record<string, string>>).filter(([k]) => k.startsWith("entry.result.") || k.startsWith("entry.beacon.")).flatMap(([, v]) => (typeof v === "string" ? [v] : Object.values(v)));
  expect(texts.length).toBeGreaterThan(30);
  for (const text of texts) {
    expect(text).not.toMatch(/synchronis|admissible|officiel|chapitre|préparatif|guilde|\bQG\b|TITAN DNA|souffle|élan|écho/i);
    for (const s of text.split(/[.!?]\s/)) expect(s.split(/\s+/).length).toBeLessThanOrEqual(12);
  }
});
