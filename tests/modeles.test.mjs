// N2 : les modèles et les exercices à soi (js/core/modeles.js). Tout marche hors ligne, repart tout seul et une seule fois ; la plus récente gagne.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
require("../js/core/structure.js");
const M = require("../js/core/modeles.js");
const ID = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const squat = (kg = 60) => ({ v: 1, parts: [{ sport: "muscu_gym", blocks: [{ ex: "squat", name: "Squat", sets: [{ plan: { reps: 8, kg } }] }] }] });
const modele = (n, titre = `Modèle ${n}`, at = 1000 + n, structure = squat()) => ({ do: "template", id: ID(n), title: titre, structure, at });

test("un modèle gardé hors ligne est là tout de suite et attend son envoi", () => {
  const e = M.appliquer(M.VIDE, modele(1, "  Bas du   corps "));
  assert.deepEqual(e.templates.map((t) => t.title), ["Bas du corps"]);
  assert.equal(e.attente.length, 1);
  assert.equal(M.VIDE.templates.length, 0, "rien n'est changé sur place");
});

test("deux changements du même modèle ne font qu'un envoi ; un modèle créé puis retiré hors ligne part quand même, sans risque", () => {
  let e = M.appliquer(M.appliquer(M.VIDE, modele(1)), modele(1, "Autre nom", 5000));
  assert.deepEqual(e.attente.map((o) => o.title), ["Autre nom"]);
  e = M.appliquer(e, { do: "template_remove", id: ID(1), at: 6000 });
  assert.deepEqual([e.templates, e.attente.map((o) => o.do)], [[], ["template_remove"]]);
});

test("la réponse du serveur prend la place, ce qui a été changé pendant l'envoi reste au-dessus", () => {
  let e = M.appliquer(M.VIDE, modele(1));
  const envoi = M.aEnvoyer(e);
  e = M.appliquer(e, modele(2));
  const r = M.recu(e, { library: { templates: [{ id: ID(1), title: "Modèle 1", structure: squat(), updated_at: "2026-12-26T10:00:00Z" }, { id: ID(9), title: "D'un autre appareil", structure: squat() }], exercises: [], limits: { templates: 20, exercises: 100 } }, refused: [] }, envoi);
  assert.deepEqual(r.etat.templates.map((t) => t.id).sort(), [ID(1), ID(2), ID(9)]);
  assert.deepEqual(r.etat.attente.map((o) => o.id), [ID(2)]);
  assert.equal(r.etat.limits.templates, 20);
  assert.deepEqual(r.refus, []);
});

test("un changement refait pendant son propre envoi n'est pas perdu", () => {
  let e = M.appliquer(M.VIDE, modele(1));
  const envoi = M.aEnvoyer(e);
  e = M.appliquer(e, modele(1, "Changé entre-temps", 9000));
  const r = M.recu(e, { library: { templates: [{ id: ID(1), title: "Modèle 1", structure: squat() }], exercises: [] }, refused: [] }, envoi);
  assert.equal(r.etat.templates[0].title, "Changé entre-temps");
  assert.equal(r.etat.attente.length, 1);
});

const compte = (n, max = 5, plus = {}) => ({ library: { templates: Array.from({ length: n }, (_, k) => ({ id: ID(100 + k), title: `Du compte ${k}`, structure: squat() })), exercises: [], limits: { templates: max, exercises: 100 } }, ...plus });

test("un refus du serveur se dit, ne repart pas en boucle, et le modèle reste sur l'appareil", () => {
  const e = M.appliquer(M.VIDE, modele(1)), envoi = M.aEnvoyer(e);
  const r = M.recu(e, compte(5, 5, { refused: [{ id: ID(1), code: "FULL" }] }), envoi);
  assert.deepEqual([r.refus.map((x) => [x.code, x.op.title]), r.etat.attente, r.etat.templates.length], [[["FULL", "Modèle 1"]], [], 6]);
  assert.equal(r.etat.templates[0].title, "Modèle 1");
  assert.ok(M.enAttente(r.etat, ID(1)), "il n'est que sur cet appareil, et cela se dit");
  const garde = M.relire(JSON.parse(JSON.stringify(r.etat)));
  assert.deepEqual(garde, r.etat, "fermée puis rouverte, l'application le retrouve");
  const encore = M.recu(garde, compte(5));
  assert.deepEqual([encore.etat.templates.length, encore.etat.attente.length, encore.refus.length], [6, 0, 0], "lire le compte ne l'efface pas et ne le renvoie pas");
});

