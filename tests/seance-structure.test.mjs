// N2 : la saisie d'une séance structurée. Une cible reste une cible, jamais une valeur ; le prévu et le fait partent séparés.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(ROOT + p, "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
vm.runInThisContext(read("js/core/sports-catalog.js"));
vm.runInThisContext(read("js/core/sports.js"));
globalThis.TitanFormat = require("../js/core/format.js");
vm.runInThisContext(read("js/training-store.js"));
globalThis.TitanEffort = require("../js/core/effort.js");
globalThis.TitanProgress = require("../js/core/progress.js");
TitanSports.ensure();
globalThis.TitanStructure = require("../js/core/structure.js");
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanSaisie = require("../js/app/seance-vues.js");
const SS = require("../js/app/seance-structure.js");
const plat = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const vide = (plus = {}) => ({ sport: "muscu_gym", distance: "", meters: "", value: "", durH: "", durM: "", durS: "", exercises: [], extras: {}, prevu: null, efforts: [], parties: null, epreuve: "", ...plus });
const cible = (n, kg, reps) => Array.from({ length: n }, () => ({ plan: { kg, reps } }));
const squat = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ kind: "weighted", name: "Squat", rest: 120, sets: cible(3, 60, 8) }] }] };
const m = (S, plus = {}) => ({ S, precedents: {}, structure: true, ...plus });

test("un modèle s'ouvre en cibles : les cases restent vides, le repos suit", () => {
  const S = { ...vide(), ...SS.depuis(squat, { origine: "id-1", titre: "Jambes" }) };
  assert.deepEqual([S.sport, S.routine, S.origine, S.parties], ["muscu_gym", "Jambes", "id-1", null]);
  assert.equal(S.exercises[0].sets.length, 3);
  assert.deepEqual([S.exercises[0].sets[0].weight, S.exercises[0].sets[0].reps, S.exercises[0].sets[0].prevu], ["", "", { kg: 60, reps: 8 }]);
  assert.equal(S.exercises[0].repos, 120);
  assert.equal(SS.depuis({ parts: "?" }), null);
});

