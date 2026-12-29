/* Mission R9 : lire un FIT ou un TCX sur l'appareil. Course, tapis, bassin, musculation, triathlon. Tous les fichiers sont fabriqués
   dans tests/fixtures/fichiers-montre.cjs : de vrais fichiers montreraient le parcours de quelqu'un. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
for (const f of ['format', '../training-store', 'effort', 'sports-catalog', 'sports', 'sport-contracts'])
  vm.runInThisContext(readFileSync(new URL(`../js/core/${f}.js`, import.meta.url), 'utf8'), { filename: f });
const F = require('../js/core/fit.js');
const A = require('../js/core/activity-file.js');
const M = require('./fixtures/fichiers-montre.cjs');
const lire = (x, o) => A.lire(x, o);
const une = (x) => { const r = lire(x); assert.equal(r.ok, true, r.error); assert.equal(r.parties.length, 1); return r.parties[0]; };
const proche = (a, b, ecart, quoi) => assert.ok(Math.abs(a - b) <= ecart, `${quoi} : ${a} au lieu de ${b}`);

test('le contrôle CRC est celui du format FIT', () => {
  assert.equal(F.crc(new TextEncoder().encode('123456789'), 0, 9), 0xbb3d);
});

test('une course FIT : la distance, le chrono et les moyennes de la montre, sans perte', () => {
  const p = une(M.course());
  assert.equal(p.sport, 'running');
  assert.equal(p.format, 'fit');
  assert.equal(p.distanceKm, 3.6);
  assert.equal(p.movingMinutes, 20);
  assert.equal(p.start, '2026-10-29T07:00:00.000Z');
  assert.equal(p.ascent, 24);
  assert.equal(p.points, 1201);
  assert.equal(p.ignoredPoints, 0);
  assert.equal(p.kind, 'recorded');
  assert.deepEqual(p.splits.map((s) => s.distanceKm), [1, 1, 1, 0.6]);
  assert.ok(p.previewSegments[0].length > 10, 'le tracé se dessine');
  // Une montre compte un seul pied : 85 foulées font 170 pas par minute.
  assert.deepEqual(A.champs('running', p), { avg_hr: '151', cadence: '170' });
});

test('les octets dans l’autre sens donnent la même séance', () => {
  const a = une(M.course(301)), b = une(M.course(301, { gros: true }));
  assert.deepEqual(b, a);
});

test('un contrôle faux est signalé, une montre éteinte trop tôt garde ce qui est écrit', () => {
  assert.equal(lire(M.course(301)).damaged, false);
  assert.equal(lire(M.course(301, { crcFaux: true })).damaged, true);
  const entier = M.course(1201), coupe = entier.slice(0, Math.floor(entier.length * 0.6));
  const p = une(coupe);
  proche(p.distanceKm, 2.1, 0.15, 'distance');
  assert.ok(p.movingMinutes > 11 && p.movingMinutes < 13);
});

test('F36 : un fichier dont la fin manque le dit, un fichier entier non', () => {
  const entier = M.course(1201), coupe = lire(entier.slice(0, Math.floor(entier.length * 0.6)));
  assert.equal(coupe.ok, true, 'ce qui est écrit reste lisible');
  assert.equal(coupe.truncated, true);
  assert.equal(coupe.damaged, false);
  for (const f of [M.course(301), M.triathlon(), M.muscu(), M.tcx(), M.gpx()]) assert.equal(lire(f).truncated, false);
  // Une montre éteinte trop tôt laisse une taille nulle : si le bilan est écrit, rien ne manque.
  const nulle = M.course(301).slice(); new DataView(nulle.buffer, nulle.byteOffset).setUint32(4, 0, true);
  assert.equal(lire(nulle).truncated, false);
});

test('un tapis sans GPS : la distance de la montre et ses kilomètres', () => {
  const p = une(M.tapis());
  assert.equal(p.sport, 'treadmill');
  assert.equal(p.distanceKm, 5.4);
  assert.equal(p.movingMinutes, 30);
  assert.equal(p.splits.length, 6);
  assert.deepEqual(p.previewSegments, []);
  assert.deepEqual(A.champs('treadmill', p), { avg_hr: '145', cadence: '166' });
});

test('un bassin sans GPS : les mètres, le bassin, la nage et le SWOLF', () => {
  const p = une(M.piscine());
  assert.equal(p.sport, 'swimming');
  assert.equal(p.meters, 1000);
  assert.equal(p.pool, '25');
  proche(p.movingMinutes, 1280 / 60, 0.01, 'chrono');
  assert.deepEqual(A.champs('swimming', p), { avg_hr: '132', stroke_rate: '24', stroke: 'Mixte', swolf: '42' });
});

test('une musculation : les exercices, les charges et les secondes, le repos ne compte pas', () => {
  const p = une(M.muscu());
  assert.equal(p.sport, 'muscu_gym');
  assert.equal(p.movingMinutes, 45);
  assert.deepEqual(p.exercises.map((e) => [e.name, e.kind, e.sets.map((s) => [s.weight, s.reps, s.seconds].join('/'))]), [
    ['Développé couché', 'weighted', ['60/10/', '62.5/8/']],
    ['Tractions', 'bodyweight', ['/12/']],
    ['Gainage', 'hold', ['//60']],
    ['Exercice 1', 'weighted', ['20/15/']],
  ]);
  assert.equal(p.seriesSautees, 1, 'le vélo d’échauffement n’est pas une série : il est compté à part');
});

for (const inverse of [false, true]) test(`un triathlon : une séance entière ou une par sport${inverse ? ', bilans à l’envers' : ''}`, () => {
  const r = lire(M.triathlon(inverse));
  assert.deepEqual(r.parties.map((p) => [p.sport, p.distanceKm, p.movingMinutes]), [['open_water_swimming', 0.75, 10], ['cycling', 20, 40], ['running', 5, 25]]);
  assert.equal(r.parties[0].meters, 750);
  assert.equal(r.parties[0].pool, 'open');
  assert.equal(r.parties[1].splits.length, 20);
  assert.deepEqual(A.champs('cycling', r.parties[1]), { avg_hr: '150', avg_power: '210', cadence: '88', ...(A.champs('cycling', r.parties[1]).max_power ? { max_power: '480' } : {}) });
  const t = r.ensemble;
  assert.equal(t.sport, 'triathlon');
  assert.equal(t.distanceKm, 25.75);
  proche(t.movingMinutes, 77.5, 0.01, 'les transitions comptent dans la durée');
  assert.deepEqual(A.champs('triathlon', t), { run_km: '5', swim_m: '750', bike_km: '20', transitions_s: '150' });
  assert.equal(t.start, '2026-10-29T07:00:00.000Z');
});

test('deux courses de suite ne deviennent pas un duathlon', () => {
  const r = lire(M.fit([M.entete, ...M.releves(600), ...M.releves(600, { debut: M.T0 + 700000, base: 1800 }), M.bilan({ sport: 1, timer: 600, distance: 1800 }), M.bilan({ start: M.T0 + 700000, sport: 1, timer: 600, distance: 1800 })]));
  assert.equal(r.parties.length, 2);
  assert.equal(r.ensemble, null);
  assert.equal(r.parties[1].splits.length, 2, 'la seconde repart de zéro');
});

test('un TCX : les tours se suivent sans couper la trace, une vraie pause la coupe', () => {
  const p = une(M.tcx());
  assert.equal(p.sport, 'running');
  assert.equal(p.format, 'tcx');
  assert.equal(p.distanceKm, 3.6);
  assert.equal(p.movingMinutes, 20);
  assert.equal(p.segmentCount, 1);
  assert.deepEqual(A.champs('running', p), { avg_hr: '148', cadence: '172' });
  assert.equal(p.mesures.power, 250);
  assert.equal(p.mesures.hrMax, 168);
  const q = une(M.tcx({ pause: 120 }));
  assert.equal(q.segmentCount, 2);
  assert.equal(q.movingMinutes, 20);
  assert.equal(q.pauseMinutes, 2);
});

test('un TCX sans GPS garde sa distance ; « Other » ne donne pas de sport', () => {
  const p = une(M.tcx({ sport: 'Other', gps: false, vitesse: 1 }));
  assert.equal(p.sport, '');
  assert.equal(p.distanceKm, 1.2);
  assert.equal(une(M.tcx({ sport: 'Biking' })).sport, 'cycling');
});

test('un GPX passe par la même porte, avec son sport et ses capteurs', () => {
  const p = une(M.gpx(1201, { type: 'trail_running', ext: '<extensions><x:hr>142</x:hr><x:cad>81</x:cad></extensions>' }));
  assert.equal(p.sport, 'trail');
  assert.equal(p.format, 'gpx');
  assert.deepEqual(A.champs('trail', p), { avg_hr: '142' }, 'ce sport n’a pas de champ de cadence : rien ne s’invente');
  assert.equal(A.champs('running', p).cadence, '162');
});

test('le format se lit dans le fichier, pas dans son nom : ce qui n’est pas une séance est refusé avec son motif', () => {
  assert.equal(lire(M.parcours()).error, 'pasUneSeance');
  assert.equal(lire(new Uint8Array([0x50, 0x4b, 3, 4, 0, 0])).error, 'compresse');
  assert.equal(lire(new Uint8Array([0x1f, 0x8b, 8, 0])).error, 'compresse');
  assert.equal(lire('bonjour').error, 'format');
  assert.equal(lire(new Uint8Array(0)).error, 'format');
  assert.equal(lire('<gpx version="1.1"><trk>').error, 'gpx');
  assert.equal(lire('<TrainingCenterDatabase><Courses></Courses></TrainingCenterDatabase>').error, 'pasUneSeance');
  assert.equal(lire('<!DOCTYPE x [<!ENTITY a "b">]><TrainingCenterDatabase/>').error, 'illisible');
  assert.equal(lire(M.course(301), { maxChars: 100 }).error, 'tropLourd');
  assert.equal(lire(new TextEncoder().encode(M.gpx(50))).ok, true, 'des octets de texte se lisent aussi');
});

test('des octets au hasard ne font jamais planter le lecteur', () => {
  const sain = M.course(200);
  let graine = 7;
  const hasard = () => (graine = (graine * 1103515245 + 12345) % 2147483648) / 2147483648;
  for (let k = 0; k < 300; k++) {
    const o = sain.slice(0, 14 + Math.floor(hasard() * (sain.length - 14)));
    for (let i = 0; i < 6; i++) o[14 + Math.floor(hasard() * Math.max(1, o.length - 14))] = Math.floor(hasard() * 256);
    const r = lire(o);
    assert.equal(typeof r.ok, 'boolean');
  }
});

test('une cadence déjà en pas, ou à vélo, n’est pas doublée', () => {
  assert.equal(A.champs('running', { mesures: { cadence: 172 } }).cadence, '172');
  assert.equal(A.champs('cycling', { mesures: { cadence: 88 } }).cadence, '88');
  assert.equal(A.champs('walking', { mesures: { cadence: 55 } }).cadence, '110');
  assert.equal(A.champs('rowing_machine', { mesures: { cadence: 27 } }).stroke_rate, '27');
});

test('chaque sport rendu par le lecteur existe dans TITAN', () => {
  const connus = new Set(globalThis.TitanSports.all().map((s) => s.id));
  for (let s = 0; s < 90; s++) for (let sous = 0; sous < 120; sous++) { const id = A.sportDuNumero(s, sous); assert.ok(!id || connus.has(id), `${s}:${sous} ${id}`); }
  for (const mot of ['Running', 'Ride', '9', 'trail_running', 'virtual_ride', 'Randonnée', 'open_water_swimming']) assert.ok(connus.has(A.sportDuMot(mot)), mot);
});

/* Mission F13, vu dans un vrai fichier (tests/fixtures/montres/edge1000-pause.tcx.gz) : Garmin Connect écrit pour un tour le temps de l'horloge,
   pause comprise. Les relevés disent la pause : la montre se tait et sa distance n'avance pas. */
