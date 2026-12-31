// L'arbre à souvenirs du village : ce qui est caché suit le compte sans jamais se perdre, et l'arbre ne reçoit que des phrases.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
globalThis.TitanAtlas = require("../js/core/atlas-moteur.js");
const V = require("../js/core/village-moteur.js"); globalThis.TitanVillageVie = require("../js/core/village-vie.js");
const S = require("../js/core/village-souvenirs.js"); require("../js/core/village-souvenirs-langues.js");
const A = require("../js/core/village-arbre.js"), M = require("../js/core/village-messages.js");

test("cacher, remettre, et ce qui part au compte", () => {
  let a = A.changer(undefined, ["seance a", "village ouverture"], true, { compte: true });
  assert.deepEqual(a.masques, ["seance a", "village ouverture"]);
  a = A.changer(a, ["seance a"], false, { compte: true });
  assert.deepEqual(A.envoi(a), { masquer: ["village ouverture"], remettre: ["seance a"] });
  a = A.recu(a, { masques: ["village ouverture", "seance ailleurs"] }, A.envoi(a));
  assert.deepEqual(a, { masques: ["village ouverture", "seance ailleurs"], attend: [], lu: true });
  assert.equal(A.envoi(a), null);
  assert.equal(A.envoi(undefined), null);
});

test("changé pendant l'envoi : le dernier choix gagne, et il part ensuite", () => {
  let a = A.changer(undefined, ["seance a"], true, { compte: true });
  const parti = A.envoi(a);
  a = A.changer(a, ["seance a"], false, { compte: true });
  a = A.recu(a, { masques: ["seance a"] }, parti);
  assert.deepEqual(a.masques, []);
  assert.deepEqual(A.envoi(a), { masquer: [], remettre: ["seance a"] });
});

test("un envoi refusé pour de bon ne bloque rien et le choix reste ici ; une réponse illisible n'efface rien", () => {
  const a = A.changer(undefined, ["seance a"], true, { compte: true });
  assert.deepEqual(A.recu(a, null, A.envoi(a)), { masques: ["seance a"], attend: [], lu: false });
  assert.deepEqual(A.recu(a, { masques: "tout" }).masques, ["seance a"]);
});

test("beaucoup d'un coup : par lots que le compte accepte", () => {
  let a = A.changer(undefined, Array.from({ length: 400 }, (_, i) => `seance ${i}`), true, { compte: true }), tours = 0;
  for (let e; (e = A.envoi(a)); tours++) { assert.ok(e.masquer.length <= 200); a = A.recu(a, null, e); }
  assert.equal(tours, 3);
  assert.equal(a.masques.length, 400);
});

test("sans compte rien n'attend ; le compte créé ensuite reçoit tout", () => {
  const a = A.changer(undefined, ["seance a"], true, { compte: false });
  assert.equal(A.envoi(a), null);
  assert.deepEqual(A.envoi(A.suivre(a)), { masquer: ["seance a"], remettre: [] });
  assert.equal(A.suivre(undefined), undefined);
});

test("le journal du village se lit page par page, et une page qui ne suit pas est refusée", () => {
  const ligne = (n) => ({ day: `2026-12-0${n}`, kind: "visit", action: null, told: [], rules: 1, image: { secret: true } });
  let r = A.page([], { after: 0, total: 3, lines: [ligne(1), ligne(2)] });
  assert.equal(r.fini, false);
  r = A.page(r.lignes, { after: 2, total: 3, lines: [ligne(3)] });
  assert.equal(r.fini, true);
  assert.deepEqual(r.lignes[2], { day: "2026-12-03", told: [] }, "seulement ce que l'arbre raconte");
  assert.equal(A.page(r.lignes, { after: 3, total: 3, lines: [] }).fini, true);
  for (const mauvais of [null, {}, { after: 0, total: 1, lines: [] }]) assert.throws(() => A.page(r.lignes, mauvais), /ANSWER_UNREADABLE/);
});

const etat = V.nouvelle({ ouvert: "2026-12-01", graine: 7, pieces: 0 });
const seance = { id: "a1", client_event_id: "a1", sport: "running", date: "2026-12-05T08:00:00Z", unit: "km", val: 5.2, details: { duration: 29, distance_km: 5.2, notes: "NOTE", rpe: 9, feeling: "FATIGUE", avg_hr: 171, place: "LIEU", timezone: "Europe/Paris" } };
const entree = (o) => A.entree({ lignes: [], etat, changes: {}, seances: [seance], complet: true, jour: "2026-12-29", masques: [], nomDuSport: (s) => s, ...o });

test("l'arbre reçoit des phrases : ni note, ni ressenti, ni cœur, ni lieu", () => {
  const e = entree({});
  assert.ok(e.souvenirs.some((x) => x.seance === "a1") && e.souvenirs.some((x) => x.id === "village ouverture"));
  assert.doesNotMatch(JSON.stringify(e), /NOTE|FATIGUE|171|LIEU|Paris/);
  assert.ok(entree({ lignes: null }).souvenirs.every((x) => x.seance), "sans journal du village : seulement le sport");
  assert.deepEqual(entree({ masques: ["village ouverture", "seance partie"] }).masques, ["village ouverture"], "un souvenir disparu n'a pas de ligne « Remettre »");
});

test("un lien vers l'album seulement pour une page qui s'ouvre (tests/village-courrier.test.mjs) ; les bulles sont à tout le monde", () => {
  const pages = ["2026-12-05"], lien = (o) => entree(o).souvenirs.some((x) => x.page);
  assert.equal(lien({ pages }), true);
  assert.equal(lien({}), false);
  assert.deepEqual(entree({}).souvenirs.map((x) => x.id), entree({ pages }).souvenirs.map((x) => x.id));
});

test("trois langues, les mêmes souvenirs ; chaque identifiant passe le filtre des messages", () => {
  const [fr, en, de] = ["fr", "en", "de"].map((langue) => entree({ langue }));
  assert.deepEqual([fr.langue, en.langue, de.langue], ["fr", "en", "de"]);
  assert.deepEqual(en.souvenirs.map((x) => x.id), fr.souvenirs.map((x) => x.id));
  assert.notEqual(en.souvenirs[0].phrase, de.souvenirs[0].phrase);
  for (const { id } of fr.souvenirs) assert.deepEqual(M.lire(M.ecrire("masquer", { id })), { type: "masquer", id });
});

test("un souvenir retrouve sa séance, même quand le compte lui a donné un autre identifiant ; une inconnue, jamais", () => {
  const recue = { ...seance, id: "42" };
  assert.equal(A.seance([recue], "a1").id, "42");
  assert.equal(A.seance([{ ...seance, client_event_id: undefined, details: { duration: 29 } }], "a1").id, "a1");
  for (const id of ["42", "inconnue", ""]) assert.equal(A.seance([recue], id), undefined);
});
