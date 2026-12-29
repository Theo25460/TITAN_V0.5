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
  assert.deepEqual(["muscu", "bassin", "route", "piste", "sommet", "voies", "yoga"].map((n) => genre(n)), ["series", "bassin", "distance", "piste", "sommet", "voies", "cadran"]);
  assert.equal(I.dessin({ sport: "athletics", unit: "m", val: 3000, details: {} }).genre, "piste");
  assert.equal(genre("route", { km: [{ v: 3 }, { v: 3.2 }, { v: 3.1 }] }), "colonnes", "des kilomètres connus passent avant la règle");
});

// F39 (retouche du 28/12) : la règle ne change pas, une distance sans tracé ne se prend pas pour un parcours. Le dessin, lui, se lit sans légende.
test("sans tracé, une distance est un ruban droit, jamais un parcours ni des tours de piste ; ses kilomètres sont écrits", () => {
  for (const km of [1.2, 2.4, 4.5, 5, 7, 9, 11.3, 21.3, 42.2, 50.3, 99, 164]) for (const L of [390, 720]) {
    const r = I.dessin({ sport: "running", unit: "km", val: km, details: {} }, { L, H: 200 }), traits = r.formes.filter((f) => f.trait && !f.plein);
    assert.equal(r.genre, "distance");
    assert.ok(traits.length && traits.every((f) => /^M[\d.]+ [\d.]+H[\d.]+$/.test(f.d)), "un trait droit seulement");
    assert.equal(r.compte, km);
    assert.ok(r.reperes.length >= 1 && r.reperes.length <= 3, `${km} km : ${r.reperes.length} nombres`);
    r.reperes.forEach((x, i) => { assert.ok(x.km < km && x.x > 0 && x.x < 1 && x.y < 1); if (i) assert.ok((x.x - r.reperes[i - 1].x) * L >= 50, "deux nombres ne se touchent pas"); });
  }
  const dits = (val) => I.dessin({ sport: "running", unit: "km", val, details: {} }).reperes.map((x) => x.km);
  assert.deepEqual(dits(21.3), [10, 20]);
  assert.deepEqual(dits(4), [1, 2, 3]);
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
  for (const log of [{ sport: "running", unit: "km", val: 1600 }, { sport: "swimming", unit: "m", val: 1e6 }, { sport: "trail", unit: "km", val: 5, details: { elevation: 9000 } }]) {
    const r = I.dessin(log); assert.ok(r.formes.length < 400, `${log.sport} : ${r.formes.length} formes`);
    for (const f of r.formes) assert.doesNotMatch(f.d, /NaN|Infinity/);
  }
});

test("les dessins tiennent dans leur boîte, au téléphone comme sur un ordinateur", () => {
  for (const [L, H] of [[390, 200], [390, 160], [720, 380], [720, 280]]) for (const [nom, log] of Object.entries(sorties)) {
    const r = I.dessin(log, { L, H }); if (nom === "sommet") continue; // Ses courbes sortent du cadre exprès.
    for (const f of r.formes) { const depart = /^M(-?[\d.]+) (-?[\d.]+)/.exec(f.d); assert.ok(+depart[1] >= -1 && +depart[1] <= L + 1 && +depart[2] >= -1 && +depart[2] <= H + 1, `${nom} ${L}x${H} : ${depart[0]}`); }
  }
});

test("le premier jour : un relief, un départ, aucun tracé ; avec des amis à inviter, trois chemins vers un seul point", () => {
  assert.equal(I.depart().formes.filter((f) => f.trait === "trace").length, 0);
  const amis = I.depart({ amis: true }).formes.filter((f) => f.trait === "trace" || f.trait === "encre");
  assert.equal(amis.length, 2, "le troisième chemin prend la couleur du relief");
});

test("l'Accueil montre un partage par ami, de la semaine, jamais le sien", () => {
  const now = new Date("2026-12-28T12:00:00Z"), m = (id, qui, jours, plus = {}) => ({ id, author: { id: qui, name: qui }, created_at: new Date(+now - jours * 864e5).toISOString(), ...plus });
  const l = A.amis([m(1, "a", 3), m(2, "a", 1), m(3, "b", 2), m(4, "c", 9), m(5, "moi", 0, { mine: true })], { now });
  assert.deepEqual(l.map((x) => x.id), [2, 3]);
  assert.deepEqual(A.amis(null, { now }), []);
});

test("un tracé simplifié garde sa forme, au milieu de l'image ; abîmé, le dessin des mesures reste", () => {
  const seance = { sport: "running", unit: "km", val: 12, details: {} }, trace = { v: 1, w: 1000, h: 500, lines: [[0, 0, 1000, 0], [1000, 0, 1000, 500]] };
  const r = I.dessin({ ...seance, trace }, { L: 390, H: 160 });
  assert.equal(r.genre, "trace");
  const p = [...r.formes[1].d.matchAll(/[ML]([\d.]+) ([\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  assert.ok(p.every(([x, y]) => x >= 30 && x <= 360 && y >= 20 && y <= 140), JSON.stringify(p));
  assert.ok(Math.abs((p[1][0] - p[0][0]) / (p[3][1] - p[2][1]) - 2) < .02, "deux fois plus large que haut, comme le parcours");
  for (const faux of ["x", {}, { ...trace, v: 2 }, { ...trace, w: 0 }, { ...trace, lines: [] }, { ...trace, lines: [[1, 1]] }, { ...trace, lines: [[1, 2, "a", 3]] }, { ...trace, lines: [Array(802).fill(1)] }]) assert.equal(I.dessin({ ...seance, trace: faux }, { L: 390, H: 160 }).genre, "distance");
});
