// N2 : « Mes modèles », l'éditeur et le choix d'un exercice, sans navigateur. Ce qui s'écrit dans l'éditeur se relit pareil.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import vm from "node:vm";
const require = createRequire(import.meta.url);
const ROOT = new URL("..", import.meta.url).pathname;
const read = (p) => readFileSync(ROOT + p, "utf8");
const memoire = new Map();
globalThis.localStorage = { getItem: (k) => memoire.get(k) ?? null, setItem: (k, v) => memoire.set(k, String(v)), removeItem: (k) => memoire.delete(k) };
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
globalThis.TitanModeles = require("../js/core/modeles.js");
globalThis.TitanNouvelle = require("../js/app/nouvelle-seance.js");
globalThis.TitanSaisie = require("../js/app/seance-vues.js");
globalThis.TitanSaisieStructure = require("../js/app/seance-structure.js");
globalThis.TitanBibliotheque = require("../js/app/bibliotheque.js");
globalThis.TitanExercices = require("../js/core/exercices.js");
globalThis.TitanSchemas = require("../js/core/schemas.js");
require("../js/core/exercices-fr.js");
const C = globalThis.TitanChoixExercice = require("../js/app/choix-exercice.js");
const MM = require("../js/app/modeles.js");
const plat = (html) => html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
globalThis.state = { user: { id: "guest_1" }, history: [] };
const cible = (n, plan) => Array.from({ length: n }, () => ({ plan }));
const CAS = {
  "Bas du corps": { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ kind: "weighted", name: "Squat", ex: "squat", rest: 120, sets: cible(3, { reps: 8, kg: 60 }) }, { kind: "hold", name: "Gainage (planche)", rest: 60, sets: cible(3, { s: 45 }) }] }] },
  "Pyramide": { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ kind: "weighted", name: "Développé couché", rest: 90, sets: [{ plan: { reps: 10, kg: 50 } }, { plan: { reps: 8, kg: 57.5 } }, { plan: { reps: 6, kg: 65 } }] }] }] },
  "Six fois 400": { v: 1, parts: [{ sport: "running", plan: { min: 50 }, blocks: [{ kind: "effort", name: "Répétitions prévues", rest: 90, sets: cible(6, { m: 400 }) }] }] },
  "Enchaînement": { v: 1, parts: [{ sport: "cycling", plan: { min: 60, km: 30 } }, { sport: "transition", plan: { min: 1.5 } }, { sport: "running", plan: { min: 25, km: 5 } }] },
  "Deux mille": { v: 1, parts: [{ sport: "swimming", plan: { m: 2000, min: 45 } }] },
};

test("l'éditeur rend exactement le modèle qu'on lui a donné", () => {
  for (const [titre, structure] of Object.entries(CAS)) {
    const propre = TitanStructure.nettoyer(structure);
    assert.ok(propre, titre);
    assert.deepEqual(TitanStructure.nettoyer(MM.deEdition(MM.enEdition({ titre, structure: propre }))), propre, titre);
  }
});

test("un modèle vide ne se garde pas ; un exercice sans cible se dit au lieu de disparaître", () => {
  const E = MM.enEdition({ structure: { v: 1, parts: [{ sport: "muscu_gym", blocks: [] }] } });
  assert.equal(MM.deEdition(E), null);
  E.parts[0].blocs.push({ kind: "weighted", name: "Squat", rest: "", series: "4", reps: "", kg: "" });
  assert.deepEqual(MM.sansCible(E), { nom: "Squat", champ: "#e-0-0-reps" });
  E.parts[0].blocs[0].kg = "62,5"; E.parts[0].blocs[0].reps = "8";
  assert.equal(MM.sansCible(E), null);
  assert.equal(MM.deEdition(E).parts[0].blocks[0].sets.length, 4);
  assert.deepEqual(MM.deEdition(E).parts[0].blocks[0].sets[3], { plan: { reps: 8, kg: 62.5 } });
});

