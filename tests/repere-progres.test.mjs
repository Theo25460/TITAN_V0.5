// F6 — Dans Progrès, la réponse à « est-ce que je progresse ? » : la mesure du sport, les derniers résultats, ou ce qui manque.
process.env.TZ = "UTC";
import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = (n) => `<svg data-i="${n}"></svg>`;
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
require("../js/textes/fr.js");
for (const f of ["base", "commandes", "graphiques"]) require(`../js/ui/${f}.js`);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "core/sport-contracts", "core/repere", "core/progression", "sport-insights", "core/progress", "core/questions", "core/structure", "core/program-grid", "core/career", "core/reponses"]) require(`../js/${f}.js`);
TitanSports.ensure();
const V = require("../js/app/progres.js"), R = TitanReponses;
const NOW = new Date("2026-12-24T12:00:00Z");
let suite = 0;
const seance = (sport, recul, extras = {}, o = {}) => {
  const d = new Date(NOW), id = `s${++suite}`; d.setUTCDate(d.getUTCDate() - recul); d.setUTCHours(8, 0, 0, 0);
  return { id, client_event_id: id, date: d.toISOString(), sport, val: o.val ?? 60, unit: o.unit ?? "min", status: "confirmed", details: { duration: o.duree ?? 60, extras, ...(o.exercices ? { exercises: o.exercices } : {}) } };
};
const serie = (sport, valeurs, faire, pas = 6) => valeurs.map((v, k) => seance(sport, (valeurs.length - k) * pas, faire(v)));
const golf = (valeurs, o = {}) => serie("golf", valeurs, (strokes) => ({ holes: 18, strokes, ...o }));
const faits = (logs, sport = logs[0].sport, periode = "3m") => R.construire(logs, { sport, periode, now: NOW });
const plat = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/[\s  ]+/g, " ").replace(/ ,/g, ",").trim();
const repere = (f) => f.reponses.find((r) => r.id === "repere");
const dit = (f) => { const x = V.phrase(repere(f), f); return { titre: plat(x.titre), detail: plat(x.detail) }; };

const dite = ({ nom, suite }) => `${plat(nom)} ${plat(suite)}`;

