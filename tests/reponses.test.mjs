// L3 (PRO-02, PRO-03, PRO-12, PRO-13) : les faits derrière l'écran Statistiques. Un seul calcul pour le site et l'application :
// ce module range des nombres déjà définis ailleurs (TitanProgress, TitanQuestions, TitanProgression, TitanProgram, TitanCareer),
// il n'en invente aucun et n'écrit aucune phrase.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/questions", "core/program-grid", "core/career"]) require(`../js/${f}.js`);
globalThis.TitanSports.ensure();
const R = require("../js/core/reponses.js");

const MAINTENANT = new Date(2026, 11, 23, 20); // un mercredi : la semaine en cours commence le lundi 21
const jour = (recul, h = 12) => { const d = new Date(2026, 11, 23, h); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const course = (recul, km, min, plus = {}) => ({ id: `c${n++}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min, ...plus } });
const muscu = (recul, kg, plus = {}) => ({ id: `m${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name: "Squat", setRows: [{ weight: kg, reps: 5 }, { weight: kg, reps: 5 }] }], ...plus } });
const semaines = (nb, faire) => Array.from({ length: nb }, (_, k) => faire(k * 7 + 1, k)).flat();
const lire = (logs, o = {}) => R.construire(logs, { now: MAINTENANT, ...o });
const de = (r, id) => r.reponses.find((x) => x.id === id);

test("les périodes : semaines jusqu'à six mois, mois au-delà, la tranche en cours en dernier", () => {
  const logs = semaines(60, (r) => course(r, 8, 44));
  assert.deepEqual(["4s", "3m", "6m", "1a"].map((p) => lire(logs, { sport: "running", periode: p }).tranches.length), [4, 12, 26, 12]);
  const trois = lire(logs, { sport: "running", periode: "3m" });
  assert.equal(trois.pas, "semaine");
  assert.equal(trois.tranches.at(-1).enCours, true);
  assert.equal(trois.tranches.at(-1).debut.getDate(), 21);
  assert.equal(lire(logs, { sport: "running", periode: "1a" }).pas, "mois");
  assert.equal(lire(logs, { sport: "running", periode: "tout" }).tranches.length, 14, "de novembre 2025 à décembre 2026");
  assert.equal(lire(logs, { periode: "inconnue" }).periode, "3m");
});

test("course : le volume est une somme de kilomètres par semaine, la tendance est celle des questions", () => {
  // Cinq dernières semaines (dont celle en cours) à 18 km, les sept d'avant à 13.
  const logs = semaines(12, (r, k) => [course(r, k < 5 ? 10 : 7, 55), course(r + 1, k < 5 ? 8 : 6, 44)]);
  const v = de(lire(logs, { sport: "running" }), "volume");
  assert.deepEqual([v.forme, v.mesure], ["barres", "km"]);
  assert.equal(v.valeurs.length, 12);
  assert.equal(v.valeurs.at(-1), 18);
  assert.deepEqual([v.tendance.sens, v.tendance.recent, v.tendance.avant], ["plus", 18, 13]);
  assert.equal(v.moyenne, 18, "le repère pointillé est le nombre de la phrase");
});

test("sans assez de recul, il n'y a pas de tendance mais une moyenne des semaines complètes", () => {
  const v = de(lire([course(1, 5, 30), course(8, 10, 55), course(15, 8, 44)], { sport: "running", periode: "4s" }), "volume");
  assert.equal(v.tendance, null);
  assert.equal(v.moyenne, 9, "les semaines d'avant la première séance ne comptent pas comme des zéros");
});

test("une distance inconnue n'est jamais comptée", () => {
  const logs = [course(1, 5, 30), course(2, 6, 33), course(3, 12, 60, { extras: { distance_unknown: true } })];
  assert.equal(de(lire(logs, { sport: "running" }), "volume").valeurs.at(-1) + de(lire(logs, { sport: "running" }), "volume").valeurs.at(-2), 11);
});

test("course : l'allure ne compare que des sorties comparables, et donne leur fourchette", () => {
  const logs = semaines(10, (r, k) => [course(r, 10, k < 5 ? 54 : 58), course(r + 2, 3, 15)]);
  const a = de(lire(logs, { sport: "running" }), "allure");
  assert.deepEqual([a.forme, a.mesure, a.inverse], ["ligne", "min/km", true]);
  assert.equal(a.valeurs.length, 10, "les 3 km ne se mêlent pas aux 10 km");
  assert.deepEqual([a.de, a.a], [10, 10]);
  assert.equal(a.tendance.sens, "mieux");
  assert.equal(a.tendance.recent, 5.4);
});