test("une place se libère dans le compte : le modèle resté ici repart, un seul s'il n'y a qu'une place", () => {
  let e = M.appliquer(M.appliquer(M.VIDE, modele(1)), modele(2));
  const envoi = M.aEnvoyer(e);
  e = M.recu(e, compte(5, 5, { refused: [{ id: ID(1), code: "FULL" }, { id: ID(2), code: "FULL" }] }), envoi).etat;
  assert.equal(e.templates.length, 7);
  e = M.recu(e, compte(4)).etat;
  assert.deepEqual([e.attente.length, e.templates.length], [1, 6]);
  e = M.recu(e, compte(4, 20)).etat;
  assert.deepEqual([e.attente.length, e.templates.length], [2, 6]);
});

test("changer ou supprimer un modèle resté ici : il repart avec son changement, ou s'en va", () => {
  const e = M.appliquer(M.VIDE, modele(1)), plein = M.recu(e, compte(5, 5, { refused: [{ id: ID(1), code: "FULL" }] }), M.aEnvoyer(e)).etat;
  const change = M.appliquer(plein, modele(1, "Autre nom", 9000));
  assert.deepEqual([change.attente.map((o) => o.title), change.templates[0].title, change.templates.length], [["Autre nom"], "Autre nom", 6]);
  const parti = M.appliquer(plein, { do: "template_remove", id: ID(1), at: 9000 });
  assert.equal(parti.templates.length, 5);
  assert.equal(M.recu(parti, compte(5, 5, { refused: [] }), M.aEnvoyer(parti)).etat.templates.length, 5);
});

test("un modèle que le compte ne sait pas lire reste ici et ne repart pas seul ; changé plus tard ailleurs, c'est l'autre qui reste", () => {
  const e = M.appliquer(M.VIDE, modele(1)), envoi = M.aEnvoyer(e);
  const illisible = M.recu(e, compte(1, 5, { refused: [{ id: ID(1), code: "INVALID" }] }), envoi).etat;
  assert.deepEqual([illisible.templates.length, illisible.attente.length], [2, 0]);
  assert.equal(M.recu(illisible, compte(1)).etat.attente.length, 0);
  const ailleurs = M.recu(e, { library: { templates: [{ id: ID(1), title: "Changé ailleurs", structure: squat() }], exercises: [] }, refused: [{ id: ID(1), code: "OLDER" }] }, envoi);
  assert.deepEqual([ailleurs.etat.templates.map((t) => t.title), ailleurs.refus.map((r) => [r.code, r.nom])], [["Changé ailleurs"], [["OLDER", "Modèle 1"]]]);
});

test("« Annuler » remet un modèle supprimé, même quand la liste dépasse la limite", () => {
  let e = { ...M.VIDE, limits: { templates: 20, exercises: 100 } };
  for (let n = 1; n <= 12; n++) e = M.appliquer(e, modele(n));
  e = M.appliquer({ ...e, limits: { templates: 5, exercises: 100 } }, { do: "template_remove", id: ID(3), at: 9000 });
  assert.equal(M.refus(e, modele(3)), "plein");
  assert.equal(M.refus(e, modele(3), { retour: true }), null);
  assert.equal(M.refus(e, modele(3, " "), { retour: true }), "sansNom");
});

