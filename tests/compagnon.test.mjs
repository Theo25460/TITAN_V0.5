// F25 : le compagnon. Il grandit avec les jours actifs, apprend des gestes, répond au sport du jour. Jamais faim, jamais triste, jamais parti.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.window = undefined;
for (const f of ["core/format", "training-store", "core/effort", "sport-insights", "core/sports-catalog", "core/sports", "core/progress", "core/career"]) vm.runInThisContext(read(`js/${f}.js`));
const C = require("../js/core/compagnon.js");

const MAINTENANT = new Date("2026-12-20T20:00:00Z");
const jourIl = (n) => new Date(MAINTENANT.getTime() - n * 86400000 - 3600000).toISOString();
let n = 0;
const seance = (date, sport = "running", champs = {}, details = { duration: 40 }) => ({ id: `s${++n}`, client_event_id: `e${n}`, sport, date, unit: "min", val: 40, syncStatus: "confirmed", details, ...champs });
const journal = (k, sport = "running", ecart = 1, fin = 0) => Array.from({ length: k }, (_, i) => seance(jourIl(fin + (k - 1 - i) * ecart), sport));
const etat = (logs, o = {}) => C.etat(logs, { now: MAINTENANT, ...o });
const SPORT = { endurance: "running", force: "muscu_gym", technique: "climbing", jeu: "tennis", mobilite: "yoga" };

test("Quatre âges, du renardeau au grand renard d'hiver, dans l'ordre", () => {
  assert.deepEqual(C.AGES.map((a) => a.id), ["renardeau", "jeune", "adulte", "hiver"]);
  const seuils = C.AGES.map((a) => a.jours);
  assert.ok(seuils.every((s, i) => !i || s > seuils[i - 1]) && seuils[0] <= 1 && seuils.at(-1) <= 365);
});

test("Avant la première journée active, il n'est pas encore là ; à la première, le renardeau arrive", () => {
  assert.equal(etat([]).age, null);
  assert.equal(etat(journal(1)).age, "renardeau");
});

test("L'âge et le nombre de jours annoncés sont exacts", () => {
  for (const [i, a] of C.AGES.entries()) {
    if (i) assert.equal(etat(journal(a.jours - 1)).age, C.AGES[i - 1].id);
    assert.equal(etat(journal(a.jours)).age, a.id);
  }
  for (const k of [1, 5, 20, 100]) {
    const { suivant } = etat(journal(k));
    assert.equal(etat(journal(k + suivant.reste)).age, suivant.id);
    assert.notEqual(etat(journal(k + suivant.reste - 1)).age, suivant.id);
  }
  assert.equal(etat(journal(400)).suivant, null);
});

test("Il apprend le geste du sport que l'on pratique ; les autres viennent quand même, plus tard", () => {
  assert.deepEqual(new Set(C.GESTES.filter((g) => g.famille).map((g) => g.famille)), new Set(Object.keys(TitanSports.FAMILY_LABEL)));
  for (const g of C.GESTES.filter((x) => x.famille)) {
    assert.ok(etat([seance(jourIl(0), SPORT[g.famille])]).gestes.includes(g.id), g.id);
    const autre = SPORT[g.famille === "force" ? "jeu" : "force"];
    assert.equal(etat(journal(g.tard - 1, autre)).gestes.includes(g.id), false);
    assert.ok(etat(journal(g.tard, autre)).gestes.includes(g.id), `${g.id} avec un autre sport`);
  }
});

test("Il répond au sport du jour ; sans séance aujourd'hui, il se repose, content", () => {
  for (const [famille, sport] of Object.entries(SPORT)) {
    const g = C.GESTES.find((x) => x.famille === famille);
    assert.equal(etat([seance(jourIl(3)), seance(jourIl(0), sport)]).geste, g.id, sport);
  }
  assert.ok(C.CALMES.includes(etat([seance(jourIl(3), "yoga")]).geste));
});

test("Après une longue absence il est là, du même âge, et rien ne parle de l'absence", () => {
  const frais = etat(journal(70)), vieux = etat(journal(70, "running", 1, 500));
  assert.equal(vieux.age, frais.age);
  assert.deepEqual(vieux.gestes, frais.gestes);
  assert.ok(C.CALMES.includes(vieux.geste));
  assert.doesNotMatch(read("js/core/compagnon.js").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, ""), /faim|triste|malade|parti|absence|fatigue/);
});