const tour = (debut, chrono, metres, points) => `<Lap StartTime="${new Date(debut * 1000).toISOString()}"><TotalTimeSeconds>${chrono}</TotalTimeSeconds><DistanceMeters>${metres}</DistanceMeters><TriggerMethod>Manual</TriggerMethod><Track>${points.map(([s, d]) => `<Trackpoint><Time>${new Date((debut + s) * 1000).toISOString()}</Time><Position><LatitudeDegrees>${(-48.9 + d / 111195).toFixed(7)}</LatitudeDegrees><LongitudeDegrees>-123.4</LongitudeDegrees></Position><DistanceMeters>${d}</DistanceMeters></Trackpoint>`).join('')}</Track></Lap>`;
const connect = (...tours) => `<TrainingCenterDatabase><Activities><Activity Sport="Running"><Id>2020-01-01T12:00:00Z</Id>${tours.join('')}</Activity></Activities></TrainingCenterDatabase>`;
const T = Date.UTC(2020, 0, 1, 12) / 1000, courir = (de, a, metres = 0) => Array.from({ length: a - de + 1 }, (_, i) => [de + i, metres + i * 3]);

test('un TCX dont le tour compte la pause : la durée ne garde que le sport', () => {
  // Dix minutes de course, trente minutes de café, dix minutes de course : le tour annonce cinquante minutes.
  const p = une(connect(tour(T, 3000, 3600, [...courir(0, 600), ...courir(2400, 3000, 1800)])));
  assert.equal(p.movingMinutes, 20);
  assert.equal(p.elapsedMinutes, 50);
  assert.equal(p.pauseMinutes, 30);
  assert.equal(p.distanceKm, 3.6);
  proche(p.splits.reduce((n, s) => n + s.durationSeconds, 0), 1200, 1, 'la pause n’entre dans aucun kilomètre');
});