test("golf : de 104 à 93, la première réponse le dit, et la courbe monte quand les coups baissent", () => {
  const f = faits(golf([104, 105, 103, 102, 100, 97, 96, 95, 94, 93]));
  assert.equal(f.reponses[0].id, "repere");
  assert.deepEqual([f.reponses[0].forme, f.reponses[0].inverse, f.reponses[0].tendance.sens], ["ligne", true, "mieux"]);
  assert.deepEqual(dit(f), { titre: "Tu progresses : 95 coups, contre 103 avant", detail: "Coups, 18 trous. Tes 5 dernières séances, face aux 5 d’avant. D’un parcours à l’autre, la difficulté change." });
  const html = V.courbes(f, { tableau: false });
  assert.match(html, /data-reponse-id="repere"[\s\S]*data-valeurs="repere"/);
  assert.match(html, /<p class="gr-sens t-legende">Plus haut, c’est mieux<\/p>/);
  assert.doesNotMatch(V.courbes(faits(serie("archery", [7, 7.1, 7.2, 7.1, 7, 7.5, 7.6, 7.7, 7.6, 7.8], (avg_score) => ({ avg_score, distance_m: 18, bow: "Arc nu" }))), { tableau: false }), /Plus haut/, "quand plus vaut mieux, rien à expliquer");
  assert.match(plat(V.tableau(repere(f), f)), /18 décembre 2026 93 coups/);
});
test("plus de coups : deux nombres, sans reproche ; pareil : stable", () => {
  const pire = dit(faits(golf([93, 94, 93, 95, 96, 101, 103, 102, 104, 105])));
  assert.equal(pire.titre, "103 coups ces derniers temps, contre 94 avant");
  assert.doesNotMatch(`${pire.titre} ${pire.detail}`, /baisse|recul|chute|pire|faible|moins bien|régress/i);
  assert.equal(dit(faits(golf([98, 99, 97, 98, 99, 98, 97, 99, 98, 98]))).titre, "Stable : 98 coups");
});
test("trop peu : TITAN dit combien il en manque ; un champ vide : il dit lequel", () => {
  const peu = faits(golf([104, 102, 100, 99]));
  assert.equal(repere(peu).forme, "mot");
  assert.deepEqual(dit(peu), { titre: "Encore 4 séances comparables pour savoir si tu progresses", detail: "Coups, 18 trous. Déjà 4 notées ainsi." });
  const vide = faits(serie("golf", [1, 2, 3, 4], () => ({ holes: 18 })));
  assert.deepEqual(dit(vide), { titre: "Pas encore de quoi comparer", detail: "À noter la prochaine fois : le nombre de coups." });
  assert.doesNotMatch(V.courbes(peu, { tableau: false }), /data-valeurs="repere"/, "rien à ouvrir");
});
test("tennis : les cinq derniers résultats, dès le premier match", () => {
  const joue = (xs) => serie("tennis", xs, (r) => ({ match_result: r }), 5), G = "Victoire", P = "Defaite";
  const f = faits(joue([P, P, G, P, P, G, G, P, G, G]));
  assert.deepEqual([repere(f).forme, repere(f).resultats], ["bilan", ["gagne", "gagne", "perdu", "gagne", "gagne"]]);
  assert.deepEqual(dit(f), { titre: "Tu gagnes plus : 4 victoires sur 5, contre 1 avant", detail: "La force des adversaires change le résultat." });
  assert.deepEqual([...V.courbes(f, { tableau: false }).matchAll(/<span aria-hidden="true">([VND])<\/span>/g)].map((m) => m[1]), ["V", "V", "D", "V", "V"]);
  assert.match(V.courbes(f, { tableau: false }), /Dernier match à droite/);
  assert.match(plat(V.courbes(f, { tableau: false })), /D 14 décembre 2026, Défaite V .*V Dernier match, 19 décembre 2026, Victoire|V Dernier match, 19 décembre 2026, Victoire/);
  assert.doesNotMatch(V.courbes(faits(joue([G])), { tableau: false }), /Dernier match à droite/);
  const trois = faits(joue([P, "Nul", G]));
  assert.deepEqual(dit(trois), { titre: "Tes 3 derniers matchs : 1 victoire, 1 nul, 1 défaite", detail: "Encore 7 résultats pour savoir si tu progresses." });
  assert.deepEqual(dit(faits(joue([G, G, G, G, P, P, P, P, G, P]))), { titre: "Tes 5 derniers matchs : 1 victoire, 4 défaites", detail: "Les 5 d’avant : 4 victoires, 1 défaite. La force des adversaires change le résultat." });
  assert.equal(dit(faits(joue([G, P, G, P, G, P, G, P, G, P]))).titre, "Stable : 2 victoires sur 5");
  assert.match(plat(V.tableau(repere(f), f)), /19 décembre 2026 Victoire/);
});
test("le record du golf se dit en une phrase ; un record d’avant garde la sienne", () => {
  const { dernier } = R.records(golf([104, 105, 103, 102, 100, 97, 96, 95, 94, 93], {}), { sport: "golf" });
  assert.deepEqual([dernier.mesure, dite(V.marque.dernier(dernier, NOW))], ["coups", "Ton meilleur score sur 18 trous. Avant : 94 coups, le 12 décembre."]);
  assert.equal(plat(V.marque.quandEtGain(dernier, NOW)), "18 déc., contre 94 coups avant");
  assert.match(V.marque.histoire(dernier), /Plus haut, c’est mieux/);
  const rame = R.records([seance("rowing_machine", 20, { distance_m: 2000 }, { val: 8.1, duree: 8.1 }), seance("rowing_machine", 3, { distance_m: 2000 }, { val: 7.75, duree: 7.75 })], { sport: "rowing_machine" }).dernier;
  assert.equal(dite(V.marque.dernier(rame, NOW)), "Ton meilleur temps sur 2 000 m. Avant : 8:06, le 4 décembre.");
  const noms = Object.keys(TitanRepere.NOMS);
  assert.deepEqual(noms.filter((m) => !TITAN_TEXTES.progres.repere.records[m]), [], "chaque record a sa phrase");
});
test("sous une heure, l’axe est en minutes ; au-delà, en heures", () => {
  assert.deepEqual(V.enHeures([10, 20, 15]).valeurs, [10, 20, 15]);
  assert.equal(plat(V.enHeures([10, 20, 15]).format(20)), "20 min");
  assert.deepEqual(V.enHeures([60, 90]).valeurs, [1, 1.5]);
  assert.equal(plat(V.enHeures([60, 90]).format(1.5)), "1 h 30");
  const f = faits(serie("darts", Array(12).fill(12), () => ({}), 7).map((l) => ({ ...l, val: 12, details: { ...l.details, duration: 12 } })));
  const axe = [...V.dessin(f.reponses.find((r) => r.id === "temps"), f).matchAll(/class="gr-y">([^<]+)</g)].map((m) => m[1]);
  assert.equal(axe.at(-1), "0");
  assert.ok(axe.every((x) => /^\d+$/.test(x)) && Number(axe[0]) >= 12, `des minutes entières : ${axe}`);
});
test("planche : la plus longue tenue remplace une réponse qui n’existait pas", () => {
  const f = faits(serie("plank", [60, 62, 61, 65, 70, 74, 80, 82, 85, 90], (s) => s).map((l, k) => ({ ...l, details: { duration: 20, extras: {}, exercises: [{ name: "Planche", kind: "hold", setRows: [{ seconds: [60, 62, 61, 65, 70, 74, 80, 82, 85, 90][k] }] }] } })));
  assert.deepEqual(dit(f), { titre: "Tu progresses : 82 s, contre 62 avant", detail: "Planche, plus longue tenue. Tes 5 dernières séances, face aux 5 d’avant." });
});
test("rien pour le parachutisme, la plongée, l’apnée ; rien pour ce qui ne se compare pas ; rien quand une allure répond déjà", () => {
  for (const sport of ["skydiving", "diving", "freediving", "yoga", "surfing"]) assert.equal(repere(faits(Array.from({ length: 12 }, (_, k) => seance(sport, k * 5 + 1)), sport)), undefined, sport);
  const course = Array.from({ length: 12 }, (_, k) => seance("running", k * 5 + 1, {}, { val: 10, unit: "km", duree: 50 + k }));
  assert.deepEqual(faits(course).reponses.map((r) => r.id), ["volume", "allure", "programme"]);
  assert.equal(R.construire(golf([99, 98, 97, 96]), { now: NOW }).reponses.some((r) => r.id === "repere"), false, "tous les sports : aucune mesure commune");
});
test("au laboratoire : le repère du sport, sauf quand Progrès répond déjà par l’allure ou la charge", () => {
  const L = require("../js/core/laboratoire.js"), dix = (sport, extras, o) => Array.from({ length: 10 }, (_, k) => seance(sport, k * 5 + 1, extras, o));
  assert.equal(L.repere("golf", dix("golf", { strokes: 96, holes: 18 })).mesure, "coups");
  const course = dix("running", {}, { val: 10, unit: "km", duree: 50 });
  assert.equal(TitanRepere.pour("running", course).mesure, "allure");
  assert.deepEqual(L.repere("running", course), { etat: "absent" });
  assert.equal(L.repere("surfing", dix("surfing")).etat, "sans", "un sport qui ne se compare pas le dit ici");
});

