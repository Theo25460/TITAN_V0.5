/* F2 : ce que je saisis se voit, avec les mêmes règles et les mêmes mots que le site (tests/saisie-visible.test.mjs) : le résultat parle du
   sport pratiqué, une nage compte dans les distances, un meilleur temps et un plus grand dénivelé sont des records. */
import "../src/core";
import { DisciplineAnalysis, Insights, SportContracts, Sports } from "../src/core";
import { measuresOf } from "../src/core/moment";
import { freshDraft } from "../src/core/session";
import { entryMetricFields, metricFields } from "../src/core/sportMetrics";
import { Reponses } from "../src/core/reponses";
import type { Goal, TrainingLog } from "../src/core/types";
import { setLocaleForTests } from "../src/i18n";
import { cequiManque } from "../src/lib/analysePhrases";
import { blankDraft, changeSport } from "../src/lib/entry";
import { mesureSeance } from "../src/lib/ligneSeance";
import { modeles, verifier } from "../src/lib/objectifsRegles";
import { recordLabel } from "../src/lib/recordBook";
import { nomMarque } from "../src/lib/recordPhrases";
import { ownMeasures, resultMeasures, resultSentence } from "../src/lib/result";

const NOW = new Date("2026-12-23T19:00:00");
let n = 0;
const seance = (sport: string, jour: string, unit: string, val: number, minutes: number | null, extras: Record<string, unknown> = {}, plus: Record<string, unknown> = {}): TrainingLog => {
  n += 1;
  return { id: `s${n}`, client_event_id: `e${n}`, sport, date: `2026-${jour}T10:00:00.000Z`, created_at: `2026-${jour}T12:00:00.000Z`, unit, val, xp: 0, syncStatus: "confirmed", details: { ...(minutes ? { duration: minutes } : {}), extras, ...plus } } as unknown as TrainingLog;
};
const plat = (s: string) => s.replace(/[\s\u00a0\u202f]+/g, " ").trim();
const dit = (l: TrainingLog) => ownMeasures(l).map((m) => plat(`${m.name} ${m.value}${m.unit ? ` ${m.unit}` : ""}`)).join(" | ");
const phrase = (l: TrainingLog, logs: TrainingLog[]) => { const p = resultSentence(l, { logs, now: NOW }); return p && plat(`${p.strong}${p.rest}`); };
beforeEach(() => setLocaleForTests("fr"));
afterAll(() => setLocaleForTests("fr"));

test("un tennis gagné 2 sets à 1 le dit dans le résultat, dans les trois langues", () => {
  const log = seance("tennis", "12-23", "min", 75, 75, { match_result: "Victoire", sets_won: 2, sets_lost: 1, aces: 5, double_faults: 3 });
  expect(dit(log)).toBe("Résultat Victoire | Sets 2 à 1 | Aces 5");
  setLocaleForTests("en");
  expect(dit(log)).toMatch(/^Outcome Win\w* \| Sets 2–1 \| Aces\D* 5$/);
  setLocaleForTests("de");
  expect(dit(log)).toMatch(/^Ergebnis Sieg \| Sätze 2:1 \| .+ 5$/);
});

test("puissance, dénivelé de ski, score, parties d'un triathlon : ce que la discipline mesure", () => {
  expect(dit(seance("cycling", "12-23", "km", 40, 92, { avg_power: 212, avg_hr: 146 }))).toMatch(/^Puissance\D* 212 W \| Fréquence cardiaque\D* 146 bpm$/);
  expect(dit(seance("alpine_skiing", "12-23", "km", 42, 250, { runs: 14, vertical_m: 6200 }))).toBe("Descentes 14 | Dénivelé descendu 6 200 m");
  expect(dit(seance("football", "12-23", "min", 90, 90, { score_for: 3, score_against: 1 }))).toBe("Score 3 à 1");
  expect(dit(seance("triathlon", "12-23", "km", 51.5, 160, { run_km: 10, swim_m: 1500, bike_km: 40 }))).toBe("Distance nagée 1 500 m | Distance à vélo 40 km | Distance courue 10 km");
  expect(dit(seance("tennis", "12-23", "min", 75, 75, { match_result: "Entraînement", sets_won: 0, sets_lost: 0 }))).toBe("");
});