test("Trois autres compagnons viennent plus tard, et l'on choisit qui accompagne", () => {
  assert.equal(C.AUTRES.length, 3);
  const [premier] = C.AUTRES;
  assert.deepEqual(etat(journal(premier.jours - 1)).venus, []);
  const e = etat(journal(premier.jours));
  assert.deepEqual(e.venus, [premier.id]);
  assert.equal(e.qui, "renard", "le renard reste tant que l'on n'a pas choisi");
  assert.equal(etat(journal(premier.jours), { choix: premier.id }).qui, premier.id);
  assert.equal(etat(journal(3), { choix: premier.id }).qui, "renard", "pas encore rencontré");
  assert.equal(etat(journal(3), { choix: "__proto__" }).qui, "renard");
});

test("Une séance supprimée ne le fait pas rajeunir ; le nombre annoncé reste exact", () => {
  const jeune = C.AGES[1].jours, logs = journal(jeune), m = C.retenir(null, etat(logs)), e = etat(logs.slice(1), { memoire: m });
  assert.equal(e.age, "jeune");
  assert.equal(e.suivant.reste, C.AGES[2].jours - (jeune - 1));
  for (const memoire of [undefined, null, 4, "x", [], { age: 99 }, { age: "vieux" }, { gestes: "tous" }, { gestes: ["__proto__"] }]) assert.equal(etat(logs, { memoire }).age, "jeune");
});

test("Fin de séance : un nouvel âge, un nouveau geste ou une rencontre, une seule fois", () => {
  const logs = journal(C.AGES[1].jours), derniere = logs.at(-1), o = { now: MAINTENANT };
  const s = C.nouveau(derniere, logs, o);
  assert.equal(s.age, "jeune");
  assert.equal(C.nouveau(derniere, logs, { ...o, memoire: C.retenir(null, etat(logs), { vu: true }) }), null);
  assert.ok(C.nouveau(derniere, logs, { ...o, memoire: C.retenir(null, etat(logs)) }));
  const yoga = seance(jourIl(0), "yoga"), avec = [...journal(3, "running", 1, 1), yoga];
  assert.deepEqual(C.nouveau(yoga, avec, o).gestes, [C.GESTES.find((g) => g.famille === "mobilite").id]);
  assert.equal(C.nouveau(derniere, logs, { ...o, entier: false }), null);
});

test("Un journal incomplet n'annonce aucun nombre", () => {
  const e = etat(journal(5), { entier: false });
  assert.equal(e.jours, null);
  assert.equal(e.suivant, null);
});

test("Les autres animaux n'ont que les poses qui leur vont, et aucune autre n'est jamais montrée", () => {
  const logs = journal(260);
  for (const a of C.AUTRES) {
    assert.equal(a.gestes[0], "assis");
    for (const g of C.GESTES) {
      const e = etat([...logs, ...(g.famille ? [seance(jourIl(0), SPORT[g.famille])] : [])], { choix: a.id });
      assert.equal(e.qui, a.id);
      assert.deepEqual(e.poses, a.gestes);
      assert.ok(a.gestes.includes(e.geste), `${a.id} ${e.geste}`);
      assert.equal(e.gestes.length, C.GESTES.length, "ce que le renard sait ne se perd pas");
    }
  }
  assert.deepEqual(etat(logs).poses, etat(logs).gestes);
});

test("Son image : une par âge et par geste pour le renard, une par geste pour les autres, jamais un nom sans fin", () => {
  assert.equal(C.image({ qui: "renard", age: "adulte", geste: "guette" }), "renard-adulte-guette");
  assert.equal(C.image({ qui: "renard", age: null, geste: "assis" }), "renard-renardeau-assis");
  assert.equal(C.image({ qui: "loutre", age: "hiver", geste: "assis" }, "couche"), "loutre-couche");
});

test("Le renard du village : adulte et seul, il connaît tous ses gestes, ne compte rien et n'annonce personne", () => {
  const e = C.auVillage();
  assert.deepEqual([e.qui, e.age, e.geste, e.jours, e.venus, e.suivant, e.prochain], ["renard", "adulte", "assis", null, [], null, null]);
  assert.deepEqual(e.poses, C.GESTES.map((g) => g.id));
  assert.equal(C.image(C.auVillage("porte")), "renard-adulte-porte");
  assert.deepEqual(Object.keys(e).sort(), Object.keys(etat(journal(3))).sort(), "la même forme que le compagnon : les écrans sont les mêmes");
});
