// F7 : le relief des réussites. De vraies montagnes, le nouveau sommet au-dessus des autres, et rien d'inventé sur les séances d'avant.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { test } from "node:test";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const read = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
globalThis.window = undefined;
for (const f of ["core/format", "training-store", "core/effort", "sport-insights", "core/sports-catalog", "core/sports", "core/progress"]) vm.runInThisContext(read(`js/${f}.js`));
const S = require("../js/core/sommets.js");
const jetons = JSON.parse(read("design/jetons.json"));

let n = 0;
const seance = (sport, jour, champs = {}, details = {}) => ({ id: `s${++n}`, client_event_id: `e${n}`, sport, date: new Date(`${jour}T18:30:00`).toISOString(), unit: "km", val: 0, syncStatus: "confirmed", details, ...champs });
const course = (jour, km, min, plus = {}) => seance("running", jour, { val: km, ...plus }, { duration: min });
const record = (log, logs, genre) => TitanProgress.newRecords(logs, new Date(log.date).getTime(), Infinity).find((r) => r.log === log && r.kind === genre);

test("Six montagnes différentes, au relief gravé, posées sur leur base : jamais un triangle", () => {
  assert.equal(S.GRAVURES.length, 6);
  assert.equal(new Set(S.GRAVURES.map((g) => g[0])).size, 6);
  for (const gravure of S.GRAVURES) {
    assert.equal(gravure.length, 4);
    const [silhouette] = gravure, points = [];
    let [x, y] = [0, 0];
    for (const [, lettre, suite] of silhouette.matchAll(/([Ml])([^Mlz]+)/g)) {
      const v = suite.match(/-?\d+/g).map(Number);
      for (let i = 0; i < v.length; i += 2) { [x, y] = lettre === "M" ? [v[i], v[i + 1]] : [x + v[i], y + v[i + 1]]; points.push([x, y]); }
    }
    assert.ok(points.length > 35, `${points.length} points`);
    assert.ok(points.every(([a, b]) => a >= 0 && a <= S.L && b >= 0 && b <= S.H + 3), "dans son cadre");
    assert.ok(Math.min(...points.map((p) => p[1])) < 60 && Math.max(...points.map((p) => p[1])) >= S.H - 3, "du sommet à la base");
    assert.ok(points.every(([a, b]) => (a > 5 && a < S.L - 5) || b > S.H * 0.9), "aucun bord coupé net");
    for (const ombre of gravure.slice(1)) assert.ok(ombre.split("M").length > 2, "plusieurs couloirs d'ombre");
    assert.ok(gravure[1].split("M").length > 12, "le flanc éclairé est gravé, pas une surface unie");
  }
});

test("Le nouveau sommet dépasse tous les autres ; l'ordre des séances d'avant est respecté", () => {
  for (const avant of [[5], [8, 5, 10.2], [3, 3, 3, 3, 3], [9, 1, 7, 4, 10], [1, 2, 3, 4, 5, 6, 7]]) {
    const c = S.chaine("record", avant, { largeur: 390, hauteur: 150 }), dernier = c.at(-1), autres = c.slice(0, -1);
    assert.ok(dernier.dernier && autres.every((s) => !s.dernier && s.h < dernier.h * 0.8), JSON.stringify(avant));
    assert.equal(autres.length, Math.min(5, avant.length));
    const gardes = avant.slice(-5), parPlace = [...autres].sort((a, b) => a.x + a.l / 2 - b.x - b.l / 2);
    gardes.forEach((v, i) => gardes.forEach((w, j) => { if (v > w) assert.ok(parPlace[i].h > parPlace[j].h, `${v} au-dessus de ${w}`); }));
    for (const s of c) assert.ok(s.y >= 0 && Math.abs(s.y + s.h - 150) < 0.2 && s.x + s.l <= 392, "posé sur la base, dans le cadre");
  }
  assert.equal(S.chaine("record", [], { largeur: 390, hauteur: 150 }).length, 1);
});

test("Une semaine a la hauteur de ses minutes ; une semaine vide laisse un creux", () => {
  const c = S.chaine("semaine", [120, 0, 60], { largeur: 390, hauteur: 120, dernier: 90 });
  assert.equal(c.length, 3);
  const [grande, petite, celle] = c;
  assert.ok(grande.h > celle.h && celle.h > petite.h);
  assert.ok(celle.dernier);
});

test("Les marques d'avant : celles de ce record seulement, la marque battue toujours là, un temps à l'endroit", () => {
  const a = course("2026-10-01", 14.2, 90), b = course("2026-11-02", 5, 30), c = course("2026-11-09", 8, 46), log = course("2026-12-20", 15.8, 95);
  const velo = seance("cycling", "2026-11-10", { val: 60 }, { duration: 150 }), refusee = course("2026-11-12", 40, 240, { syncStatus: "error" }), archivee = course("2026-11-13", 41, 250, { archived_at: "2026-11-14" });
  const logs = [a, b, c, velo, refusee, archivee, log];
  assert.deepEqual(S.marques(record(log, logs, "distance"), logs), [14.2, 5, 8]);
  const suite = ["2026-11-20", "2026-11-22", "2026-11-24", "2026-11-26", "2026-11-28"].map((j, i) => course(j, 4 + i, 30 + i));
  assert.deepEqual(S.marques(record(log, [...logs, ...suite], "distance"), [...logs, ...suite]), [14.2, 5, 6, 7, 8], "la marque battue reste, même ancienne");
  const lent = course("2026-11-01", 10, 60), moyen = course("2026-11-15", 10, 55), vite = course("2026-12-20", 10, 50), dix = [lent, moyen, vite];
  const [m1, m2] = S.marques(record(vite, dix, "time"), dix);
  assert.ok(m2 > m1, "55 minutes valent mieux que 60");
  assert.deepEqual(S.marques({ log, id: "distance:running", previous: null }, logs), [], "une première marque n'a pas de chaîne");
});

test("Les semaines : rien avant la première séance, celle-ci en dernier", () => {
  const logs = [course("2026-12-08", 5, 30), course("2026-12-21", 5, 40), course("2026-12-22", 5, 20)];
  assert.deepEqual(S.semaines(logs, new Date("2026-12-23T19:00:00")), [30, 0, 60]);
  assert.deepEqual(S.semaines([], new Date("2026-12-23T19:00:00")), []);
});

test("Les teintes du dernier sommet viennent des jetons", () => {
  const plat = JSON.stringify(jetons).toUpperCase();
  for (const c of [S.TEINTES.record.dernier[3], S.TEINTES.semaine.dernier[0], S.TEINTES.semaine.dernier[3], S.TEINTES.semaine.autres[0]]) assert.ok(plat.includes(c), c);
});
