// L2 (SEA-14 à SEA-20) : une séance en direct. Le moteur ne change pas ; l'écran montre une mesure en très grand, quatre au plus dessous.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
globalThis.window = globalThis;
require("../js/textes/fr.js");
Object.assign(globalThis.TitanUI = globalThis.TitanUI || {}, require("../js/ui/base.js"), require("../js/ui/commandes.js"));
for (const f of ["sports-catalog", "sports", "sport-contracts"]) vm.runInThisContext(read(`js/core/${f}.js`));
globalThis.TitanFormat = require("../js/core/format.js");
TitanSports.ensure();
globalThis.TitanLiveVoies = require("../js/core/live-voies.js");
globalThis.TitanLiveEngine = require("../js/core/live-engine.js");
globalThis.TitanLivePrepare = require("../js/core/live-prepare.js");
globalThis.TitanSaisie = require("../js/app/seance-vues.js");
const D = require("../js/app/en-direct.js");
const L = globalThis.TitanLiveEngine;
const { BANNIES } = await import("../tools/ecriture.mjs");
const plat = (html) => html.replace(/<[^>]+>/g, " ").replace(/&[a-z]+;|&#\d+;/g, " ").replace(/\s+/g, " ").trim();
const T0 = Date.UTC(2026, 11, 20, 9), MIN = 60000;
const depart = (sport, reglages) => L.step(D.creer(sport, reglages, { logs: [], graine: "essai", proprietaire: "moi" }), { type: "start", missions: [] }, T0).state;
const battre = (s, kind, data, at) => L.step(s, { type: "beat", kind, data }, T0 + at * MIN).state;

test("SEA-14 : sans rien régler, la séance part exactement comme avant : intention « atteindre », aucun objectif, aucune mission", () => {
  for (const sport of ["running", "muscu_gym", "bouldering", "tennis", "boxing", "yoga"]) {
    const conf = TitanLiveVoies.resolve(sport), s = depart(sport);
    assert.deepEqual([s.intent, s.goal, s.missions.active, s.immersion, s.recovery, s.project, s.plan], ["atteindre", null, [], conf.defaultImmersion, false, false, conf.plan], sport);
    assert.equal(s.status, "active");
  }
});

test("SEA-15 : pour les 260 sports, quatre mesures au plus sous le temps, trois boutons, aucun mot du jeu", () => {
  const JEU = /missions?|aventure|frappes?|braise|bornes?|refuges?|relais|amers?|îlots?|paliers?|tableaux?|vagues?|souffle|cap tenu|sentier|cordée/i;
  for (const { id } of TitanSports.all()) {
    let s = depart(id);
    for (const [i, k] of ["lap", D.geste(id).genre, D.geste(id).genre].entries()) s = battre(s, k, k === "set" ? { exercise: "Squat", reps: 8, load: 60 } : { result: "send", grade: "6A" }, i + 1);
    const html = D.ecran(s, T0 + 5 * MIN, { exercise: "Squat", reps: "8", load: "60" });
    assert.ok((html.match(/data-mesure-direct=/g) || []).length <= 4, id);
    assert.equal((html.match(/data-direct="(pause|geste|arreter)"/g) || []).length, 3, id);
    assert.match(html, /class="[^"]*t-tres-grand-chiffre[^"]*"[^>]*role="timer"[^>]*>5:00</, id);
    const dit = plat(html).replace(TitanSports.label(id), "");
    assert.doesNotMatch(dit, JEU, `${id} : ${dit}`);
    for (const [nom, motif] of BANNIES) assert.doesNotMatch(dit, new RegExp(motif.source, motif.flags.replace("g", "")), `${id} : ${nom}`);
  }
});

test("la musculation montre l'exercice, les séries et le repos ; une série se compte d'un toucher", () => {
  let s = depart("muscu_gym");
  s = battre(s, "set", { exercise: "Squat", reps: 8, load: 82.5 }, 3);
  const dit = plat(D.ecran(s, T0 + 4 * MIN, { exercise: "Squat", reps: "8", load: "82.5" }));
  assert.match(dit, /8 × 82,5 kg Squat/);
  assert.match(dit, /1 Série\b/);
  assert.match(dit, /1:00 Repos/);
});

test("un tour donne son numéro et sa durée, sans GPS promis", () => {
  let s = depart("running");
  assert.doesNotMatch(D.ecran(s, T0 + MIN, {}), /GPS|km/i);
  s = battre(battre(s, "lap", {}, 4), "lap", {}, 9);
  const dit = plat(D.ecran(s, T0 + 10 * MIN, {}));
  assert.match(dit, /2 Tours/);
  assert.match(dit, /5:00 Dernier tour/);
});

test("un objectif se dit en une ligne : ce qui reste", () => {
  const s = depart("running", { objectif: "time", valeur: "45" });
  assert.deepEqual(s.goal, { kind: "time", value: 45 });
  assert.match(plat(D.ecran(s, T0 + 30 * MIN, {})), /Encore 15 min/);
});

test("Terminer : la saisie reçoit ce que le moteur donnait déjà, ni plus ni moins", () => {
  let s = depart("muscu_gym");
  s = battre(s, "set", { exercise: "Squat", reps: 8, load: 82.5, rir: 2 }, 3);
  s = battre(s, "set", { exercise: "Squat", reps: 7, load: 82.5 }, 6);
  s = L.step(s, { type: "pause" }, T0 + 41 * MIN).state;
  const fin = L.step(s, { type: "end" }, T0 + 41 * MIN).state, d = D.versSaisie(s, T0 + 41 * MIN);
  assert.deepEqual([d.sport, d.durH, d.durM, d.durS], ["muscu_gym", "", "41", ""]);
  assert.deepEqual(d.exercises.map((e) => [e.name, e.kind, e.sets.map((x) => [x.weight, x.reps, x.rir, x.faite])]), [["Squat", "weighted", [["82.5", "8", "2", true], ["82.5", "7", "", true]]]]);
  assert.deepEqual(d.live, L.journal(fin), "le journal que le serveur règle est celui du moteur");
  assert.deepEqual(d.extras, L.toDraft(fin).extras);
  assert.equal(s.status, "paused", "« Reprendre » reste possible : la séance n'est pas encore finie");
});

test("Terminer une escalade : les réussites notées remplissent les compteurs de cotation", () => {
  let s = depart("bouldering");
  for (const [i, [grade, result]] of [["6A", "send"], ["6A", "flash"], ["6B", "fall"], ["6B", "send"], ["", "send"]].entries()) s = battre(s, "attempt", { grade, result, project: false }, i * 4 + 1);
  const d = D.versSaisie(s, T0 + 60 * MIN);
  assert.deepEqual(d.cotes, { "6A": 2, "6B": 1 });
  assert.deepEqual([d.compteurs.attempts, d.compteurs.successes, d.compteurs.best], ["5", "4", "6B"]);
  assert.deepEqual([d.durH, d.durM], ["1", "0"]);
});

test("« Terminer » ne propose pas de fichier GPX : il remplacerait la durée mesurée sans se montrer", () => {
  const html = TitanSaisie.terminer({ S: { ...saisieVide, sport: "running", durM: "42" }, optionnelles: [], reference: null, cotations: [], importer: true });
  assert.doesNotMatch(html, /data-gpx/);
});

test("la voix ne dit que le repos, l'objectif, les étapes, l'eau et une longue pause", () => {
  for (const id of ["goal_half", "goal_done", "rest_over", "hydrate", "long_pause"]) assert.ok(D.voix({ id }, depart("running", { objectif: "time", valeur: "40" }), T0).length > 5, id);
  for (const id of ["echo_level", "echo_ahead", "discovery", "beyond_baseline", "feel_high", "recovery"]) assert.equal(D.voix({ id }, depart("running"), T0), "", id);
});

/* ---------- La feuille « Terminer » ---------- */
const saisieVide = { distance: "", meters: "", value: "", durH: "", durM: "", durS: "", elevation: "", pool: "25", exercises: [], climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "" }, extras: {}, cotes: {}, ouverts: [], rpe: null, note: "" };
const terminer = (sport, plus = {}, m = {}) => { const S = { ...saisieVide, sport, ...plus }; return TitanSaisie.terminer({ S, reference: null, optionnelles: TitanSaisie.optionnelles(sport, S, null), cotations: [], ...m }); };

