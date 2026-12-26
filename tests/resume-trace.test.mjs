// N7 : ce qu'une trace dit de l'effort, en quelques nombres. Chaque trace d'essai a un résultat connu d'avance, et les meilleurs efforts
// sont recalculés ici par une autre méthode, seconde par seconde.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const T = require("../js/core/trace.js");
const R = require("../js/core/resume-trace.js");

const DEPART = Date.UTC(2026, 9, 4, 8), M = 6371008.8 * Math.PI / 180; // mètres par degré de latitude
/** Une trace droite vers le nord. morceaux : [{ s, v, pente, fc, w }], une position toutes les `pas` secondes. */
function trace(morceaux, { pas = 5 } = {}) {
  const segs = [[]];
  let t = 0, d = 0, e = 100;
  const point = (m) => segs.at(-1).push({ lat: 40 + d / M, lon: 3, ele: m.sansAltitude ? null : e, t: DEPART + t * 1000, hr: m.fc ?? null, power: m.w ?? null, cad: null });
  point(morceaux[0]);
  for (const m of morceaux) {
    if (m.trou) { t += m.trou; segs.push([]); point({ ...m }); continue; }
    for (let s = 0; s < m.s; s += pas) { t += pas; d += m.v * pas; e += (m.v * pas * (m.pente || 0)) / 100; point(m); }
  }
  return { v: 2, t0: DEPART, timed: true, segs, laps: [], pauses: [] };
}
const proche = (a, b, ecart, quoi) => assert.ok(Math.abs(a - b) <= ecart, `${quoi || ""} ${a} au lieu de ${b}`);

test("à vitesse constante, le meilleur effort est la vitesse fois la durée", () => {
  const r = R.resumer(trace([{ s: 2400, v: 3 }]));
  assert.equal(r.v, 1);
  assert.deepEqual(Object.keys(r.efforts), ["1", "5", "10", "20", "30"], "une durée plus longue que la sortie n'existe pas");
  for (const n of [1, 5, 10, 20, 30]) proche(r.efforts[n], n * 60 * 3, 1, `${n} min`);
  assert.equal(r.secondes, 2400);
  proche(r.metres, 7200, 1);
});

test("cinq minutes rapides au milieu sont retrouvées, exactement", () => {
  const r = R.resumer(trace([{ s: 900, v: 3 }, { s: 300, v: 5 }, { s: 900, v: 3 }]));
  proche(r.efforts[5], 1500, 1);
  proche(r.efforts[1], 300, 1);
  proche(r.efforts[10], 1500 + 300 * 3, 1);
});

test("les meilleurs efforts sont ceux d'un calcul indépendant, sur cent traces au hasard", () => {
  let graine = 7;
  const hasard = () => (graine = (graine * 16807) % 2147483647) / 2147483647;
  for (let k = 0; k < 100; k++) {
    const morceaux = Array.from({ length: 3 + Math.floor(hasard() * 8) }, () => (hasard() < 0.15 ? { trou: 20 + Math.floor(hasard() * 200), v: 0 } : { s: 5 * (4 + Math.floor(hasard() * 80)), v: 0.5 + hasard() * 5 }));
    while (morceaux[0]?.trou) morceaux.shift();
    if (!morceaux.length) continue;
    const doc = trace(morceaux), r = R.resumer(doc);
    // L'autre méthode : la distance à chaque seconde, puis toutes les fenêtres.
    const D = [0]; let t = 0, d = 0;
    for (const m of morceaux) for (let s = 0; s < (m.trou || m.s); s++) { t++; d += m.trou ? 0 : m.v; D[t] = d; }
    for (const n of [1, 5, 10, 20]) {
      const w = n * 60;
      if (t < w) { assert.equal(r.efforts[n], undefined); continue; }
      let max = 0;
      for (let s = 0; s + w <= t; s++) max = Math.max(max, D[s + w] - D[s]);
      proche(r.efforts[n], max, 2, `trace ${k}, ${n} min :`);
    }
  }
});

test("un arrêt compte dans le temps, jamais dans la distance", () => {
  const r = R.resumer(trace([{ s: 600, v: 4 }, { trou: 300, v: 0 }, { s: 600, v: 4 }]));
  proche(r.efforts[20], 4 * 900, 2, "20 minutes d'horloge, dont 5 sans bouger");
});

test("un saut du GPS ne fabrique pas un meilleur effort", () => {
  const doc = trace([{ s: 1200, v: 3 }]);
  doc.segs[0][100].lat += 0.02; // deux kilomètres à côté, un seul point
  const r = R.resumer(doc, { vmax: 12 });
  assert.ok(r.efforts[1] <= 181, String(r.efforts[1]));
});

