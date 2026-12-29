// F39 : l'image d'une séance est faite de ses mesures, et de rien d'autre.
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { test } from "node:test";
const require = createRequire(import.meta.url);
globalThis.TitanSports = require("../js/core/sports.js");
const I = require("../js/core/image-seance.js"), A = require("../js/core/accueil.js");
const sorties = {
  muscu: { sport: "musculation", unit: "kg", details: { exercises: [{ name: "Développé couché", setRows: [{ weight: 60, reps: 10 }, { weight: 80, reps: 5 }] }, { name: "Tractions", setRows: [{ reps: 8 }] }] } },
  bassin: { sport: "swimming", unit: "m", val: 1400, details: { extras: { pool: "25" } } },
  route: { sport: "running", unit: "km", val: 11.3, details: {} },
  piste: { sport: "running", unit: "km", val: 11.3, details: { extras: { surface: "Piste" } } },
  sommet: { sport: "trail", unit: "km", val: 10.8, details: { elevation: 964 } },
  voies: { sport: "climbing", unit: "min", val: 90, details: { extras: { successful_routes: 11, attempts: 20 } } },
  yoga: { sport: "yoga", unit: "min", val: 53, details: {} },
};

test("chaque séance a le dessin de ce qu'elle a mesuré", () => {
  const genre = (nom, o) => I.dessin(sorties[nom], o)?.genre;
  assert.deepEqual(["muscu", "bassin", "voies", "yoga"].map((n) => genre(n)), ["series", "bassin", "voies", "cadran"]);
  assert.equal(genre("route", { km: [{ v: 3 }, { v: 3.2 }, { v: 3.1 }] }), "colonnes", "des kilomètres connus ont leurs colonnes");
});

// F39 (changé exprès le 29/12) : le ruban droit et les tours de piste se prenaient encore pour un parcours, les courbes pour un lieu. Plus de dessin.
test("sans tracé, une distance n'a aucun dessin : ni ruban, ni tours de piste, ni courbes de niveau", () => {
  for (const nom of ["route", "piste", "sommet"]) for (const L of [390, 720]) assert.equal(I.dessin(sorties[nom], { L, H: 200 }), null, nom);
  for (const log of [{ sport: "athletics", unit: "m", val: 3000 }, { sport: "cycling", unit: "km", val: 62 }, { sport: "hiking", unit: "km", val: 9, details: { elevation: 700, duration: 200 } }]) assert.equal(I.dessin(log, { minutes: 200 }), null, log.sport);
});

test("les comptes dits sont ceux de la séance", () => {
  assert.deepEqual((({ compte, unite }) => [compte, unite])(I.dessin(sorties.bassin)), [56, 25], "1 400 m en 25 m : 56 longueurs");
  assert.equal(I.dessin(sorties.voies).compte, 11);
  assert.equal(I.dessin(sorties.voies).formes.filter((f) => f.plein).length, 11, "onze prises pleines, neuf anneaux");
  assert.equal(I.dessin(sorties.voies).formes.length, 20);
  assert.equal(I.dessin(sorties.yoga).compte, 53);
  const s = I.dessin(sorties.muscu);
  assert.deepEqual(s.lignes.map((l) => [l.nom, l.kg, l.reps]), [["Développé couché", 80, 10], ["Tractions", 0, 8]]);
});

test("sans mesure utile, aucun dessin ; une valeur aberrante ne casse rien", () => {
  for (const log of [null, {}, { sport: "yoga" }, { sport: "running", unit: "km", val: 0 }, { sport: "running", unit: "km", val: "abc" }]) assert.equal(I.dessin(log), null);
  assert.equal(I.dessin({ sport: "running", unit: "km", val: 99999 }), null, "une distance impossible ne se dessine pas");
  for (const log of [{ sport: "swimming", unit: "m", val: 1e6 }, { sport: "yoga", unit: "min", val: 9e5 }]) {
    const r = I.dessin(log); assert.ok(r.formes.length < 400, `${log.sport} : ${r.formes.length} formes`);
    for (const f of r.formes) assert.doesNotMatch(f.d, /NaN|Infinity/);
  }
});

test("les dessins tiennent dans leur boîte, au téléphone comme sur un ordinateur", () => {
  for (const [L, H] of [[390, 200], [390, 160], [720, 380], [720, 280]]) for (const [nom, log] of Object.entries(sorties)) {
    const r = I.dessin(log, { L, H }); if (!r) continue;
    for (const f of r.formes) { const depart = /^M(-?[\d.]+) (-?[\d.]+)/.exec(f.d); assert.ok(+depart[1] >= -1 && +depart[1] <= L + 1 && +depart[2] >= -1 && +depart[2] <= H + 1, `${nom} ${L}x${H} : ${depart[0]}`); }
  }
});

test("le premier jour : un relief, un départ, aucun tracé", () => {
  assert.equal(I.depart().formes.filter((f) => f.trait === "trace").length, 0);
});

test("l'Accueil montre un partage par ami, de la semaine, jamais le sien", () => {
  const now = new Date("2026-12-28T12:00:00Z"), m = (id, qui, jours, plus = {}) => ({ id, author: { id: qui, name: qui }, created_at: new Date(+now - jours * 864e5).toISOString(), ...plus });
  const l = A.amis([m(1, "a", 3), m(2, "a", 1), m(3, "b", 2), m(4, "c", 9), m(5, "moi", 0, { mine: true })], { now });
  assert.deepEqual(l.map((x) => x.id), [2, 3]);
  assert.deepEqual(A.amis(null, { now }), []);
});

test("un tracé simplifié garde sa forme, au milieu de l'image ; abîmé, il ne se dessine pas", () => {
  const seance = { sport: "running", unit: "km", val: 12, details: {} }, trace = { v: 1, w: 1000, h: 500, lines: [[0, 0, 1000, 0], [1000, 0, 1000, 500]] };
  const r = I.dessin({ ...seance, trace }, { L: 390, H: 160 });
  assert.equal(r.genre, "trace");
  assert.ok(r.formes.every((f) => !/[aA]/.test(f.d)), "aucun rond au bout : le dessin ne dit pas où la sortie commence");
  const p = [...r.formes[1].d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(p.every(([x, y]) => x >= 30 && x <= 360 && y >= 20 && y <= 140), JSON.stringify(p));
  assert.ok(Math.abs((p[1][0] - p[0][0]) / (p[3][1] - p[2][1]) - 2) < .02, "deux fois plus large que haut, comme le parcours");
  for (const faux of ["x", {}, { ...trace, v: 2 }, { ...trace, w: 0 }, { ...trace, lines: [] }, { ...trace, lines: [[1, 1]] }, { ...trace, lines: [[1, 2, "a", 3]] }, { ...trace, lines: [Array(802).fill(1)] }]) assert.equal(I.dessin({ ...seance, trace: faux }, { L: 390, H: 160 }), null);
});
