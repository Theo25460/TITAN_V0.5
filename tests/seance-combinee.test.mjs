// N2 (6.2) : une séance combinée tient en une ligne du journal. Chaque partie se lit dans son sport, le jour compte une fois, aucun total
// n'additionne la séance et ses parties. La page de la séance montre ce qui était prévu à côté de ce qui a été fait.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
require("../js/textes/fr.js");
for (const f of ["base", "commandes", "graphiques"]) require(`../js/ui/${f}.js`);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/structure", "sport-insights", "core/progress", "core/progression", "core/questions", "core/program-grid", "core/career", "core/reponses", "core/discipline-analysis"]) require(`../js/${f}.js`);
TitanSports.ensure();
for (const f of ["progres", "nouvelle-seance", "moment", "fiche"]) require(`../js/app/${f}.js`);
const R = TitanReponses, S = TitanStructure, plat = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();

const NOW = new Date(2026, 11, 23, 20), jour = (recul) => { const d = new Date(2026, 11, 23, 12); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const course = (recul, km, min) => ({ id: `c${n++}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min } });
const triathlon = (recul) => ({ id: `t${n++}`, sport: "triathlon", unit: "km", val: 51.7, date: jour(recul), details: { duration: 155, structure: { v: 1, parts: [
  { sport: "swimming", plan: { m: 1500 }, done: { m: 1500, min: 31.5 } }, { sport: "transition", done: { min: 2 } }, { sport: "cycling_road", done: { km: 40.2, min: 72 } }, { sport: "transition", done: { min: 1.5 } }, { sport: "running", done: { km: 10, min: 48 } }] } } });
const enchainement = (recul) => ({ id: `e${n++}`, sport: "running", unit: "km", val: 6, date: jour(recul), details: { duration: 65, exercises: [{ name: "Squat", kind: "weighted", setRows: [{ weight: 80, reps: 5 }] }], structure: { v: 1, parts: [
  { sport: "running", done: { km: 6, min: 33 } }, { sport: "transition", done: { min: 2 } }, { sport: "muscu_gym", done: { min: 30 }, blocks: [{ name: "Squat", kind: "weighted", sets: [{ done: { kg: 80, reps: 5 } }] }] }] } } });

test("les records, l'allure et les kilomètres de course comptent la course d'un triathlon ; le triathlon garde les siens", () => {
  const logs = [course(9, 8, 45), course(16, 8, 46), course(23, 8, 47), triathlon(2)];
  const loin = TitanInsights.records(logs, "running", NOW).find((r) => r.id === "distance:running");
  assert.equal(loin.value, 10);
  assert.equal(TitanFiche.idOf(loin.log), logs[3].id, "le record ouvre la séance entière");
  assert.equal(TitanInsights.records(logs, "triathlon", NOW).find((r) => r.kind === "distance").value, 51.7);
  assert.equal(R.construire(logs, { now: NOW, sport: "running", periode: "4s" }).seances, 4);
  assert.deepEqual(R.sports(logs, NOW).map((s) => [s.sport, s.seances]).sort(), [["cycling_road", 1], ["running", 4], ["swimming", 1]].sort());
});

test("sans sport choisi, une séance combinée compte une fois : une séance, un jour, un seul temps", () => {
  const logs = [triathlon(2), enchainement(1), course(9, 8, 45)], tout = R.construire(logs, { now: NOW, periode: "4s" });
  assert.equal(tout.seances, 3);
  const c = TitanCareer.build(logs, { now: NOW, range: "all" });
  assert.deepEqual([c.totals.sessions, c.totals.activeDays], [3, 3]);
  const temps = tout.reponses.find((r) => r.id === "temps");
  assert.equal(Math.round(temps.total), 155 + 65 + 45, "les parts font le total, transitions comprises");
  assert.equal(Math.round(temps.parts.reduce((m, p) => m + p.minutes, 0)), 155 + 65 + 45);
  assert.equal(temps.parts.find((p) => p.sport === "muscu_gym").minutes, 30);
});

test("un objectif de course avance avec les kilomètres courus ; deux courses d'un même enchaînement font une séance", () => {
  const but = (metric, sport = "running") => ({ sport, metric, target: 3, start_date: "2026-12-01", end_date: "2026-12-31" });
  const deux = { ...enchainement(1), details: { duration: 60, structure: { v: 1, parts: [{ sport: "running", done: { km: 5, min: 27 } }, { sport: "cycling_road", done: { km: 10, min: 20 } }, { sport: "running", done: { km: 2.5, min: 13 } }] } } };
  assert.equal(TitanInsights.goalProgress(but("distance"), [triathlon(2)], NOW).value, 10);
  assert.equal(TitanInsights.goalProgress(but("sessions"), [deux], NOW).value, 1);
  assert.equal(TitanInsights.goalProgress(but("days"), [deux], NOW).value, 1);
  assert.equal(TitanInsights.goalProgress(but("distance"), [deux], NOW).value, 7.5);
  assert.equal(TitanInsights.goalProgress(but("sessions", ""), [deux, triathlon(2)], NOW).value, 2, "sans sport, une séance reste une séance");
});

test("l'analyse de force lit les séries notées dans un enchaînement", () => {
  const D = TitanDisciplineAnalysis, logs = [enchainement(1), enchainement(8), enchainement(15)];
  assert.deepEqual(D.sports(logs, "strength").map((s) => [s.sport, s.sessions]), [["muscu_gym", 3]]);
  assert.equal(D.groups(logs, "strength")[0].sessions, 3);
});

test("un journal sans séance combinée se lit exactement comme avant", () => {
  const logs = [course(1, 8, 45), course(8, 10, 55), course(15, 9, 50)], avant = globalThis.TitanStructure;
  const lire = () => JSON.stringify([R.construire(logs, { now: NOW, sport: "running" }), R.construire(logs, { now: NOW }), R.sports(logs, NOW), TitanInsights.records(logs, "running", NOW)]);
  const avec = lire();
  try { globalThis.TitanStructure = undefined; assert.equal(avec, lire()); } finally { globalThis.TitanStructure = avant; }
});

test("la rangée et la page nomment une séance combinée par ses sports ; une épreuve garde son nom", () => {
  assert.equal(TitanFiche.nommer(enchainement(1)), `${TitanSports.label("running")}, ${TitanSports.label("muscu_gym")}`);
  assert.equal(TitanFiche.nommer(triathlon(1)), TitanSports.label("triathlon"));
  assert.match(plat(TitanFiche.rangee(enchainement(1), { now: NOW })), new RegExp(TitanSports.label("muscu_gym")));
});

test("la page d'un triathlon montre chaque partie, son prévu et les transitions", () => {
  const html = TitanFiche.series(triathlon(1)), dit = plat(html);
  assert.equal(html.match(/data-partie/g).length, 5);
  assert.match(dit, /Natation.*1.500 m, 31:30.*Prévu : 1.500 m/);
  assert.equal(dit.match(/Transition/g).length, 2);
});

test("prévu et fait côte à côte : 8 répétitions à 60 kg visées, 8, 8 et 6 faites", () => {
  const serie = (reps) => ({ weight: 60, reps }), log = { sport: "muscu_gym", unit: "min", val: 40, date: jour(1), details: { duration: 40, exercises: [{ name: "Squat", kind: "weighted", volume: 1320, totalReps: 22, setRows: [serie(8), serie(8), serie(6)] }],
    structure: S.deSaisie({ sport: "muscu_gym", exercices: [{ name: "Squat", kind: "weighted", sets: [8, 8, 6].map((reps) => ({ reps, weight: 60, prevu: { reps: 8, kg: 60 } })) }] }) } };
  assert.ok(log.details.structure, "la séance garde ce qui était prévu");
  const html = TitanFiche.series(log), lignes = [...html.matchAll(/<tr><th scope="row">.*?<\/tr>/g)].map((m) => plat(m[0]));
  assert.deepEqual(lignes, ["1 8 à 60 kg 60 8", "2 8 à 60 kg 60 8", "3 8 à 60 kg 60 6"]);
  assert.match(plat(html), /1\.?320|1 320|1,3/);
  assert.doesNotMatch(html, /data-partie/, "un seul sport : pas de titre de partie");
});

test("une série prévue et non faite se dit, sans jugement ; un exercice remplacé dit à la place duquel il était", () => {
  const log = { sport: "muscu_gym", unit: "min", val: 40, date: jour(1), details: { duration: 40, exercises: [{ name: "Presse", kind: "weighted", setRows: [{ weight: 100, reps: 10 }] }],
    structure: { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Presse", kind: "weighted", swap: "Squat", sets: [{ plan: { reps: 10 }, done: { reps: 10, kg: 100 } }, { plan: { reps: 10 } }] }] }] } } };
  const dit = plat(TitanFiche.series(log));
  assert.match(dit, /À la place de Squat/);
  assert.match(dit, /1 série prévue non faite/);
});

test("une ancienne séance s'affiche comme avant : aucune colonne « Prévu », aucun mot sur un plan", () => {
  const log = { sport: "muscu_gym", unit: "min", val: 40, date: jour(1), details: { duration: 40, exercises: [{ name: "Squat", volume: 400, setRows: [{ weight: 80, reps: 5, rir: 2 }] }] } };
  assert.doesNotMatch(TitanFiche.series(log), /Prévu/);
  assert.equal(TitanFiche.series({ sport: "running", details: {} }), "");
});

test("un texte venu d'une séance ne devient jamais du HTML", () => {
  const log = { sport: "muscu_gym", details: { exercises: [], structure: { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "<img src=x>", kind: "weighted", swap: "<b>x</b>", sets: [{ plan: { reps: 5 } }] }] }] } } };
  assert.doesNotMatch(TitanFiche.series(log), /<img|<b>/);
});

test("un brouillon fait seulement de parties ou de répétitions cochées est gardé ; vide, il ne l'est pas", () => {
  const plein = TitanProgress.draftHasContent;
  assert.equal(plein({ sport: "running", parties: [{ sport: "running" }, { sport: "muscu_gym" }] }), false);
  assert.equal(plein({ sport: "running", parties: [{ sport: "running", durM: "30" }, { sport: "muscu_gym" }] }), true);
  assert.equal(plein({ sport: "running", efforts: [{ faite: false }] }), false);
  assert.equal(plein({ sport: "running", efforts: [{ faite: true }] }), true);
});

test("chaque page qui range par sport charge la lecture des séances combinées avant les calculs", () => {
  for (const page of ["aujourdhui", "objectifs", "journal", "stats", "records", "training", "prevoir"]) {
    const html = readFileSync(new URL(`../${page}.html`, import.meta.url), "utf8"), structure = html.indexOf("/js/core/structure.js");
    assert.ok(structure > 0 && structure < html.indexOf("/js/sport-insights.js"), page);
  }
});

test("corriger une série d'une séance combinée ne la transforme pas en kilos ; seule, elle compte toujours ses kilos", () => {
  require("../js/app/sessions.js");
  const serie = [{ name: "Squat", kind: "weighted", setRows: [{ weight: 85, reps: 6, rir: null }] }], l = { ...enchainement(1), unit: "min", val: 65 };
  const apres = TitanSessions.applyLocally(l, { exercises: serie });
  assert.deepEqual([apres.val, apres.unit, apres.details.exercises[0].volume], [65, "min", 510]);
  const seule = { sport: "muscu_gym", unit: "kg", val: 400, details: { exercises: [{ name: "Squat", setRows: [{ weight: 80, reps: 5 }] }] } };
  assert.deepEqual([TitanSessions.applyLocally(seule, { exercises: serie }).val, TitanSessions.applyLocally(seule, { exercises: serie }).unit], [510, "kg"]);
});
