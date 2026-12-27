// F2 : ce que je saisis se voit. Le résultat parle du sport pratiqué, une nage compte dans les distances, un meilleur temps est un record.
import test, { mock } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"), require("../js/ui/graphiques.js"));
for (const f of ["core/sports-catalog", "core/sports", "core/sport-contracts", "training-store", "sport-insights"]) vm.runInThisContext(read(`js/${f}.js`));
for (const [nom, f] of [["TitanFormat", "format"], ["TitanEffort", "effort"], ["TitanProgress", "progress"], ["TitanProgression", "progression"], ["TitanStructure", "structure"], ["TitanWeekPlan", "week-plan"]]) globalThis[nom] = require(`../js/core/${f}.js`);
TitanSports.ensure();
for (const f of ["accueil", "questions", "career", "reponses", "discipline-analysis", "month-report", "training-block"]) require(`../js/core/${f}.js`);
vm.runInThisContext(read("js/app/nom.js"));
globalThis.TitanMoment = require("../js/app/moment.js");
globalThis.TitanFiche = require("../js/app/fiche.js");
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanPrevoir = require("../js/app/prevoir-seance.js");
globalThis.TitanObjectif = require("../js/app/objectif.js");
globalThis.TitanProgres = require("../js/app/progres.js");
const O = require("../js/app/objectifs.js"), V = require("../js/app/seance-vues.js");
const M = globalThis.TitanMoment, C = globalThis.TitanSportContracts, I = globalThis.TitanInsights, R = globalThis.TitanReponses, A = globalThis.TitanDisciplineAnalysis;

