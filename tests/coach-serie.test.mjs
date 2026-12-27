// N9, un geste pour plusieurs sportifs : les périodes, ce que la vérification compte, ce qui part, et une réponse perdue qui se rejoue.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
globalThis.TitanFormat = require("../js/core/format.js");
require("../js/training-store.js");
globalThis.TitanCoachTableau = require("../js/app/coach-tableau.js");
const S = require("../js/core/coach-serie.js");
const jeudi = new Date(2027, 0, 14, 10), a = { link_id: "a", athlete_name: "Aya", key: "ka", effects: [{ ref: "1", effect: "updated", day: "2027-01-15", before: { title: "Footing", planned_date: "2027-01-15" }, after: { title: "Footing", planned_date: "2027-01-17" }, clash: true }, { ref: "2", effect: "change_proposed" }, { ref: "3", effect: "kept_done" }] };
const b = { link_id: "b", athlete_name: "Bo", key: "kb", effects: [{ ref: "4", effect: "kept_accepted" }, { ref: "5", effect: "skipped" }] }, c = { link_id: "c", athlete_name: "Cy", error: "COACH_CAPACITY_PAUSED" }, d = { link_id: "d", athlete_name: "Di", key: "kd", effects: [{ ref: "n1", effect: "created" }] };

test("les périodes partent d'aujourd'hui ou du lundi suivant, jamais d'un jour passé", () => {
  assert.deepEqual(S.periode("cette", jeudi), { from: "2027-01-14", to: "2027-01-17" });
  assert.deepEqual(S.periode("prochaine", jeudi), { from: "2027-01-18", to: "2027-01-24" });
  assert.deepEqual(S.periode("suite", jeudi), { from: "2027-01-14", to: "2027-04-08" });
  assert.deepEqual(S.periode("cette", new Date(2027, 0, 17, 22)), { from: "2027-01-17", to: "2027-01-17" }, "un dimanche soir");
});
test("la vérification compte chaque effet une fois, et les jours déjà pris", () => {
  assert.deepEqual(S.bilan([a, b, c, d]), { sportifs: 2, change: 1, attend: 1, nouvelle: 1, retire: 0, message: 0, garde: 2, laisse: 1, version: 0, prises: 1, erreurs: 1 });
  assert.equal(S.bilan([a, d], new Set(["a"])).sportifs, 1, "un sportif laissé de côté ne compte plus");
});
test("ne part que ce qui change, avec la clé de ce qui a été lu", () => {
  assert.deepEqual(S.envoi([a, b, c, d]), { links: ["a", "d"], keys: { a: "ka", d: "kd" } });
  assert.deepEqual(S.envoi([a, b, c, d], new Set(["a"])), { links: ["d"], keys: { d: "kd" } });
  assert.deepEqual(S.envoi([b]), { links: [], keys: {} });
});
test("un effet que l'application ne connaît pas ne compte jamais comme un changement", () => {
  assert.equal(S.genre("kept_nouveau"), "garde");
  assert.deepEqual(S.envoi([{ link_id: "x", key: "k", effects: [{ effect: "autre" }] }]).links, []);
});
test("seule une séance qui change encore peut être laissée de côté", () => {
  assert.deepEqual(["updated", "change_proposed", "created", "cancelled", "skipped", "kept_done", "program", "message"].map((effect) => S.decochable({ effect })), [true, true, true, true, true, false, false, false]);
});
test("les écarts disent le champ, avant et après", () => {
  assert.deepEqual(S.ecarts(a.effects[0]), [{ quoi: "planned_date", avant: "2027-01-15", apres: "2027-01-17" }]);
  assert.deepEqual(S.ecarts({ after: { title: "Neuve" } }), []);
});
test("le résultat sépare ceux qui ont reçu, ceux dont les faits ont changé, et les échecs", () => {
  const r = S.resultat([{ link_id: "a", status: "sent" }, { link_id: "b", status: "error", error: "COACH_CONFLICT" }, { link_id: "c", status: "error", error: "COACH_CAPACITY_PAUSED" }, { link_id: "d", status: "nothing" }]);
  assert.deepEqual([r.envoyes, r.changes, r.erreurs, r.rien].map((l) => l.map((x) => x.link_id)), [["a"], ["b"], ["c"], ["d"]]);
});
test("les jours déjà pris se laissent d'un geste : seulement ce qui tomberait dessus et peut encore changer", () => {
  const e = (ref, effect, clash) => ({ ref, effect, clash });
  assert.deepEqual(S.prises({ effects: [e("a", "updated", true), e("b", "updated", false), e("c", "change_proposed", true), e("d", "kept_done", true), e("e", "skipped", true), e("n1", "created", true)] }), ["a", "c", "n1"]);
  assert.deepEqual(S.prises({ error: "SHARING_UNAVAILABLE", effects: [e("a", "updated", true)] }), []);
  assert.deepEqual(S.prises({}), []);
});

test("« [nom] » devient le nom de chacun", () => {
  assert.equal(S.nommer(" Bonjour [nom], bravo [nom] ! ", "Aya Morel"), "Bonjour Aya Morel, bravo Aya Morel !");
  assert.equal(S.nommer("Bonne semaine", "Aya"), "Bonne semaine");
  // Sans prénom sûr, rien n'est deviné : le mot s'efface avec l'espace d'avant.
  assert.equal(S.nommer("Bonjour [nom], bravo [nom] !", ""), "Bonjour, bravo !");
});
test("la même demande garde son identifiant jusqu'à la réponse ; une autre en a un neuf", () => {
  const r = S.registre(), un = r.pour({ kind: "shift", links: ["a"] });
  assert.equal(r.pour({ kind: "shift", links: ["a"] }), un);
  assert.notEqual(r.pour({ kind: "shift", links: ["b"] }), un);
  r.oublier({ kind: "shift", links: ["a"] });
  assert.notEqual(r.pour({ kind: "shift", links: ["a"] }), un);
});
