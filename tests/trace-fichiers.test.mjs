// N3 : ce qu'un fichier de montre donne à la trace version 2 (js/core/activity-file.js, option « trace »). Fichiers fabriqués : aucun vrai parcours.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../js/core/activity-file.js"), T = require("../js/core/trace.js"), M = require("./fixtures/fichiers-montre.cjs");
const { T0 } = M, s = (n) => T0 + n * 1000;
const lire = (x) => { const r = A.lire(x, { trace: true }); assert.equal(r.ok, true, r.error); return r; };
/** Des relevés dont chaque mesure dit sa seconde. */
const releves = (de, a) => M.releves(a - de + 1, { debut: s(de) }).map(([nom, r], i) => [nom, { ...r, lat: 45 + (de + i) * 3 / 111195, hr: 100 + ((de + i) % 90), cadence: (de + i) % 100, power: 150 + ((de + i) % 200) }]);
const tour = (de, a, trigger) => ["lap", { start: s(de), time: s(a), elapsed: a - de, timer: a - de, distance: (a - de) * 3, trigger }];
const arret = (quand) => ["event", { time: s(quand), event: 0, kind: 4 }], depart = (quand) => ["event", { time: s(quand), event: 0, kind: 0 }];

test("sans l'option, rien ne change : le tracé d'un fichier n'est pas rendu", () => {
  const r = A.lire(M.course(301));
  assert.equal("trace" in r.parties[0], false);
  assert.equal("releves" in r.parties[0], false);
  const { trace, ...reste } = lire(M.course(301)).parties[0];
  assert.deepEqual(reste, r.parties[0]);
  assert.equal(trace.v, 2);
});

test("un FIT : chaque relevé, les tours de la montre et ses pauses", () => {
  const f = M.fit([M.entete, depart(0), ...releves(0, 300), arret(300), tour(0, 300, 0), depart(420), ...releves(420, 720), arret(720), tour(300, 720, 2), depart(725), ...releves(725, 900), tour(720, 900, 7), arret(900),
    M.bilan({ sport: 1, sub: 0, timer: 775, elapsed: 900, distance: 2325, hr: 140 })]);
  const p = lire(f).parties[0], t = p.trace;
  assert.equal(T.defaut(t), "");
  assert.equal(t.t0, T0);
  assert.equal(t.segs.length, 2, "une pause de deux minutes coupe la trace, une pause de cinq secondes non");
  const plats = t.segs.flat();
  assert.equal(plats.length, 301 + 301 + 176);
  assert.equal(plats.length, p.cleanPoints);
  plats.forEach((q, i) => { assert.deepEqual([t.hr[i], t.cad[i], t.pw[i]], [100 + (q[2] % 90), q[2] % 100, 150 + (q[2] % 200)]); });
  assert.deepEqual(t.pauses, [[300, 420], [720, 725]], "l'arrêt de la fin n'est pas une pause");
  // Le dernier tour se ferme avec la séance : il est de la même sorte que celui d'avant.
  assert.deepEqual(t.laps.map((l) => [plats[l.i][2], plats[l.j][2], l.src]), [[0, 300, "manuel"], [300, 720, "auto"], [720, 900, "auto"]]);
});

test("un seul tour ferme la séance : ce n'est pas un tour", () => {
  const p = lire(M.fit([M.entete, ...releves(0, 200), tour(0, 200, 7), M.bilan({ sport: 1, sub: 0, timer: 200, distance: 600 })])).parties[0];
  assert.equal(p.trace.laps, undefined);
});

test("un TCX : les tours, leur sorte et la pause entre deux", () => {
  const texte = M.tcx({ tours: [300, 200, 100], pause: 60 });
  let n = 0;
  const sortes = ["Manual", "Distance", "Manual"], avec = texte.replace(/<TriggerMethod>[^<]*<\/TriggerMethod>/g, "").replace(/<Track>/g, () => `<TriggerMethod>${sortes[n++]}</TriggerMethod><Track>`);
  const t = lire(avec).parties[0].trace, plats = t.segs.flat();
  assert.equal(plats.length, 600);
  assert.deepEqual(t.pauses, [[299, 360], [559, 620]]);
  assert.deepEqual(t.laps.map((l) => [plats[l.i][2], plats[l.j][2], l.src]), [[0, 299, "manuel"], [360, 559, "auto"], [620, 719, "manuel"]], "la pause n'est dans aucun tour");
  const suivis = lire(M.tcx({ tours: [300, 300] })).parties[0].trace;
  assert.deepEqual(suivis.laps, [{ i: 0, j: 300, src: "auto" }, { i: 300, j: 599, src: "auto" }], "sans pause, un tour commence où finit le précédent");
  assert.equal(t.hr.every((v) => v === 148), true);
});