test("l'éditeur nomme chaque champ, et propose ce qui convient au sport", () => {
  const force = MM.editeurHtml(MM.enEdition({ titre: "Bas du corps", structure: CAS["Bas du corps"] })), course = MM.editeurHtml(MM.enEdition({ titre: "x", structure: CAS["Six fois 400"] }));
  for (const html of [force, course]) {
    const champs = [...html.matchAll(/<input id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(champs).size, champs.length, "un identifiant par champ");
    for (const id of champs) assert.ok(html.includes(`for="${id}"`), id);
  }
  assert.match(plat(force), /Ajouter un exercice/);
  assert.doesNotMatch(plat(force), /Ajouter des répétitions/);
  assert.match(plat(course), /Ajouter des répétitions/);
  assert.doesNotMatch(plat(force), /Monter Musculation/, "un seul sport ne se déplace pas");
});

test("la liste dit ce que contient chaque modèle ; vide, elle dit à quoi elle sert", () => {
  assert.match(plat(MM.listeHtml()), /Garde une séance/);
  let n = 0;
  for (const [title, structure] of Object.entries(CAS)) assert.equal(TitanBibliotheque.changer({ do: "template", id: ID(++n), title, structure }), null, title);
  const dit = plat(MM.listeHtml());
  for (const attendu of [/Bas du corps 2 exercices/, /Six fois 400 50 min/, /Enchaînement Vélo[^,]*, Course/, /Deux mille 2\s?000 m, 45 min/]) assert.match(dit, attendu);
  assert.match(MM.direRefus("plein"), /5 modèles/);
});

test("la page d'un modèle écrit les séries, le repos et chaque sport", () => {
  const force = plat(MM.pageHtml(TitanBibliotheque.modele(ID(1)))), suite = plat(MM.pageHtml(TitanBibliotheque.modele(ID(4)))), pyramide = plat(MM.pageHtml(TitanBibliotheque.modele(ID(2))));
  assert.match(force, /Squat 3 × 8 à 60 kg, Repos 2:00/);
  assert.match(force, /3 × 45 s/);
  assert.match(pyramide, /1 × 10 à 50 kg, 1 × 8 à 57,5 kg, 1 × 6 à 65 kg/);
  assert.match(suite, /30 km, 1 h/);
  assert.match(suite, /Transition/);
});

test("choisir un exercice : les siens d'abord, la bibliothèque ensuite, sans doublon, puis « Créer »", () => {
  TitanBibliotheque.changer({ do: "exercise", id: ID(50), name: "Tirage maison", muscle: "dos", equipment: "elastique", kind: "bodyweight", note: "Coudes près du corps." });
  const tout = C.lister("", { noms: ["Squat", "Ma machine"] });
  assert.deepEqual(tout.miens.map((e) => [e.nom, e.id]), [["Tirage maison", `mine:${ID(50)}`], ["Squat", "squat"], ["Ma machine", ""]]);
  assert.ok(!tout.reste.some((e) => e.nom === "Squat"));
  assert.ok(tout.connu);
  const html = C.resultats("Ma presse à moi", { noms: [] });
  assert.match(html, /data-creer="Ma presse à moi"/);
  assert.doesNotMatch(C.resultats("squat", {}), /data-creer/);
  assert.ok(C.lister("", { corporel: true }).reste.every((e) => e.genre !== "weighted"));
  assert.deepEqual(C.lister("", { noms: ["Ma machine"], filtre: "dos" }).miens.map((e) => e.nom), ["Tirage maison"]);
});

test("un modèle combiné garde une partie sans cible : « Muscu, puis course »", () => {
  const s = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ name: "Squat", kind: "weighted", sets: [{ plan: { reps: 8 } }] }] }, { sport: "transition" }, { sport: "running" }] };
  const E = MM.enEdition({ structure: s, titre: "Brique" });
  assert.equal(MM.sansCible(E), null);
  assert.deepEqual(MM.deEdition(E).parts.map((p) => p.sport), ["muscu_gym", "transition", "running"]);
});