test("la distance de la séance fait foi quand la trace, arrondie, s'en écarte un peu", () => {
  const doc = trace([{ s: 1800, v: 3 }]);
  proche(R.resumer(doc, { metres: 5300 }).efforts[10], 1800 * 5300 / 5400, 1);
  proche(R.resumer(doc, { metres: 3000 }).efforts[10], 1800, 1, "un trop grand écart n'est pas une correction :");
});

test("la puissance : la meilleure moyenne par durée, si le capteur a été entendu", () => {
  const r = R.resumer(trace([{ s: 900, v: 8, w: 150 }, { s: 300, v: 9, w: 300 }, { s: 900, v: 8, w: 150 }]));
  proche(r.puissance[5], 300, 2);
  proche(r.puissance[10], 225, 2);
  assert.equal(R.resumer(trace([{ s: 1200, v: 8 }])).puissance, null);
  const troue = R.resumer(trace([{ s: 600, v: 8, w: 200 }, { s: 1200, v: 8 }]));
  assert.equal(troue.puissance[20], undefined, "vingt minutes dont dix sans capteur ne donnent rien");
  proche(troue.puissance[5], 200, 1);
});

test("la pente : temps et mètres par tranche de 2 %", () => {
  const r = R.resumer(trace([{ s: 1000, v: 3 }, { s: 1000, v: 2, pente: 6 }, { s: 500, v: 4, pente: -4 }]));
  const de = Object.fromEntries(r.pente.map(([k, m, s]) => [k, m / s]));
  proche(de[0], 3, 0.02); proche(de[6], 2, 0.02); proche(de[-4], 4, 0.02);
  assert.equal(R.resumer(trace([{ s: 1200, v: 3, sansAltitude: true }])).pente, null, "sans altitude, aucune pente n'est inventée");
});

test("cœur et vitesse : la relation d'une sortie, sans les dix premières minutes", () => {
  // v = 3 + 0,02 × (battements − 140), et un départ à froid qui la fausserait.
  const morceaux = [{ s: 600, v: 4, fc: 100 }];
  for (let i = 0; i < 30; i++) { const fc = 130 + (i % 5) * 5; morceaux.push({ s: 60, v: 3 + 0.02 * (fc - 140), fc }); }
  const { coeur } = R.resumer(trace(morceaux));
  proche(coeur.sxy / coeur.sxx, 0.02, 0.001);
  proche(coeur.fc, 140, 0.6);
  proche(coeur.vit, 3, 0.02);
  assert.equal(coeur.part, 1);
  assert.equal(coeur.n, 30);
});

test("un cardio à trous dit sa part ; sans cardio, rien", () => {
  const r = R.resumer(trace([{ s: 1200, v: 3, fc: 140 }, { s: 1200, v: 3 }]));
  proche(r.coeur.part, 0.5, 0.01);
  assert.equal(R.resumer(trace([{ s: 2400, v: 3 }])).coeur, null);
});

test("sans heures, à l'envers ou vide : aucun résumé", () => {
  const doc = trace([{ s: 1200, v: 3 }]);
  assert.equal(R.resumer({ ...doc, timed: false }), null);
  assert.equal(R.resumer(null), null);
  assert.equal(R.resumer({ ...doc, segs: [[...doc.segs[0]].reverse()] }), null);
  assert.equal(R.resumer({ ...doc, segs: [doc.segs[0].slice(0, 1)] }), null);
});

test("le résumé se fait depuis le document enregistré, tient en un kilo-octet, et se vérifie", () => {
  const { segs } = trace([{ s: 5400, v: 3, fc: 140, w: 200, pente: 1 }]);
  const enregistre = T.encoder({ segs }, { t0: DEPART });
  const r = R.resumer(T.lire(enregistre.doc || enregistre));
  assert.ok(JSON.stringify(r).length < 1024);
  assert.equal(R.juste(r), true);
  assert.equal(R.juste({ ...r, efforts: { 1: -4 } }), false);
  assert.equal(R.juste({ ...r, v: 9 }), false);
  assert.equal(R.juste({ ...r, lat: 48 }), false, "aucune position dans un résumé");
});

test("sans l'accord sur la santé, le cœur est retiré et le reste demeure", () => {
  const r = R.resumer(trace([{ s: 2400, v: 3, fc: 140 }]));
  assert.equal(R.porteSante(r), true);
  const nu = R.sansSante(r);
  assert.equal("coeur" in nu, false, "pas gardé : ce n'est pas une trace sans fréquence cardiaque, qui dit null");
  assert.equal(R.juste(nu), true);
  assert.equal(R.juste({ ...nu, coeur: null }), true);
  assert.equal(R.sansSante(null), null);
  assert.equal(R.porteSante(nu), false);
  assert.deepEqual(nu.efforts, r.efforts);
});