const NOW = new Date("2026-12-23T19:00:00");
mock.timers.enable({ apis: ["Date"], now: NOW });
const plat = (x) => String(x).replace(/<svg.*?<\/svg>/gs, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
let n = 0;
const seance = (sport, jour, unit, val, minutes, extras = {}, plus = {}) => ({ id: `s${++n}`, client_event_id: `s${n}`, sport, unit, val, xp: 0, date: `2026-${jour}T10:00:00Z`, created_at: `2026-${jour}T12:00:00Z`, syncStatus: "confirmed", details: { duration: minutes, extras, ...plus } });
const nage = (jour, m, minutes, sport = "swimming") => seance(sport, jour, "m", m, minutes);
/** « Résultat Victoire | Sets 2 à 1 » */
const dit = (log) => M.propres(log).map((m) => plat(`${m.nom} ${m.valeur}${m.unite ? ` ${m.unite}` : ""}`)).join(" | ");
const champs = (sport) => SPORTS_CONFIG[sport].extraFields || [];
const TOUS = TitanSports.all().map((s) => s.id);

/* ---------- 1. Le résultat ---------- */
test("un tennis gagné 2 sets à 1 le dit dans le résultat", () => {
  const log = seance("tennis", "12-23", "min", 75, 75, { match_result: "Victoire", sets_won: 2, sets_lost: 1, aces: 5, double_faults: 3 });
  assert.equal(dit(log), "Résultat Victoire | Sets 2 à 1 | Aces 5");
  const html = plat(M.ecran(M.modele(log, { logs: [log], maintenant: NOW })));
  assert.match(html, /1 h 15/, "la grande mesure reste");
  assert.match(html, /Victoire/);
  assert.match(html, /2 à 1/);
});
test("le résultat dit la puissance, le dénivelé de ski, le score, les poses, les trois parties d'un triathlon", () => {
  assert.equal(dit(seance("cycling", "12-23", "km", 40, 92, { avg_power: 212, avg_hr: 146 })), "Puissance moyenne 212 W | Fréquence cardiaque 146 bpm");
  assert.match(dit(seance("alpine_skiing", "12-23", "km", 42, 250, { runs: 14, vertical_m: 6200 })), /14.*6 200 m/);
  assert.match(dit(seance("football", "12-23", "min", 90, 90, { score_for: 3, score_against: 1, goals: 1, minutes_played: 90 })), /^Score 3 à 1 \| .*1/);
  assert.match(dit(seance("yoga", "12-23", "min", 45, 45, { poses: 24 })), /24/);
  assert.equal(dit(seance("triathlon", "12-23", "km", 51.5, 160, { run_km: 10, swim_m: 1500, bike_km: 40 })), "Distance nagée 1 500 m | Distance à vélo 40 km | Distance courue 10 km", "dans l'ordre de l'épreuve");
});
test("un résultat « Entraînement », une note de soi, une réserve ou un zéro ne sont pas des faits", () => {
  assert.equal(dit(seance("tennis", "12-23", "min", 75, 75, { match_result: "Entrainement", aces: 0, rally_quality_score: 8 })), "");
  assert.equal(dit(seance("tennis", "12-23", "min", 75, 75, { sets_won: 0, sets_lost: 2 })), "Sets 0 à 2");
  assert.equal(M.propres({ ...seance("tennis", "12-23", "min", 75, 75), details: {} }).length, 0);
});
test("pour les 260 sports, tout rempli : trois mesures propres au plus, une au moins dès qu'un champ est demandé, jamais deux fois la même", () => {
  assert.equal(TOUS.length, 260);
  for (const id of TOUS) {
    const demandes = C.entryFields(id, champs(id), {}).filter((f) => f.type === "number"), extras = Object.fromEntries(champs(id).map((f) => [f.id, f.type === "number" ? 7 : f.type === "select" ? f.options?.[0]?.value ?? f.options?.[0] : f.type === "checkbox" ? true : "x"]));
    const log = seance(id, "12-23", TitanSports.unitOf(id), 40, 40, extras), propres = M.propres(log), noms = [...M.mesures(log), ...propres].map((m) => m.nom);
    assert.ok(propres.length <= 3, id);
    if (demandes.length) assert.ok(propres.length >= 1, id);
    assert.ok(propres.every((m) => m.nom && m.valeur !== "" && !/undefined|NaN|\bobject\b/.test(`${m.nom}${m.valeur}`)), id);
    assert.equal(new Set(noms).size, noms.length, `${id} : ${noms}`);
  }
});

/* ---------- 2. Les distances de nage ---------- */
const NAGES = Array.from({ length: 12 }, (_, i) => nage(`12-${String(i + 5).padStart(2, "0")}`, 1500, 30));
const objectif = (plus = {}) => ({ id: "g", title: "Nager 20 km", metric: "distance", target: 20, sport: "swimming", start_date: "2026-12-01", end_date: "2026-12-31", archived_at: null, revision: 1, ...plus });
test("douze séances de 1 500 m donnent 18 km, dans l'objectif, sa courbe et ce qu'il reste", () => {
  const p = I.goalProgress(objectif(), NAGES, NOW);
  assert.equal(p.value, 18);
  assert.equal(p.contributors.length, 12);
  const e = TitanAccueil.objectif(objectif(), NAGES, { now: NOW });
  assert.deepEqual([e.valeur, e.reste, e.seances], [18, 2, 2], "deux séances de 1 500 m pour les 2 km qui restent");
  assert.equal(TitanAccueil.cumul(objectif(), NAGES, { now: NOW }).valeurs[22], 18);
});
test("un objectif de distance se propose aussi à qui nage", () => {
  const [premier] = O.modeles({ logs: NAGES, now: NOW });
  assert.deepEqual([premier.metric, premier.sport], ["distance", "swimming"]);
  assert.ok(premier.target <= 20, "une distance de nageur, pas de cycliste");
});
test("une nage compte dans la distance d'une semaine, d'une période, d'un mois et d'un bloc", () => {
  const logs = [nage("12-22", 1500, 30), seance("running", "12-22", "km", 10, 55)], mn = (l) => TitanProgress.minutesOf(l);
  assert.equal(TitanProgress.summarize(logs).distance, 11.5);
  assert.equal(TitanTraining.summarize(logs, 30, "all", NOW).distance, 11.5);
  assert.equal(TitanTrainingBlock.evaluate({ metric: "distance", sport: "swimming", target: 1.5 }, logs, "2026-12-21", "2026-12-23", "Europe/Paris").reached, true, "une étape de bloc en distance");
  assert.equal(TitanMonthReport.build(logs, { now: NOW, minutesOf: mn }).sports.find((s) => s.sport === "swimming").distanceKm, 1.5);
  assert.equal(TitanTraining.distanceKm(logs[0]), 1.5);
});
test("seule une nage se convertit : une marche du fermier de 200 m n'est pas une distance parcourue", () => {
  assert.equal(TitanTraining.distanceKm(seance("farmers_walk", "12-22", "m", 200, 20)), null);
  assert.equal(TitanTraining.distanceKm(seance("climbing", "12-22", "m", 200, 20)), null);
  assert.equal(TitanTraining.distanceKm(seance("running", "12-22", "km", 10, 50)), 10);
  assert.equal(TitanTraining.distanceKm(seance("running", "12-22", "min", 50, 50)), null);
  assert.equal(TitanTraining.distanceKm(seance("swimming", "12-22", "min", 50, 50)), null);
});

/* ---------- 3. Les champs réservés ---------- */
test("aucun champ « Elite » n'est demandé, dans aucun des 260 sports ; une valeur déjà notée ne se perd pas", () => {
  const reserve = { id: "elite_focus", type: "number", label: "Elite: focus", priority: 1, eliteOnly: true };
  for (const id of TOUS) {
    const avant = SPORTS_CONFIG[id].extraFields;
    SPORTS_CONFIG[id].extraFields = [...(avant || []), reserve];
    try {
      const vus = V.optionnelles(id, { extras: {} });
      assert.ok(!vus.some((o) => /elite/i.test(`${o.id} ${o.label}`)), id);
      assert.ok(!C.entryFields(id, SPORTS_CONFIG[id].extraFields, {}).some((f) => f.eliteOnly), id);
    } finally { SPORTS_CONFIG[id].extraFields = avant; }
  }
  assert.ok(C.entryFields("tennis", [reserve], { values: { elite_focus: 3 } }).length, "corriger une ancienne séance garde sa valeur");
});

/* ---------- 4. Les records ---------- */
test("un 1 500 m plus rapide devient un record, et le résultat le dit", () => {
  const avant = nage("12-01", 1500, 33), log = nage("12-23", 1500, 27.5);
  const r = I.records([avant, log], "swimming", NOW.getTime()).find((x) => x.kind === "time");
  assert.deepEqual([r.id, r.value, r.log.id], ["time:swimming:1.5", 27.5, log.id]);
  const p = M.phrase(log, { logs: [avant, log], maintenant: NOW });
  assert.equal(plat(p.fort + p.suite), "Ton record sur 1 500 m : 27 min 30 s, contre 33 min avant.");
  const marque = R.records([avant, log], { sport: "swimming", now: NOW }).liste.find((x) => x.kind === "time");
  assert.equal(plat(TitanProgres.marque.nom(marque)), "1 500 m");
});
test("40 et 100 km à vélo ont leur temps ; les repères d'avant restent", () => {
  const ids = (sport, ...kms) => I.records(kms.map((k) => seance(sport, "12-10", "km", k, k * 2)), sport, NOW.getTime()).filter((r) => r.kind === "time").map((r) => r.id);
  assert.deepEqual(ids("cycling", 10, 40, 100), ["time:cycling:10", "time:cycling:40", "time:cycling:100"]);
  assert.deepEqual(ids("running", 5, 10, 21.1, 42.2, 40), ["time:running:5", "time:running:10", "time:running:21.1", "time:running:42.2"]);
});
test("le plus grand dénivelé est un record ; le premier n'a rien battu", () => {
  const a = seance("trail", "12-01", "km", 20, 150, {}, { elevation: 800 }), b = seance("trail", "12-23", "km", 18, 150, {}, { elevation: 1100 });
  const r = I.records([a, b], "trail", NOW.getTime()).find((x) => x.kind === "elevation");
  assert.deepEqual([r.id, r.value, r.unit, r.log.id], ["elevation:trail", 1100, "m", b.id]);
  const p = M.phrase(b, { logs: [a, b], maintenant: NOW });
  assert.equal(plat(p.fort + p.suite), "Ton plus grand dénivelé : 1 100 m, contre 800 m avant.");
  assert.ok(!TitanProgress.newRecords([a], 0, Infinity, NOW).some((x) => x.kind === "elevation"), "une première sortie n'en fête pas un");
  assert.ok(!R.marques([a], { sport: "trail", now: NOW }).some((x) => x.kind === "elevation"));
  const marque = R.records([a, b], { sport: "trail", now: NOW }).liste.find((x) => x.kind === "elevation");
  assert.deepEqual([plat(TitanProgres.marque.nom(marque)), marque.gain], ["Plus grand dénivelé", 300]);
});

/* ---------- 5, 6, 7. La saisie ---------- */
test("le dénivelé se note en course à pied, pas sur un tapis ni dans l'eau", () => {
  assert.ok(V.optionnelles("running", { extras: {} }).some((o) => o.id === "elevation"));
  for (const id of ["treadmill", "elliptical", "rowing", "kayak"]) assert.ok(!TitanSports.hasElevation(id), id);
});
test("les parties d'un triathlon qui ne font pas le total se voient", () => {
  assert.deepEqual(C.partsGap("triathlon", 51.5, { swim_m: 1500, bike_km: 20, run_km: 10 }), { parts: 31.5, total: 51.5 });
  assert.equal(C.partsGap("triathlon", 51.5, { swim_m: 1500, bike_km: 40, run_km: 10 }), null);
  assert.equal(C.partsGap("triathlon", 52, { swim_m: 1500, bike_km: 40, run_km: 10 }), null, "les transitions et la trace font un petit écart");
  assert.equal(C.partsGap("triathlon", 51.5, { bike_km: 40 }), null, "une partie notée seule n'est pas un total");
  assert.deepEqual(C.partsGap("triathlon", 30, { bike_km: 40 }), { parts: 40, total: 30 }, "une partie plus longue que tout");
  assert.deepEqual(C.partsGap("duathlon", 30, { bike_km: 20, run_km: 5 }), { parts: 25, total: 30 });
  assert.equal(C.partsGap("running", 30, { bike_km: 40 }), null);
  assert.equal(C.partsGap("triathlon", 0, { bike_km: 40 }), null);
});
test("en eau libre, le bassin de 25 m n'est pas coché d'avance", () => {
  assert.equal(C.defaultPool("open_water_swimming"), "open");
  for (const id of ["swimming", "para_swimming", "finswimming"]) assert.equal(C.defaultPool(id), "25");
});
test("« 3 sauts », et une distance demandée une seule fois", () => {
  assert.equal(plat(TitanFormat.quantity(3, "saut")), "3 sauts");
  assert.equal(plat(TitanFormat.quantity(1, "saut")), "1 saut");
  assert.equal(plat(TitanFormat.quantity(3, "kg")), "3 kg");
  const lu = (minutes) => M.mesures(seance("skydiving", "12-23", "saut", 3, minutes)).map((m) => plat(`${m.nom} ${m.valeur}`)).join(" | ");
  assert.equal(lu(null), "Sauts 3");
  assert.equal(lu(120), "Sauts 3 | Durée 2 h", "la durée ne cache pas les sauts");
  assert.deepEqual(["valeur", "duree"].map((k) => plat(TitanFiche.mesure(seance("skydiving", "12-23", "saut", 3, 120))[k])), ["3 sauts", "2 h"], "dans le journal aussi");
  assert.ok(!V.optionnelles("skydiving", { extras: {} }).some((o) => o.id === "flights"), "les sauts sont déjà la valeur de la séance");
  assert.ok(V.optionnelles("paragliding", { extras: {} }).some((o) => o.id === "flights"), "les vols, eux, ne sont demandés nulle part ailleurs");
  assert.ok(!V.optionnelles("farmers_walk", { extras: {} }).some((o) => o.id === "distance_m"));
  assert.ok(V.optionnelles("strongman", { extras: {} }).some((o) => o.id === "distance_m"));
  assert.ok(!M.mesures(seance("farmers_walk", "12-23", "m", 200, 20)).some((m) => m.nom === "Allure"), "pas d'allure de nageur en portant des charges");
});

/* ---------- 8. L'analyse par discipline ---------- */
test("l'analyse par discipline dit ce qui manque, en une phrase par groupe", () => {
  const vue = (logs, discipline, sport) => A.need(A.view(logs, { discipline, sport, now: NOW, weeks: 12 }));
  const sortie = (jour, km, minutes) => seance("running", jour, "km", km, minutes);
  assert.deepEqual(vue([], "endurance"), { code: "none", discipline: "endurance" });
  assert.deepEqual(vue([sortie("12-20", 10, 50)], "endurance", "running"), { code: "current", discipline: "endurance", have: 1, want: 2 });
  assert.deepEqual(vue([sortie("12-20", 10, 50), sortie("12-10", 10, 52)], "endurance", "running"), { code: "reference", discipline: "endurance", have: 0, want: 2 });
  assert.deepEqual(vue([sortie("12-20", 10, 50), sortie("12-10", 10, null), sortie("09-10", 10, 52), sortie("09-05", 10, 52)], "endurance", "running"), { code: "duration", discipline: "endurance", have: 1, want: 2 });
  assert.equal(vue([sortie("12-20", 10, 50), sortie("12-10", 10, 51), sortie("09-10", 10, 52), sortie("09-05", 10, 52)], "endurance", "running"), null, "rien ne manque : rien à dire");
});

/* ---------- 9. Le serveur ---------- */
test("le serveur convertit les mêmes nages que le site et l'application", () => {
  const sql = read("supabase/migrations/20270105140100_swim_distance.sql"), liste = sql.match(/p_unit = 'm' and p_sport in \(([^)]+)\)/)[1].match(/[a-z_]+/g);
  assert.deepEqual(liste.sort(), TitanSports.all().map((s) => s.id).filter((id) => I.swims(id) && TitanSports.unitOf(id) === "m").sort());
});
