// Lire un partage du Fil (F39) : des chiffres quand la phrase en dit, la phrase entière sinon.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createRequire } from "node:module";
const P = createRequire(import.meta.url)("../js/core/partage.js");
const lu = (m) => { const r = P.lire({ kind: "session", sport: "running", ...m }); return { titre: r.titre, mesures: r.mesures.map((x) => [x.cle, x.valeur, x.unite].join("|")), reste: r.reste, log: r.log }; };

test("la phrase du site devient trois mesures et de quoi dessiner", () => {
  const r = lu({ title: "Trail", sport: "trail", detail: "62 km en 2 h 41, 1\u202f180 m de dénivelé" });
  assert.deepEqual(r.mesures, ["distance|62|km", "duree|2 h 41|", "denivele|1 180|m"]);
  assert.deepEqual(r.log, { sport: "trail", unit: "km", val: 62, details: { duration: 161, elevation: 1180 } });
  assert.equal(r.reste, "");
});
test("les anciennes phrases, la natation, la musculation et une durée seule se lisent aussi", () => {
  assert.deepEqual(lu({ title: "Sortie longue", detail: "21,3 km · 2 h 04" }).mesures, ["distance|21,3|km", "duree|2 h 04|"]);
  assert.deepEqual(lu({ title: "Natation", sport: "swimming", detail: "1 400 m en 31 min" }).log, { sport: "swimming", unit: "m", val: 1400, details: { duration: 31 } });
  assert.deepEqual(lu({ title: "Musculation", detail: "5 exercices, 3 930 kg soulevés en 57 min" }).mesures, ["exercices|5|", "volume|3 930|kg", "duree|57|min"]);
  assert.equal(lu({ title: "Yoga", sport: "yoga", detail: "53 min" }).log.val, 53);
});
test("les mesures écrites dans le titre par l'application, en trois langues", () => {
  assert.deepEqual(lu({ title: "Course à pied, 10,8 km, 1 h 30, 8:20 /km" }), { titre: "Course à pied", mesures: ["distance|10,8|km", "duree|1 h 30|", "allure|8:20|/km"], reste: "", log: { sport: "running", unit: "km", val: 10.8, details: { duration: 90 } } });
  assert.equal(lu({ title: "Swimming, 1,400 m, 31 min", sport: "swimming" }).log.val, 1400);
  assert.equal(lu({ title: "Laufen, 10,5 km, 52 min" }).log.val, 10.5);
});
test("ce que la personne a écrit elle-même reste entier", () => {
  for (const detail of ["Avec Léa, sous la pluie", "21,3 km avec Léa", "avant : 50 min 02 s", "Départ à 6 h, retour à midi"]) {
    const r = lu({ title: "Sortie longue en forêt, sous la pluie", detail });
    assert.equal(r.titre, "Sortie longue en forêt, sous la pluie");
    assert.equal(r.reste, detail); assert.deepEqual(r.mesures, []); assert.equal(r.log, null);
  }
});
test("un record ou un objectif garde ses chiffres, sans dessin de séance", () => {
  assert.deepEqual(lu({ kind: "record", title: "Record sur 10 km", detail: "49 min 12 s · 4:55 /km" }), { titre: "Record sur 10 km", mesures: ["duree|49 min 12 s|", "allure|4:55|/km"], reste: "", log: null });
  assert.equal(lu({ kind: "goal", title: "Objectif atteint : 100 km en octobre", detail: "104,6 km" }).titre, "Objectif atteint : 100 km en octobre");
  assert.deepEqual(P.lire(null), { titre: "", mesures: [], reste: "", log: null });
});
test("une distance dans le nom de la séance se voit en chiffres, et le nom reste entier", () => {
  assert.deepEqual(lu({ title: "12 km de trail", sport: "trail", detail: "1 h 24" }), { titre: "12 km de trail", mesures: ["distance|12|km", "duree|1 h 24|"], reste: "", log: { sport: "trail", unit: "km", val: 12, details: { duration: 84 } } });
  assert.deepEqual(lu({ title: "Trail de 21,3 km", detail: "2 h 04" }).mesures, ["distance|21,3|km", "duree|2 h 04|"]);
  assert.deepEqual(lu({ title: "10 km de Lyon", detail: "9,8 km · 50 min" }).mesures, ["distance|9,8|km", "duree|50|min"], "la mesure passe avant le nom");
  assert.equal(lu({ kind: "record", title: "Record sur 10 km", detail: "49 min" }).log, null);
});

test("un partage avec tracé (F41) : le tracé devient le dessin, et les chiffres écrits se lisent comme dans tout partage", () => {
  const trace = { v: 1, w: 1000, h: 200, lines: [[0, 0, 500, 200, 1000, 0]] };
  const r = lu({ title: "Trail", detail: "12 km en 1 h 04, 5:20 /km", trace });
  assert.deepEqual(r.log.trace, trace);
  assert.deepEqual([r.titre, r.mesures, r.reste], ["Trail", ["distance|12|km", "duree|1 h 04|", "allure|5:20|/km"], ""], "ce que la phrase dit déjà, rien de calculé");
  assert.deepEqual(lu({ title: "Trail", detail: "12 km en 1 h 04" }).mesures.length, 2, "aucune allure n'est ajoutée");
  const mots = lu({ title: "Sortie avec Lina", detail: "Un beau tour du lac", trace });
  assert.deepEqual([mots.titre, mots.mesures, mots.reste, mots.log.trace], ["Sortie avec Lina", [], "Un beau tour du lac", trace], "sans chiffre, les mots et le tracé");
  assert.equal("trace" in lu({ title: "Trail", detail: "12 km" }).log, false);
  assert.equal(P.lire({ kind: "record", title: "Record", trace }).log, null);
});