test("TITAN+ terminé avec douze modèles : tous restent, se changent et se suppriment ; seule la liste ne grandit plus", () => {
  const reponse = compte(12), ids = (e) => e.templates.map((m) => m.id).sort();
  let e = M.recu(M.VIDE, reponse, []).etat;
  assert.deepEqual([e.templates.length, e.limits.templates], [12, 5]);
  assert.deepEqual(ids(M.relire(JSON.parse(JSON.stringify(e)))), ids(e), "relus sur l'appareil sans rien perdre");
  const change = { do: "template", id: ID(107), title: "Renommé", structure: squat(), at: 9000 };
  assert.equal(M.refus(e, change), null);
  e = M.appliquer(e, change);
  const envoi = M.aEnvoyer(e);
  assert.deepEqual(envoi.map((o) => o.id), [ID(107)]);
  reponse.library.templates = reponse.library.templates.map((m) => (m.id === ID(107) ? { ...m, title: "Renommé" } : m));
  const r = M.recu(e, { ...reponse, refused: [] }, envoi);
  assert.deepEqual([r.refus, r.etat.templates.length, r.etat.attente.length, r.etat.gardes.length], [[], 12, 0, 0]);
  assert.equal(r.etat.templates.find((m) => m.id === ID(107)).title, "Renommé");
  assert.equal(M.refus(r.etat, modele(1)), "plein");
  assert.equal(M.appliquer(r.etat, { do: "template_remove", id: ID(107), at: 9500 }).templates.length, 11);
});

test("ce qui est refusé avant d'être gardé : sans nom, vide, plein, nom déjà pris", () => {
  let e = M.VIDE;
  for (let n = 1; n <= 5; n++) e = M.appliquer(e, modele(n));
  assert.equal(M.refus(e, modele(6)), "plein", "cinq sans TITAN+");
  assert.equal(M.refus(e, modele(5, "Renommé")), null, "changer le cinquième reste possible");
  assert.equal(M.refus(e, modele(5, "modèle 1")), "pris");
  assert.equal(M.refus({ ...e, limits: { templates: 20, exercises: 100 } }, modele(6)), null);
  assert.equal(M.refus(M.VIDE, modele(1, "   ")), "sansNom");
  assert.equal(M.refus(M.VIDE, modele(1, "Rien", 1, { v: 1, parts: [] })), "vide");
  assert.equal(M.refus(M.VIDE, { do: "exercise", id: ID(1), name: "Presse du club", muscle: "jambes" }), null);
  assert.equal(M.refus(M.VIDE, { do: "exercise", id: ID(1), name: "" }), "sansNom");
});

test("un modèle qui contient du « fait » n'est gardé qu'avec ses cibles", () => {
  const e = M.appliquer(M.VIDE, modele(1, "x", 1, { v: 1, parts: [{ sport: "muscu_gym", done: { min: 40 }, blocks: [{ name: "Squat", sets: [{ done: { reps: 5, kg: 90 } }] }] }] }));
  assert.doesNotMatch(JSON.stringify(e.templates[0].structure), /done/);
});

test("une mémoire abîmée ou d'une autre version repart vide, sans perdre l'écran", () => {
  for (const v of [null, "x", [], { templates: 3 }, { templates: [{ id: "x", title: 3 }], exercises: [null], attente: "?" }]) assert.deepEqual(M.relire(v), M.VIDE);
  const e = M.appliquer(M.VIDE, modele(1));
  assert.deepEqual(M.relire(JSON.parse(JSON.stringify(e))), e);
});

test("remplacer un exercice pour la suite : seulement celui-là, avec ses séries", () => {
  const s = { v: 1, parts: [{ sport: "muscu_gym", blocks: [{ ex: "squat", name: "Squat", rest: 120, sets: [{ plan: { reps: 8, kg: 60 } }] }, { name: "Mollets", sets: [{ plan: { reps: 15 } }] }] }] };
  const n = M.remplacer(s, "squat", { ex: "presse-a-cuisses", name: "Presse à cuisses", kind: "weighted" });
  assert.deepEqual(n.parts[0].blocks[0], { ex: "presse-a-cuisses", name: "Presse à cuisses", kind: "weighted", rest: 120, sets: [{ plan: { reps: 8 } }] }, "une charge ne vaut que pour son exercice");
  assert.equal(n.parts[0].blocks[1].name, "Mollets");
  assert.equal(s.parts[0].blocks[0].name, "Squat");
});

test("une séance prévue retrouve son modèle par son nom et son sport", () => {
  const e = M.appliquer(M.VIDE, modele(1, "Bas du corps"));
  assert.equal(M.duPlan(e, { sport: "muscu_gym", note: "bas du corps" })?.id, ID(1));
  assert.equal(M.duPlan(e, { sport: "running", note: "Bas du corps" }), null);
  assert.equal(M.duPlan(e, { sport: "muscu_gym", note: "" }), null);
});