test("pour les 260 sports, dans les trois langues : trois mesures propres au plus, jamais deux fois le même nom", () => {
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    for (const { id } of Sports.all()) {
      const extras = Object.fromEntries(metricFields(id, true).map((f) => [f.id, f.type === "number" ? Math.max(f.min ?? 1, 2) : f.type === "select" ? f.options?.[0] : f.type === "checkbox" ? true : "texte"]));
      const unit = Sports.unitOf(id), log = seance(id, "12-23", unit, unit === "min" ? 60 : 5, 60, extras), siennes = ownMeasures(log);
      expect(siennes.length).toBeLessThanOrEqual(3);
      const noms = [...resultMeasures(log), ...siennes].map((m) => m.name);
      expect([id, langue, noms.filter((x, i) => noms.indexOf(x) !== i)]).toEqual([id, langue, []]);
      for (const m of siennes) expect(m.value).toBeTruthy();
    }
  }
});

test("un 1 500 m plus rapide et un plus grand dénivelé sont des records, dits dans les trois langues", () => {
  const avant = seance("swimming", "12-10", "m", 1500, 33), log = seance("swimming", "12-23", "m", 1500, 27.5);
  expect(phrase(log, [avant, log])).toBe("Ton record sur 1 500 m : 27 min 30 s, contre 33 min avant.");
  const a = seance("cycling", "12-10", "km", 62, 190, {}, { elevation: 800 }), b = seance("cycling", "12-23", "km", 55, 200, {}, { elevation: 1100 });
  expect(phrase(b, [a, b])).toBe("Ton plus grand dénivelé : 1 100 m, contre 800 m avant.");
  setLocaleForTests("en");
  expect(phrase(log, [avant, log])).toMatch(/^Your best time over 1,500 m: /);
  expect(phrase(b, [a, b])).toMatch(/^Your biggest climb: 1,100 m/);
  setLocaleForTests("de");
  expect(phrase(log, [avant, log])).toMatch(/^Deine Bestzeit über 1\.500 m: /);
  expect(phrase(b, [a, b])).toMatch(/^Deine meisten Höhenmeter: 1\.100 m/);
});

test("Records nomme ces marques, et la première séance n'a rien battu", () => {
  const nages = [seance("swimming", "12-10", "m", 1500, 33), seance("swimming", "12-23", "m", 1500, 27.5)], velo = [seance("cycling", "12-10", "km", 62, 190, {}, { elevation: 800 }), seance("cycling", "12-20", "km", 55, 200, {}, { elevation: 1100 })];
  const noms = (logs: TrainingLog[], sport: string) => Reponses.records(logs, { sport, now: NOW }).liste.map(nomMarque).map(plat);
  expect(noms(nages, "swimming")).toContain("1 500 m");
  expect(noms(velo, "cycling")).toContain("Plus grand dénivelé");
  const elevation = Insights.records(velo, "cycling", NOW).find((r) => r.kind === "elevation")!, temps = Insights.records(nages, "swimming", NOW).find((r) => r.kind === "time")!;
  expect(elevation.value).toBe(1100);
  for (const [langue, denivele, distance] of [["fr", /dénivelé/i, /1 500 m/], ["en", /climb/i, /1,500 m/], ["de", /Höhenmeter/, /1\.500 m/]] as const) {
    setLocaleForTests(langue);
    expect(recordLabel(elevation)).toMatch(denivele);
    expect(plat(recordLabel(temps))).toMatch(distance);
  }
});