test("un GPX : les capteurs de ses extensions, et la pause entre deux tronçons", () => {
  const point = (i) => `<trkpt lat="${45 + i * 3 / 111195}" lon="6"><ele>100</ele><time>${new Date(s(i)).toISOString()}</time><extensions><power>${200 + i}</power><g:TrackPointExtension><g:hr>${100 + i}</g:hr><g:cad>80</g:cad></g:TrackPointExtension></extensions></trkpt>`;
  const suite = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => point(a + k)).join("");
  const p = lire(`<?xml version="1.0"?><gpx version="1.1"><trk><type>cycling</type><trkseg>${suite(0, 40)}</trkseg><trkseg>${suite(100, 140)}</trkseg></trk></gpx>`).parties[0];
  assert.deepEqual([p.trace.hr[5], p.trace.pw[5], p.trace.cad[5]], [105, 205, 80]);
  assert.deepEqual(p.trace.pauses, [[40, 100]]);
  assert.equal(p.trace.laps, undefined);
  assert.equal(p.trace.segs.length, 2);
});

test("un arrêt long sur place est une pause ; un trajet sans signal n'en est pas une", () => {
  const point = (i, lat) => `<trkpt lat="${lat}" lon="6"><ele>100</ele><time>${new Date(s(i)).toISOString()}</time></trkpt>`;
  const suite = (a, n, base) => Array.from({ length: n }, (_, k) => point(a + k, base + k * 3 / 111195)).join("");
  const gpx = (points) => lire(`<?xml version="1.0"?><gpx version="1.1"><trk><trkseg>${points}</trkseg></trk></gpx>`).parties[0].trace;
  assert.deepEqual(gpx(suite(0, 300, 45) + suite(900, 300, 45 + 300 * 3 / 111195)).pauses, [[299, 900]]);
  const sansSignal = gpx(suite(0, 600, 45) + suite(1200, 600, 45.02));
  assert.equal(sansSignal.pauses, undefined);
  assert.equal(sansSignal.segs.length, 2, "aucune ligne droite n'est inventée entre les deux");
});

test("une position fausse n'entre pas dans la trace, un relevé sans position non plus", () => {
  const r = releves(0, 300);
  r[0][1].lat = undefined; r[0][1].lon = undefined;
  r[150][1].lat = 48;
  const p = lire(M.fit([M.entete, ...r, M.bilan({ sport: 1, sub: 0, timer: 300, distance: 900 })])).parties[0];
  assert.equal(p.ignoredPoints, 1);
  assert.equal(p.trace.segs.flat().length, 299);
  assert.equal(p.trace.segs.flat().some((q) => q[2] === 149), false);
  p.trace.segs.flat().forEach((q, i) => assert.equal(p.trace.hr[i], 100 + ((q[2] + 1) % 90)));
});

test("une séance sans GPS n'a pas de trace", () => {
  for (const f of [M.tapis(), M.piscine(), M.muscu(), M.tcx({ gps: false })]) assert.equal(lire(f).parties[0].trace, null);
});

test("un triathlon : une trace par sport, et une pour l'épreuve entière", () => {
  const r = lire(M.triathlon()), [nage, velo, course] = r.parties;
  assert.equal(r.parties.length, 3);
  for (const p of r.parties) { assert.equal(T.defaut(p.trace), ""); assert.equal(p.trace.t0, Date.parse(p.start)); }
  assert.equal(velo.trace.pw.every((v) => v === 210), true);
  assert.equal(course.trace.pw, undefined);
  const tout = r.ensemble.trace;
  assert.equal(T.defaut(tout), "");
  assert.equal(tout.t0, nage.trace.t0);
  assert.equal(tout.segs.length, 3);
  assert.ok(tout.segs.flat().length <= 3000);
  assert.equal(tout.hr.length, tout.segs.flat().length);
});