test('un TCX dont le tour est déjà hors pause n’est pas raccourci une seconde fois', () => {
  const p = une(connect(tour(T, 1200, 3600, [...courir(0, 600), ...courir(2400, 3000, 1800)])));
  assert.equal(p.movingMinutes, 20);
  assert.equal(p.pauseMinutes, 30);
});

test('une pause entre deux tours, et un silence où la distance avance : seule la pause se retire', () => {
  // La pause tombe à la fin du premier tour, qui dure donc jusqu'au départ du second.
  const entre = une(connect(tour(T, 660, 1800, courir(0, 600)), tour(T + 660, 600, 1800, courir(0, 600, 1800))));
  assert.equal(entre.movingMinutes, 20);
  assert.equal(entre.pauseMinutes, 1);
  // Un tunnel : aucun relevé pendant une minute, mais la montre a compté 180 mètres. Ce n'est pas une pause.
  const tunnel = une(connect(tour(T, 1260, 3780, [...courir(0, 600), ...courir(660, 1260, 1980)])));
  assert.equal(tunnel.movingMinutes, 21);
  assert.equal(tunnel.segmentCount, 1);
});

test('une séance sur place, relevée de loin en loin, garde sa durée : sans distance, un silence n’est pas une pause', () => {
  const p = une(connect(tour(T, 1200, 0, [0, 5, 35, 70, 75, 600, 1195, 1200].map((s) => [s, 0]))));
  assert.equal(p.movingMinutes, 20);
});
