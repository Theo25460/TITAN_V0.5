/* Mission R9 : un fichier de montre s'importe sans ressaisie. Un point fautif ne bloque plus le fichier, le cardio, la cadence et la
   puissance sont lus, et une journée de douze heures entre. Tous les fichiers sont fabriqués ici. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const G = require('../js/core/gpx.js');

const T0 = Date.UTC(2026, 9, 29, 7);
const iso = (s) => new Date(T0 + s * 1000).toISOString().replace('.000Z', 'Z');
// 10 km plein nord en 3 334 points, un par seconde : 3 m par seconde.
const PAS = 10000 / 3333 / 111195;
const N = 3334;
const defaut = (i) => ({ lat: 45 + i * PAS, lon: 6, ele: 100 + i * 0.03, time: iso(i) });
const ecrire = (p) => `<trkpt lat="${p.lat}" lon="${p.lon}">${p.ele === null ? '' : `<ele>${p.ele}</ele>`}${p.time === null ? '' : `<time>${p.time}</time>`}${p.ext || ''}</trkpt>`;
const fichier = (changer = () => {}, n = N) => {
  const points = Array.from({ length: n }, (_, i) => defaut(i));
  changer(points);
  return `<?xml version="1.0"?><gpx version="1.1"><trk><type>running</type><trkseg>${points.map(ecrire).join('')}</trkseg></trk></gpx>`;
};
const sain = G.analyse(fichier());

test('le fichier de référence est sain : rien n’est écarté ni comblé', () => {
  assert.equal(sain.kind, 'recorded');
  assert.ok(Math.abs(sain.distanceKm - 10) < 0.02);
  assert.equal(sain.ignoredPoints, 0);
  assert.equal(sain.filledAltitudes, 0);
  assert.equal(sain.ascent, 99);
});

const cas = {
  'heure manquante': (p) => { p[1200].time = null; },
  'deux points à la même heure': (p) => { p[1200].time = p[1199].time; },
  'premier point à 0,0': (p) => { p[0].lat = 0; p[0].lon = 0; },
  'altitude manquante': (p) => { p[1200].ele = null; },
  'premier point décalé de 3 km': (p) => { p[0].lat -= 3000 / 111195; },
  'heure qui recule sur un point': (p) => { p[1200].time = iso(300); },
  'heure qui saute d’une heure sur un point': (p) => { p[1200].time = iso(4800); },
  'heure illisible sur un point': (p) => { p[1200].time = 'hier'; },
};
for (const [nom, changer] of Object.entries(cas)) test(`un seul point fautif ne bloque plus le fichier : ${nom}`, () => {
  const r = G.analyse(fichier(changer));
  assert.equal(r.ok, true);
  assert.equal(r.kind, 'recorded', 'la séance s’enregistre');
  assert.ok(Math.abs(r.distanceKm - 10) <= 0.1, `distance ${r.distanceKm}`);
  assert.ok(Math.abs(r.movingMinutes - sain.movingMinutes) < 0.2, `durée ${r.movingMinutes}`);
  assert.ok(Math.abs(r.ascent - sain.ascent) <= 1, `dénivelé ${r.ascent}`);
  assert.equal(r.ignoredPoints + r.filledAltitudes, 1, 'le défaut est compté');
  assert.equal(r.points, N);
});

test('au-delà d’un point sur cent, le fichier n’est pas réparé : la durée reste à écrire', () => {
  for (const changer of [
    (p) => { for (let i = 100; i < 140; i++) p[i].time = null; },
    (p) => { for (let i = 100; i < 200; i += 2) p[i].time = p[i - 1].time; },
  ]) {
    const r = G.analyse(fichier(changer));
    assert.equal(r.kind, 'incomplete');
    assert.equal(r.movingMinutes, null);
  }
});

test('une altitude absente sur plusieurs points de suite n’est jamais inventée', () => {
  const r = G.analyse(fichier((p) => { p[1200].ele = null; p[1201].ele = null; }));
  assert.equal(r.ascent, null);
  assert.equal(r.altitudeSource, 'partial');
  assert.equal(r.filledAltitudes, 0);
});

test('une heure sans fuseau est lue en temps universel, comme la norme GPX le demande', () => {
  const r = G.analyse(fichier((p) => { for (const x of p) x.time = x.time.replace('Z', ''); }));
  assert.equal(r.kind, 'recorded');
  assert.equal(r.start, sain.start);
  assert.equal(r.movingMinutes, sain.movingMinutes);
});

const garmin = (hr, cad, w) => `<extensions><ns3:TrackPointExtension><ns3:atemp>19</ns3:atemp><ns3:hr>${hr}</ns3:hr><ns3:cad>${cad}</ns3:cad></ns3:TrackPointExtension>${w === undefined ? '' : `<power>${w}</power>`}</extensions>`;
test('le cardio, la cadence et la puissance du fichier sont lus, avec moyenne et maximum', () => {
  const r = G.analyse(fichier((p) => p.forEach((x, i) => { x.ext = garmin(i < N / 2 ? 140 : 160, 85, 200 + (i === 5 ? 300 : 0)); })));
  assert.equal(r.sensors.hr.avg, 150);
  assert.equal(r.sensors.hr.max, 160);
  assert.equal(r.sensors.cadence.avg, 85);
  assert.equal(r.sensors.power.avg, 200);
  assert.equal(r.sensors.power.max, 500);
});
test('les autres écritures sont lues aussi : préfixes différents, extension de puissance de Garmin, balises nues', () => {
  for (const [ext, attendu] of [
    ['<extensions><gpxtpx:TrackPointExtension><gpxtpx:hr>151</gpxtpx:hr></gpxtpx:TrackPointExtension></extensions>', ['hr', 151]],
    ['<extensions><gpxpx:PowerExtension><gpxpx:PowerInWatts>210</gpxpx:PowerInWatts></gpxpx:PowerExtension></extensions>', ['power', 210]],
    ['<extensions><heartrate>149</heartrate></extensions>', ['hr', 149]],
    ['<extensions><gpxdata:cadence>88</gpxdata:cadence></extensions>', ['cadence', 88]],
  ]) assert.equal(G.analyse(fichier((p) => p.forEach((x) => { x.ext = ext; }), 200)).sensors[attendu[0]].avg, attendu[1], ext);
});
test('un capteur absent, hors limites ou coupé la moitié du temps ne donne pas de moyenne', () => {
  assert.deepEqual(sain.sensors, { hr: null, cadence: null, power: null });
  assert.equal(G.analyse(fichier((p) => p.forEach((x) => { x.ext = garmin(0, 0); }), 200)).sensors.hr, null);
  assert.equal(G.analyse(fichier((p) => p.forEach((x) => { x.ext = garmin(999, 80); }), 200)).sensors.hr, null);
  assert.equal(G.analyse(fichier((p) => p.forEach((x, i) => { if (i < 60) x.ext = garmin(150, 80); }), 200)).sensors.hr, null);
});
test('l’arrêt au feu ne fausse pas la moyenne : chaque valeur pèse le temps qu’elle a duré', () => {
  // Un point par seconde à 160, puis un point par dix secondes à 120, autant de temps chacun.
  const points = [];
  for (let i = 0; i <= 600; i++) points.push({ lat: 45 + i * PAS, lon: 6, ele: 100, time: iso(i), ext: garmin(160, 80) });
  for (let i = 1; i <= 60; i++) points.push({ lat: 45 + (600 + i * 10) * PAS, lon: 6, ele: 100, time: iso(600 + i * 10), ext: garmin(120, 80) });
  const r = G.analyse(`<gpx><trk><trkseg>${points.map(ecrire).join('')}</trkseg></trk></gpx>`);
  assert.ok(Math.abs(r.sensors.hr.avg - 140) <= 1, String(r.sensors.hr.avg));
});

test('douze heures à un point par seconde, 100 km, au format Garmin : 16 Mo, lus sous la limite du site', () => {
  const total = 12 * 3600, pas = 100000 / total / 111195;
  const lignes = [];
  for (let i = 0; i < total; i++) lignes.push(`      <trkpt lat="${(44 + i * pas).toFixed(16)}" lon="6.12345678901234567890">\n        <ele>${(1000 + 500 * Math.sin(i / 3000)).toFixed(14)}</ele>\n        <time>${new Date(T0 + i * 1000).toISOString()}</time>\n        <extensions>\n          <ns3:TrackPointExtension>\n            <ns3:atemp>19.0</ns3:atemp>\n            <ns3:hr>${130 + (i % 20)}</ns3:hr>\n            <ns3:cad>82</ns3:cad>\n          </ns3:TrackPointExtension>\n        </extensions>\n      </trkpt>\n`);
  const texte = `<?xml version="1.0"?><gpx><trk><trkseg>${lignes.join('')}</trkseg></trk></gpx>`;
  assert.ok(texte.length > 15 * 1024 * 1024, String(texte.length));
  assert.equal(G.analyse(texte).ok, false, 'la limite par défaut, celle du téléphone, ne bouge pas');
  const debut = performance.now(), r = G.analyse(texte, { maxChars: G.WEB_MAX_CHARS });
  assert.equal(r.kind, 'recorded');
  assert.ok(Math.abs(r.distanceKm - 100) < 0.5, String(r.distanceKm));
  assert.ok(Math.abs(r.movingMinutes - 720) < 1);
  assert.ok(r.sensors.hr.avg >= 139 && r.sensors.hr.avg <= 140);
  assert.ok(performance.now() - debut < 20000);
});
test('la limite du site est de 40 Mo', () => {
  assert.equal(G.WEB_MAX_CHARS, 40 * 1024 * 1024);
  assert.match(G.analyse('x'.repeat(G.WEB_MAX_CHARS + 1), { maxChars: G.WEB_MAX_CHARS }).error, /40 Mo/);
  assert.match(G.analyse('x'.repeat(15 * 1024 * 1024 + 1)).error, /15 Mo/);
});

/* F37 : le temps de lecture suit la taille du fichier, même abîmé. Une lecture ordinaire de cette taille prend quelques millièmes de seconde. */
const A = require('../js/core/activity-file.js');
const remplir = (motif, gros = 600000) => motif.repeat(Math.ceil(gros / motif.length));
const dansUnPoint = (texte) => fichier((points) => { points[1].ext = texte; }, 60);
for (const [nom, contenu] of [
  ['un commentaire ouvert et jamais fermé', dansUnPoint(remplir('<!-- '))],
  ['un texte brut ouvert et jamais fermé', dansUnPoint(remplir('<![CDATA[ '))],
  ['une balise remplie d’espaces', dansUnPoint(`<extensions${remplir(' ', 200000)}x></extensions>`)],
]) {
  for (const [format, lire] of [['GPX', (t) => G.analyse(t)], ['TCX', (t) => A.lire(t.replace('<gpx version="1.1">', '<TrainingCenterDatabase>').replace('</gpx>', '</TrainingCenterDatabase>'))]]) {
    test(`${format} : un fichier abîmé par ${nom} est refusé tout de suite`, () => {
      const debut = performance.now(), lu = lire(contenu), duree = performance.now() - debut;
      assert.equal(lu.ok, false);
      assert.ok(duree < 1000, `lu en ${Math.round(duree)} ms`);
    });
  }
}
test('beaucoup d’attributs dans une balise se lisent sans attendre', () => {
  const debut = performance.now();
  const lu = G.analyse(dansUnPoint(`<extensions ${Array.from({ length: 20000 }, (_, i) => `a${i}="1"`).join(' ')}></extensions>`));
  assert.equal(lu.ok, true);
  assert.ok(performance.now() - debut < 1000);
});
test('les commentaires et les textes bruts bien fermés restent sans effet, l’un dans l’autre compris', () => {
  const lu = G.analyse(fichier((p) => { p[1].ext = '<!-- <trkpt> --><extensions><note><![CDATA[ a <!-- b ]]></note></extensions><!-- <![CDATA[ -->'; }));
  assert.equal(lu.ok, true);
  assert.equal(lu.distanceKm, sain.distanceKm);
});