test("3 × 8 à 60 kg prévus, 8, 8 et 6 faits : la colonne dit le prévu, la structure garde les deux", () => {
  const S = { ...vide(), ...SS.depuis(squat) };
  const html = TitanSaisie.exercices(m(S, { precedents: { Squat: [{ weight: 55, reps: 8 }] } }), false);
  assert.match(plat(html), /Prévu/);
  assert.match(html, /aria-label="Série 1, reprendre le prévu, [^"]*60[^"]*8/);
  assert.match(plat(html), /Dernière fois/i);
  [8, 8, 6].forEach((reps, j) => Object.assign(S.exercises[0].sets[j], { weight: "60", reps: String(reps) }));
  const s = SS.structure(S);
  assert.deepEqual(s.parts[0].blocks[0].sets.map((x) => [x.plan.reps, x.done?.reps]), [[8, 8], [8, 8], [8, 6]]);
  assert.deepEqual(TitanStructure.bilan(s).reps ?? 22, 22);
});

test("une série retirée à la fin reste prévue, pas faite ; sans rien de prévu, rien n'est écrit", () => {
  const S = { ...vide(), ...SS.depuis(squat) };
  S.exercises[0].sets.forEach((x, j) => Object.assign(x, { weight: "60", reps: "8", faite: j < 2 }));
  assert.deepEqual(SS.structure(S, { cochees: true }).parts[0].blocks[0].sets.map((x) => Boolean(x.done)), [true, true, false]);
  assert.equal(SS.structure(vide({ exercises: [{ name: "Squat", kind: "weighted", sets: [{ weight: "60", reps: "8" }] }] })), null);
});

test("remplacer : les séries faites restent à l'ancien, la cible garde ses répétitions, pas ses kilos", () => {
  const S = { ...vide(), ...SS.depuis(squat) };
  Object.assign(S.exercises[0].sets[0], { weight: "60", reps: "8" });
  const suite = SS.remplacer(S.exercises, 0, { name: "Presse à cuisses", ex: "leg-press", kind: "weighted" });
  assert.deepEqual(suite.map((e) => [e.name, e.sets.length]), [["Squat", 1], ["Presse à cuisses", 2]]);
  assert.deepEqual(suite[1].sets[0].prevu, { reps: 8 });
  assert.equal(suite[1].remplace, "Squat");
  assert.equal(suite[1].ex, "leg-press");
  const encore = SS.remplacer(suite, 1, { name: "Fentes", kind: "weighted" });
  assert.equal(encore[1].remplace, "Squat", "l'exercice prévu reste le premier");
  assert.match(plat(TitanSaisie.exercices(m({ ...S, exercises: suite }), false)), /la place de Squat/i);
});

test("ajouter un sport : la séance en cours devient la première partie, et redevient seule quand on retire l'autre", () => {
  const S = vide({ sport: "running", distance: "8", durM: "45" });
  SS.ajouterSport(S, "muscu_gym");
  assert.deepEqual(S.parties.map((p) => [p.sport, p.distance, p.durM]), [["running", "8", "45"], ["muscu_gym", "", ""]]);
  assert.deepEqual([S.distance, S.durM, S.sport], ["", "", "running"]);
  S.exercises.push({ name: "Squat", kind: "weighted", partie: 1, sets: [{ weight: "60", reps: "8" }] });
  SS.monter(S, 1);
  assert.deepEqual([S.sport, S.exercises[0].partie], ["muscu_gym", 0]);
  SS.retirerPartie(S, 1);
  assert.deepEqual([S.parties, S.sport, S.exercises.length, S.exercises[0].partie], [null, "muscu_gym", 1, undefined]);
});

test("un triathlon ouvre ses parties sans rien remplir, et garde son nom", () => {
  const S = SS.ouvrirParties(vide({ sport: "triathlon" }));
  assert.deepEqual(S.parties.map((p) => p.sport), ["swimming", "transition", "cycling", "transition", "running"]);
  assert.ok(S.parties.every((p) => !p.distance && !p.meters && !p.durM));
  assert.equal(S.sport, "triathlon");
  Object.assign(S.parties[0], { meters: "750", durM: "15" }); Object.assign(S.parties[1], { durM: "1", durS: "30" });
  Object.assign(S.parties[2], { distance: "20", durM: "40" }); Object.assign(S.parties[3], { durM: "1" }); Object.assign(S.parties[4], { distance: "5", durM: "25" });
  const c = SS.combinee(S);
  assert.deepEqual(c.erreurs, []);
  assert.deepEqual([c.sport, c.unit, c.val, c.minutes], ["triathlon", "km", 25.75, 82.5]);
});

test("chaque sport a besoin d'une durée, une transition non ; l'erreur désigne le bon champ", () => {
  const S = SS.ouvrirParties(vide({ sport: "duathlon" }));
  Object.assign(S.parties[0], { distance: "5", durM: "25" });
  assert.deepEqual(SS.combinee(S).erreurs.map(([, champ]) => champ), ["parties.2.durM", "parties.4.durM"]);
  S.parties[0].distance = "abc";
  assert.ok(SS.combinee(S).erreurs.some(([, champ]) => champ === "parties.0.distance"));
});

test("vélo puis course : une seule ligne en minutes, qui ne prétend pas à une distance", () => {
  const S = vide({ sport: "cycling", distance: "30", durH: "1" });
  SS.ajouterSport(S, "running");
  Object.assign(S.parties[1], { distance: "5", durM: "25" });
  const c = SS.combinee(S);
  assert.deepEqual([c.sport, c.unit, c.val, c.extras.distance_unknown], ["cycling", "min", 85, true]);
});

test("les parties s'écrivent avec un titre, leurs mesures et un total lu à voix haute", () => {
  const S = SS.ouvrirParties(vide({ sport: "duathlon" }));
  Object.assign(S.parties[0], { distance: "5", durM: "25" });
  const html = SS.parties(m(S));
  assert.equal((html.match(/<section class="partie"/g) || []).length, 5);
  assert.match(html, /data-k="parties\.0\.distance"/);
  assert.match(html, /data-k="parties\.2\.durM"/);
  assert.match(html, /aria-live="polite">Total/i);
  assert.equal((html.match(/data-act="monter-partie"/g) || []).length, 4, "la première ne peut pas monter");
});

test("un effort répété se coche en une fois : fait comme prévu", () => {
  const s = { v: 1, parts: [{ sport: "running", blocks: [{ kind: "effort", name: "Fractionné", rest: 90, sets: Array.from({ length: 6 }, () => ({ plan: { m: 400 } })) }] }] };
  const S = { ...vide(), ...SS.depuis(s) };
  assert.match(plat(SS.suite(m(S))), /6 × 400 m/);
  assert.equal(TitanStructure.bilan(SS.structure(S)) ? SS.structure(S).parts[0].blocks[0].sets.some((x) => x.done) : false, false);
  S.efforts[0].faite = true;
  assert.ok(SS.structure(S).parts[0].blocks[0].sets.every((x) => x.done?.m === 400));
});

test("corriger une séance refusée rouvre ce qui était fait ; refaire n'ouvre que des cibles", () => {
  const S = { ...vide(), ...SS.depuis(squat) };
  [8, 8, 6].forEach((reps, j) => Object.assign(S.exercises[0].sets[j], { weight: "60", reps: String(reps) }));
  const s = SS.structure(S), corrige = SS.depuis(s, { remplir: true }), refaire = SS.depuis(TitanStructure.enModele(s));
  assert.deepEqual(corrige.exercises[0].sets.map((x) => String(x.reps)), ["8", "8", "6"]);
  assert.deepEqual(refaire.exercises[0].sets.map((x) => String(x.reps)), ["", "", ""]);
});

test("« Prévu : … » recopie la cible d'un toucher ; une fois une mesure écrite, ce n'est plus qu'un rappel", () => {
  const s = { v: 1, parts: [{ sport: "swimming", plan: { m: 750, min: 16 } }, { sport: "transition" }, { sport: "running", plan: { km: 5 } }] }, S = { ...vide(), ...SS.depuis(s) };
  assert.deepEqual(S.parties.map((p) => p.sport), ["swimming", "transition", "running"], "une transition sans cible reste dans la séance");
  assert.equal((SS.parties(m(S)).match(/data-act="comme-prevu"/g) || []).length, 2);
  S.parties[0].meters = "750";
  const html = SS.parties(m(S));
  assert.equal((html.match(/data-act="comme-prevu"/g) || []).length, 1);
  assert.match(html, /data-rappel="0" tabindex="-1">Prévu/);
});

test("une épreuve détaillée ne redemande pas ce que ses parties disent déjà ; rempli avant, cela reste", () => {
  const ids = (S) => TitanSaisie.optionnelles("triathlon", S).map((o) => o.id), doubles = ["run_km", "swim_m", "bike_km", "transitions_s"];
  assert.deepEqual(doubles.filter((id) => ids(vide({ sport: "triathlon" })).includes(id)), doubles, "sans parties : les mêmes champs qu'avant");
  const S = SS.ouvrirParties(vide({ sport: "triathlon" }));
  assert.deepEqual(doubles.filter((id) => ids(S).includes(id)), []);
  assert.ok(ids(S).includes("note"));
  S.extras.run_km = "10";
  assert.deepEqual(doubles.filter((id) => ids(S).includes(id)), ["run_km"]);
});

test("les 260 sports gardent les mêmes champs, drapeau ouvert ou fermé", () => {
  const sports = Object.keys(SPORTS_CONFIG);
  assert.equal(sports.length, 260);
  const champs = (sport, structure) => {
    const S = vide({ sport, when: "now", elevation: "", climbing: { system: "Fontainebleau bloc", counts: {}, attempts: "" }, note: "", rpe: null, ouverts: [] });
    const html = TitanSaisie.formulaire({ S, titre: "", reference: null, optionnelles: TitanSaisie.optionnelles(sport, S, null), precedents: {}, quand: "", modes: null, structure, fichier: null });
    return [...html.matchAll(/data-(?:k|pick|ajouter)="([^"]*)"/g)].map((x) => x[1]);
  };
  globalThis.TitanSaisieStructure = SS;
  try { for (const sport of sports) assert.deepEqual(champs(sport, true), champs(sport, false), sport); } finally { delete globalThis.TitanSaisieStructure; }
});

test("« Détailler » n'est proposé que pour une épreuve dont on connaît les sports ; les autres gardent leur saisie", () => {
  assert.match(SS.suite(m(vide({ sport: "triathlon" }))), /data-act="detailler"/);
  for (const sport of ["obstacle_course", "adventure_racing", "modern_pentathlon"]) {
    assert.doesNotMatch(SS.suite(m(vide({ sport }))), /detailler/, sport);
    const S = SS.ouvrirParties(vide({ sport, durH: "1", durM: "30", distance: "10" }));
    assert.deepEqual([S.parties, S.durH, S.durM, S.distance], [null, "1", "30", "10"], sport);
  }
});

test("ouvrir le détail dit s'il fait oublier quelque chose : un total déjà tapé, une cotation, une valeur", () => {
  assert.equal(SS.oublie(vide({ sport: "triathlon" })), "");
  assert.equal(SS.oublie(vide({ sport: "triathlon", durH: "2" })), "total");
  assert.equal(SS.oublie(vide({ sport: "triathlon", prevu: { km: 51.5 } })), "total");
  assert.equal(SS.oublie(vide({ sport: "running", distance: "8", durM: "45" })), "", "la course devient la première partie, avec ses mesures");
  assert.equal(SS.oublie(vide({ sport: "climbing", cotes: { "6A": 2 } })), "detail");
  assert.equal(SS.oublie(vide({ sport: "climbing", climbing: { attempts: "4" } })), "detail");
  assert.equal(SS.oublie(vide({ sport: "climbing", cotes: {}, climbing: { attempts: "", successes: "", best: "" } })), "");
  assert.equal(SS.oublie(vide({ sport: "darts", value: "12" })), "detail");
});

test("une mesure de partie se vérifie comme celle d'une séance seule : ni négative, ni hors limite", () => {
  const S = SS.ajouterSport(vide({ sport: "swimming", meters: "1500", durM: "30" }), "running");
  Object.assign(S.parties[1], { distance: "-5", durM: "25" });
  assert.deepEqual(SS.combinee(S).erreurs.map(([, champ]) => champ), ["parties.1.distance"]);
  S.parties[1].distance = "5"; S.parties[0].meters = "2000000";
  assert.deepEqual(SS.combinee(S).erreurs.map(([, champ]) => champ), ["parties.0.meters"]);
});

test("une épreuve réduite à la natation garde sa ligne et n'écrit pas de structure vide", () => {
  const S = SS.ouvrirParties(vide({ sport: "aquathlon" }));
  Object.assign(S.parties[0], { meters: "1000", durM: "20" });
  SS.retirerPartie(S, 2); SS.retirerPartie(S, 1);
  assert.deepEqual([S.sport, S.parties.length], ["aquathlon", 1]);
  assert.equal(SS.structure(S), null);
  assert.deepEqual([SS.combinee(S).val, SS.combinee(S).erreurs], [1, []]);
});

test("les exercices d'une séance combinée s'écrivent dans l'ordre de leurs parties", () => {
  const e = (name, partie) => ({ name, partie });
  assert.deepEqual(SS.enOrdre([e("a", 1), e("b", 0), e("c", 1), e("d", 0)]).map((x) => x.name), ["b", "d", "a", "c"]);
  assert.deepEqual(SS.enOrdre([{ name: "a" }, { name: "b" }]).map((x) => x.name), ["a", "b"]);
});

test("à plusieurs sports, seules les mesures qui seront gardées sont proposées", () => {
  const ids = (S) => TitanSaisie.optionnelles(S.sport, S).map((o) => o.id), grimpe = vide({ sport: "climbing", climbing: { attempts: "" }, cotes: {} });
  assert.ok(ids(grimpe).includes("attempts"));
  assert.ok(!ids(SS.ajouterSport(grimpe, "running")).includes("attempts"));
  assert.ok(ids(SS.ajouterSport(vide({ sport: "trail" }), "muscu_gym")).includes("elevation"));
});