test("vélo : une vitesse, plus haut c'est mieux", () => {
  const logs = semaines(8, (r) => ({ ...course(r, 40, 96), sport: "cycling" }));
  const a = de(lire(logs, { sport: "cycling" }), "allure");
  assert.deepEqual([a.mesure, a.inverse], ["km/h", false]);
  assert.equal(a.valeurs.at(-1), 25);
});

test("musculation : la charge de l'exercice le plus fait, puis le volume", () => {
  const logs = semaines(8, (r, k) => muscu(r, k < 4 ? 105 : 100));
  const r = lire(logs, { sport: "muscu_gym" }), c = de(r, "charge");
  assert.deepEqual([c.forme, c.mesure, c.nom], ["ligne", "kg", "Squat"]);
  assert.equal(c.valeurs.at(-1), 105);
  assert.equal(c.tendance.sens, "mieux");
  assert.equal(de(r, "volume").mesure, "kg");
  assert.equal(de(r, "volume").valeurs.at(-1), 1050);
});

test("escalade : la meilleure cotation, dans une seule échelle", () => {
  const bloc = (recul, max, system = "Fontainebleau bloc") => ({ id: `b${n++}`, sport: "bouldering", unit: "min", val: 90, date: jour(recul), details: { duration: 90, extras: { max_done: max, grade_system: system, climbing_discipline: "Bloc" } } });
  const c = de(lire([bloc(1, "6C"), bloc(8, "6B"), bloc(15, "6B"), bloc(16, "V4", "V-scale bloc"), bloc(40, "6A")], { sport: "bouldering" }), "cotation");
  assert.equal(c.textes.at(-1), "6C");
  assert.ok(!c.textes.includes("V4"));
});

test("tous les sports : régularité, temps par sport, programme", () => {
  const logs = semaines(12, (r, k) => (k === 3 ? [] : [course(r, 8, 44), muscu(r + 1, 100)]));
  const r = lire(logs);
  assert.deepEqual(r.reponses.map((x) => [x.id, x.forme]), [["regularite", "crete"], ["temps", "parts"], ["programme", "programme"]]);
  assert.deepEqual([de(r, "regularite").actives, de(r, "regularite").sur], [11, 12]);
  assert.deepEqual(de(r, "temps").parts.map((p) => [p.sport, p.minutes]), [["muscu_gym", 660], ["running", 484]]);
  assert.deepEqual(de(r, "programme").lignes.map((l) => [l.sport, l.actives, l.sur]), [["muscu_gym", 11, 12], ["running", 11, 12]]);
});

test("un sport : trois réponses au plus, le programme ferme la vue et nomme l'autre sport le plus tenu", () => {
  const logs = semaines(12, (r, k) => [course(r, 10, 55), ...(k % 2 ? [] : [muscu(r + 1, 100)])]);
  const r = lire(logs, { sport: "running" });
  assert.deepEqual(r.reponses.map((x) => x.id), ["volume", "allure", "programme"]);
  assert.deepEqual([de(r, "programme").autre.sport, de(r, "programme").autre.actives], ["muscu_gym", 6]);
});

test("les totaux ne comptent que la période et le sport choisis", () => {
  const logs = [course(1, 10, 55, { elevation: 120 }), course(8, 15.8, 90), course(200, 21.1, 120), muscu(2, 100)];
  const t = lire(logs, { sport: "running" }).totaux;
  assert.deepEqual([t.seances, t.minutes, t.km, t.denivele, t.plusLongue], [2, 145, 25.8, 120, 15.8]);
  assert.equal(lire(logs, { sport: "running", periode: "tout" }).totaux.seances, 3);
});

test("trop peu de séances : combien il en manque, et aucune courbe", () => {
  const vide = lire([], { sport: "running" });
  assert.deepEqual([vide.manque, vide.reponses.length], [3, 0]);
  assert.equal(lire([course(1, 8, 44), course(4, 8, 44)], { sport: "running" }).manque, 1);
  const ancien = lire(semaines(5, (r) => course(r + 100, 8, 44)), { sport: "running", periode: "4s" });
  assert.deepEqual([ancien.manque, ancien.periodeVide], [0, true], "le carnet n'est pas vide : seule la période l'est");
});

test("les sports proposés : ceux du carnet, le plus pratiqué d'abord ; une séance archivée ne compte pas", () => {
  const logs = [course(1, 8, 44), course(3, 8, 44), muscu(2, 100), { ...muscu(5, 100), sport: "yoga", archived_at: jour(1) }];
  assert.deepEqual(R.sports(logs, MAINTENANT).map((s) => s.sport), ["running", "muscu_gym"]);
});

test("le module ne modifie pas le carnet et rend le même résultat deux fois", () => {
  const logs = semaines(12, (r) => [course(r, 8, 44), muscu(r + 1, 100)]), avant = JSON.stringify(logs);
  assert.deepEqual(lire(logs), lire(logs));
  assert.equal(JSON.stringify(logs), avant);
});