test("les réponses d’avant restent toutes, et la période ne change pas la comparaison", () => {
  const logs = golf([104, 105, 103, 102, 100, 97, 96, 95, 94, 93]);
  assert.deepEqual(faits(logs).reponses.map((r) => r.id), ["repere", "temps", "programme"]);
  assert.deepEqual(dit(faits(logs, "golf", "4s")), dit(faits(logs, "golf", "1a")));
  const garde = globalThis.TitanRepere;
  try { globalThis.TitanRepere = undefined; assert.deepEqual(faits(logs).reponses.map((r) => r.id), ["temps", "programme"]); } finally { globalThis.TitanRepere = garde; }
});
test("chaque phrase possible est courte et entière, pour tous les sports", () => {
  const mots = (t) => (plat(t).match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
  for (const { id } of TitanSports.all()) {
    const x = TitanRepere.pour(id, [seance(id, 3), seance(id, 9)], { now: NOW }), d = V.direRepere(x);
    if (x.etat === "absent") { assert.equal(d, null); continue; }
    if (x.etat === "sans" && ["champ", "epreuve"].includes(x.raison)) { assert.equal(d, null); continue; }
    assert.ok(d.titre, id);
    assert.doesNotMatch(`${d.titre} ${d.detail}`, /undefined|\{|\[object|NaN|progres\.|repere\./, id);
    for (const phrase of `${d.titre}. ${d.detail}`.split(/[.:]\s/)) assert.ok(mots(phrase) <= 12, `${id} : ${phrase}`);
  }
});
test("partout où les records se lisent, le repère est chargé : le même carnet donne les mêmes marques sur toutes les pages", () => {
  const racine = new URL("../", import.meta.url), pages = readdirSync(racine).filter((f) => f.endsWith(".html"));
  const lues = pages.filter((f) => readFileSync(new URL(f, racine), "utf8").includes("/js/sport-insights.js"));
  assert.ok(lues.length > 10);
  for (const f of lues) assert.match(readFileSync(new URL(f, racine), "utf8"), /\/js\/core\/repere\.js\?v=\d/, f);
});
