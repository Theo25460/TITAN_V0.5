// L3 (PRO-03, PRO-05, PRO-12, PRO-13, PRO-14, ACS-02) : ce que les trois vues de Progrès partagent sur le site. Le filtre gardé, la phrase
// de chaque courbe, les courbes elles-mêmes. Les nombres viennent de js/core/reponses.js (tests/reponses.test.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.window = globalThis;
globalThis.titanIcon = (n, c = "") => `<svg class="t-icon ${c}" data-i="${n}"></svg>`;
const boite = new Map();
globalThis.localStorage = { getItem: (k) => boite.get(k) ?? null, setItem: (k, v) => boite.set(k, String(v)), removeItem: (k) => boite.delete(k) };
require("../js/textes/fr.js");
for (const f of ["base", "commandes", "graphiques"]) require(`../js/ui/${f}.js`);
for (const f of ["core/format", "training-store", "core/effort", "core/sports-catalog", "core/sports", "sport-insights", "core/progress", "core/progression", "core/questions", "core/program-grid", "core/career", "core/reponses"]) require(`../js/${f}.js`);
TitanSports.ensure();
const V = require("../js/app/progres.js");

const NOW = new Date(2026, 11, 23, 20);
const jour = (recul) => { const d = new Date(2026, 11, 23, 12); d.setDate(d.getDate() - recul); return d.toISOString(); };
let n = 0;
const course = (recul, km, min, plus = {}) => ({ id: `c${n++}`, sport: "running", unit: "km", val: km, date: jour(recul), details: { duration: min, ...plus } });
const muscu = (recul, kg) => ({ id: `m${n++}`, sport: "muscu_gym", unit: "kg", val: 1, date: jour(recul), details: { duration: 60, exercises: [{ name: "Squat", setRows: [{ weight: kg, reps: 5 }] }] } });
const yoga = (recul) => ({ id: `y${n++}`, sport: "yoga", unit: "min", val: 40, date: jour(recul), details: { duration: 40, bio: { rpe: 3 } } });
const semaines = (nb, faire) => Array.from({ length: nb }, (_, k) => faire(k * 7 + 1, k)).flat();
const plat = (h) => String(h).replace(/<[^>]+>/g, " ").replace(/&#39;/g, "'").replace(/\s+/g, " ").trim();
const mots = (t) => (plat(t).match(/[\p{L}\p{N}]+(?:[’',.:/][\p{L}\p{N}]+)*/gu) || []).length;
const faits = (logs, o) => TitanReponses.construire(logs, { now: NOW, ...o });
const phrases = (f) => f.reponses.map((r) => plat(V.phrase(r, f).titre));

const REGULIER = [...semaines(12, (r, k) => [course(r, k < 5 ? 10 : 8, k < 5 ? 53 : 46), course(r + 1, k < 5 ? 8 : 5, k < 5 ? 43 : 29), muscu(r + 2, 60 + (12 - k))])];

test("PRO-13 : le titre d'une courbe est la réponse, en douze mots au plus", () => {
  const f = faits(REGULIER, { sport: "running", periode: "3m" });
  const t = phrases(f);
  assert.equal(t[0], "Tu cours plus : 18 km par semaine, contre 13 avant");
  assert.match(t[1], /^Et plus vite : 5:\d\d \/km, contre 5:\d\d avant$/);
  assert.equal(t[2], "Musculation en salle aussi : 11 semaines sur 12");
  for (const sport of [null, "running", "muscu_gym"]) for (const periode of TitanReponses.PERIODES) for (const p of phrases(faits(REGULIER, { sport, periode }))) assert.ok(mots(p) <= 12, `${mots(p)} mots : ${p}`);
});

test("PRO-18 : une baisse se lit en nombres, sans adjectif", () => {
  const moins = semaines(12, (r, k) => [course(r, k < 5 ? 5 : 12, k < 5 ? 32 : 60), course(r + 1, k < 5 ? 4 : 8, 26)]);
  const t = phrases(faits(moins, { sport: "running" }));
  assert.equal(t[0], "9 km par semaine, contre 20 avant");
  assert.ok(t.every((p) => !/moins|lent|baisse|recul|chute|pire|faible/i.test(p)), t.join(" | "));
});

test("sans comparaison possible, la phrase donne la moyenne ou la dernière valeur", () => {
  const t = phrases(faits([course(1, 5, 30), course(8, 10, 55), course(15, 9, 50)], { sport: "running", periode: "4s" }));
  assert.equal(t[0], "9,5 km par semaine en moyenne");
  assert.equal(t[1], "Ton allure : 5:30 /km");
  assert.equal(phrases(faits(REGULIER, { sport: "running", periode: "1a" }))[0].includes("par mois"), true);
});

test("tous les sports : la régularité, le temps par sport, puis le programme", () => {
  const f = faits([...REGULIER, ...semaines(6, (r) => yoga(r + 3))], {});
  assert.equal(phrases(f)[0], "Tu as bougé 12 semaines sur 12");
  assert.equal(phrases(f)[2], "Le plus régulier : Course à pied, 12 semaines sur 12");
  assert.match(phrases(f)[1], /^\S.* en tête : \d+ % de ton temps$/);
});

test("PRO-14 et ACS-02 : une courbe a un nom, un tableau de valeurs et un bouton pour les voir", () => {
  const f = faits(REGULIER, { sport: "running" });
  const html = V.courbes(f);
  assert.equal((html.match(/<figure/g) || []).length, 3);
  assert.deepEqual([...html.matchAll(/class="gr gr-(\w+)/g)].map((m) => m[1]), ["barres", "ligne", "programme"]);
  assert.equal((html.match(/<table/g) || []).length, 3);
  assert.deepEqual([...html.matchAll(/data-valeurs="(\w+)"/g)].map((m) => m[1]), ["volume", "allure", "programme"]);
  assert.match(html, /<caption>Tu cours plus/);
  const tous = V.courbes(faits(REGULIER, {}));
  assert.deepEqual([...tous.matchAll(/class="gr gr-(\w+)/g)].map((m) => m[1]), ["crete", "parts", "programme"]);
});

test("PRO-07 : les barres partent de zéro, une semaine sans séance reste vide", () => {
  const html = V.courbes(faits(REGULIER, { sport: "running" }));
  assert.match(html, /bottom:0%"><span class="gr-y">0</);
  assert.match(html, /18 km/);
  assert.doesNotMatch(html, /NaN|undefined|null|\{\w+\}/);
});

test("trois repères au plus sous une courbe : des jours, des mois ou des années selon la période", () => {
  const de = (periode, sport = "running") => V.reperes(faits(semaines(60, (r) => course(r, 8, 44)), { sport, periode })).map((r) => r.texte);
  assert.deepEqual(de("4s"), ["30 nov.", "21 déc."]);
  assert.deepEqual(de("3m"), ["oct.", "nov.", "déc."]);
  assert.deepEqual(de("1a"), ["janv.", "juin", "déc."]);
  for (const p of TitanReponses.PERIODES) assert.ok(de(p).length <= 3, p);
});

test("PRO-05 : trop peu de séances, un exemple marqué comme tel et ce qu'il manque, au singulier comme au pluriel", () => {
  const vide = V.vide(faits([course(2, 5, 30)], { sport: "running" }));
  assert.match(plat(vide), /Exemple/);
  assert.match(plat(vide), /Encore 2 séances de course à pied pour ta première courbe/);
  assert.match(plat(V.vide(faits([course(2, 5, 30), course(4, 5, 30)], { sport: "running" }))), /Encore une séance de course à pied pour ta première courbe/);
  assert.match(plat(V.vide(faits([], {}))), /Encore 3 séances pour ta première courbe/);
  assert.equal((vide.match(/<(a|button)\b/g) || []).length, 1, "un bouton");
  // Assez de séances, mais aucune sur la période : on propose la période, pas une séance de plus.
  const ancien = V.vide(faits(semaines(6, (r) => course(r + 200, 8, 44)), { sport: "running", periode: "4s" }));
  assert.match(plat(ancien), /Aucune séance de course à pied sur 4 semaines/);
  assert.match(ancien, /data-periode="tout"/);
});

test("PRO-12 : le sport et la période restent choisis, par compte ; une valeur inconnue revient au départ", () => {
  boite.clear();
  assert.deepEqual(V.lireFiltre("a"), { sport: null, periode: "3m" });
  V.garderFiltre("a", { sport: "running" }); V.garderFiltre("a", { periode: "1a" });
  assert.deepEqual(V.lireFiltre("a"), { sport: "running", periode: "1a" });
  assert.deepEqual(V.lireFiltre("b"), { sport: null, periode: "3m" });
  boite.set("titan_progres_v1:a", '{"sport":"pas-un-sport","periode":"9z"}');
  assert.deepEqual(V.lireFiltre("a"), { sport: null, periode: "3m" });
  boite.set("titan_progres_v1:a", "{");
  assert.deepEqual(V.lireFiltre("a"), { sport: null, periode: "3m" });
  assert.deepEqual(V.lireFiltre("a", "?sport=cycling&periode=tout"), { sport: "cycling", periode: "tout" }, "une adresse passe avant ce qui est gardé");
});

test("les étiquettes : le sport et la période, pleines quand elles filtrent", () => {
  const html = V.etiquettes({ sport: "running", periode: "3m" });
  assert.match(html, /class="puce on"[^>]*data-filtre="sport"/);
  assert.match(plat(html), /^Course à pied 3 mois$/);
  assert.match(html, /aria-haspopup="dialog"/);
  assert.match(plat(V.etiquettes({ sport: null, periode: "tout" })), /^Tous les sports Depuis le début$/);
  assert.doesNotMatch(V.etiquettes({ sport: null, periode: "3m" }, { periode: false }), /data-filtre="periode"/);
});