test("un objectif de distance se propose à qui nage, et douze séances de 1 500 m font 18 km", () => {
  const logs = Array.from({ length: 12 }, (_, i) => seance("swimming", `12-${String(i + 5).padStart(2, "0")}`, "m", 1500, 33));
  const [premier] = modeles({ logs, now: NOW });
  expect(premier).toMatchObject({ metric: "distance", sport: "swimming" });
  expect(premier!.target).toBeLessThanOrEqual(20);
  expect(verifier({ ...premier!, title: "Nager" })).toBeNull();
  expect(verifier({ ...premier!, sport: "yoga", title: "Yoga" })?.champ).toBe("sport");
  expect(Insights.goalProgress({ id: "g", metric: "distance", target: 20, sport: "swimming", start_date: "2026-12-01", end_date: "2026-12-31" } as unknown as Goal, logs, NOW).value).toBe(18);
});

test("trois sauts se voient, avec leur durée, dans le résultat et dans le journal", () => {
  const log = seance("skydiving", "12-23", "saut", 3, 120);
  expect(resultMeasures(log).map((m) => plat(`${m.name} ${m.value}`))).toEqual(["Sauts 3", "Durée 2 h"]);
  expect(mesureSeance(log)).toMatchObject({ valeur: "3 sauts", duree: expect.stringMatching(/^2\sh$/) });
  setLocaleForTests("en");
  expect(plat(mesureSeance({ ...log, val: 1 }).valeur)).toBe("1 jump");
  setLocaleForTests("de");
  expect(plat(mesureSeance(log).valeur)).toBe("3 Sprünge");
});

test("une charge portée sur 200 m n'a pas d'allure aux 100 m, une nage en a une", () => {
  expect(measuresOf(seance("farmers_walk", "12-23", "m", 200, 20)).map(([id]) => id)).toEqual(["distance", "duration"]);
  expect(measuresOf(seance("swimming", "12-23", "m", 1500, 30)).map(([id]) => id)).toEqual(["distance", "duration", "pace"]);
});

test("en eau libre, le bassin de 25 m n'est pas coché d'avance, même en venant de la piscine", () => {
  expect(freshDraft("open_water_swimming").pool).toBe("open");
  expect(freshDraft("swimming").pool).toBe("25");
  expect(changeSport({ ...blankDraft("swimming"), meters: "1500" }, "open_water_swimming")).toMatchObject({ pool: "open", meters: "1500" });
  expect(changeSport({ ...blankDraft("swimming"), pool: "50" }, "para_swimming").pool).toBe("50");
  expect(blankDraft("open_water_swimming", seance("open_water_swimming", "12-10", "m", 1500, 33, { pool: "50" })).pool).toBe("50");
});

test("aucun champ « Elite » dans les 260 sports, même avec TITAN+ ; une valeur déjà notée reste", () => {
  for (const { id } of Sports.all()) expect([id, entryMetricFields(id, true).filter((f) => f.eliteOnly).map((f) => f.id)]).toEqual([id, []]);
  // Le catalogue du site, plus récent que celui de l'application, en porte : la règle commune les écarte, sauf s'ils ont une valeur.
  const reserve = { id: "elite_focus", type: "number", label: "Elite: focus", priority: 1, eliteOnly: true };
  expect(SportContracts.entryFields("tennis", [reserve])).toEqual([]);
  expect(SportContracts.entryFields("tennis", [reserve], { values: { elite_focus: 4 } })).toEqual([reserve]);
});

test("l'analyse dit ce qui manque, dans les trois langues", () => {
  const vue = (logs: TrainingLog[]) => DisciplineAnalysis.view(logs, { discipline: "endurance", sport: "running", now: NOW, weeks: 4, reference: { kind: "period" } })!;
  const rien = DisciplineAnalysis.view([], { discipline: "endurance", now: NOW, weeks: 4, reference: { kind: "period" } });
  const seule = vue([seance("running", "12-15", "km", 10, 50)]);
  for (const langue of ["fr", "en", "de"] as const) {
    setLocaleForTests(langue);
    for (const v of [rien, seule]) if (v) { const p = cequiManque(v); expect(p).toMatch(/\S/); expect(p).not.toMatch(/progres\.|\{/); }
  }
  setLocaleForTests("fr");
  expect(cequiManque(seule)).toMatch(/^(Il manque|Pour comparer, il manque) /);
});