test("SEA-15 : Terminer montre le temps en grand, la distance de la dernière fois proposée, le ressenti, et trois issues", () => {
  const html = terminer("running", { durM: "41" }, { reference: { distance: "8.2" } });
  assert.match(html, /t-grand-chiffre[^>]*>41<small>min/);
  // Proposée, pas remplie : enregistrée d'office, elle donnerait une allure fausse, donc un faux record.
  assert.match(html, /<input[^>]*data-k="distance"[^>]*>/);
  assert.match(html.match(/<input[^>]*id="m-distance"[^>]*>/)[0], /value=""[^>]*placeholder="8,2"/);
  assert.match(html, /<button[^>]*data-act="comme-avant"[^>]*data-champ="distance"[^>]*data-v="8,2"/);
  assert.match(plat(html), /8,2 km, comme la dernière fois/);
  assert.match(html, /class="curseur"/);
  assert.equal((html.match(/class="bt j/g) || []).length, 1, "un seul bouton plein");
  assert.match(plat(html), /Enregistrer la séance Reprendre Abandonner$/);
  assert.doesNotMatch(plat(terminer("running", { durM: "41" })), /dernière fois/);
  assert.doesNotMatch(plat(terminer("running", { durM: "41", distance: "9" }, { reference: { distance: "8.2" } })), /dernière fois/);
});

test("Terminer une musculation : les exercices faits tiennent en une ligne chacun, même s'il n'y en a qu'un", () => {
  const html = terminer("muscu_gym", { durH: "1", durM: "5", exercises: [{ name: "Squat", kind: "weighted", ouvert: false, sets: [{ weight: "82.5", reps: "8" }, { weight: "82.5", reps: "7" }] }] });
  assert.match(plat(html), /1 h 05/);
  assert.match(plat(html), /Squat .*2 séries/);
  assert.doesNotMatch(html, /role="table"/);
});

test("la durée se corrige : une pause oubliée ne devient pas du sport", () => {
  assert.match(terminer("tennis", { durH: "2", durM: "10" }), /data-act="corriger-duree"/);
  assert.match(terminer("tennis", { durH: "2", durM: "10", dureeOuverte: true }), /data-k="durH"/);
});

test("SEA-20 : le GPS s'ajoute au même « En direct » quand le drapeau, le sport, l'appareil et la permission le permettent", () => {
  globalThis.TitanGpsEngine = require("../js/core/gps-engine.js");
  const possible = { drapeau: true, position: true, refusee: false };
  assert.equal(D.gpsPossible("running", possible), true);
  assert.equal(D.gpsPossible("muscu_gym", possible), false, "un sport sans trajet");
  assert.equal(D.gpsPossible("running", { ...possible, drapeau: false }), false, "drapeau fermé");
  assert.equal(D.gpsPossible("running", { ...possible, position: false }), false, "appareil sans position");
  assert.equal(D.gpsPossible("running", { ...possible, refusee: true }), false, "position refusée : le chronomètre reste");

  const sans = D.preparation({ sport: "running" }), avec = D.preparation({ sport: "running", gps: true }), coupe = D.preparation({ sport: "running", gps: false });
  assert.doesNotMatch(plat(sans), /GPS|position/i);
  assert.match(plat(avec), /Garde cette page ouverte et l’écran allumé/);
  assert.match(avec, /role="switch"[^>]* checked/);
  assert.doesNotMatch(coupe, /role="switch"[^>]* checked/);
  for (const html of [sans, avec, coupe]) assert.equal(html.match(/data-direct="demarrer"/g).length, 1, "un seul départ");
});

test("N2 (6.4) : au retour, « Terminer à » la dernière mesure connue, seulement si le drapeau est ouvert ; le temps d'absence ne compte pas", () => {
  const s = L.step(depart("running"), { type: "tick" }, T0 + 40 * MIN).state, retour = T0 + 130 * MIN;
  const r = L.resume(JSON.parse(JSON.stringify(s)), retour), absence = r.out.find((o) => o.type === "interrupted");
  assert.equal(absence.since, T0 + 40 * MIN);
  globalThis.TitanNouvelle = { structuree: () => false };
  assert.doesNotMatch(D.ecran(r.state, retour, {}, { absence }), /terminer-a/);
  globalThis.TitanNouvelle = { structuree: () => true };
  const html = D.ecran(r.state, retour, {}, { absence });
  assert.match(html, /data-direct="terminer-a"/);
  assert.match(plat(html), new RegExp(`Garder ce temps Retirer ce temps Terminer à ${TitanFormat.time(new Date(absence.since))}`));
  delete globalThis.TitanNouvelle;
  const saisie = D.versSaisie(L.trimGap(r.state, absence.since, retour), retour);
  assert.deepEqual([saisie.durH, saisie.durM], ["", "40"]);
});
