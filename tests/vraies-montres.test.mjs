/* Mission F13 : de vrais fichiers de montre, sans leur lieu ni leur propriétaire (tests/fixtures/montres/README.md). Ce que TITAN lit est
   comparé à ce que la montre a écrit, relevé avec un autre lecteur. Un écart doit être expliqué ; une explication sans écart est retirée.
   Cela ne remplace pas un essai avec une montre : le partage du fichier et le téléphone ne sont pas couverts ici. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { DOSSIER, MESURES, ecarts, montre, ouvrir, titan, trace } from '../tools/montres/banc.mjs';
import { anonymiser, champsFit, restes } from '../tools/montres/anonymiser.mjs';
const require = createRequire(import.meta.url);
require('../js/core/trace.js');
const A = require('../js/core/activity-file.js'), F = require('../js/core/fit.js'), G = require('../js/core/gpx.js'), M = require('./fixtures/fichiers-montre.cjs');
const { fichiers } = JSON.parse(readFileSync(DOSSIER + 'attendu.json', 'utf8'));
const noms = Object.keys(fichiers), lire = (nom) => ouvrir(`${DOSSIER}${nom}.gz`), texte = (o) => new TextDecoder().decode(o), octets = (t) => new TextEncoder().encode(t);

test('chaque fichier déposé a ses chiffres, sa source et sa licence, et le lot couvre deux marques, trois sports et trois formats', () => {
  assert.deepEqual(readdirSync(DOSSIER).filter((f) => f.endsWith('.gz')).sort(), noms.map((n) => `${n}.gz`).sort());
  const licences = readFileSync(DOSSIER + 'LICENCES.md', 'utf8');
  for (const f of Object.values(fichiers)) { assert.match(f.source, /^https:\/\/github\.com\//); assert.ok(licences.includes(`## ${f.licence}\n`), f.licence); }
  assert.deepEqual(new Set(Object.values(fichiers).map((f) => f.appareil.split(' ')[0])), new Set(['Garmin', 'Polar']));
  assert.deepEqual(new Set(noms.map((n) => n.split('.').pop())), new Set(['fit', 'tcx', 'gpx']));
  assert.deepEqual(new Set(Object.values(fichiers).flatMap((f) => f.parties.map((p) => p.sport))), new Set(['cycling', 'running', 'open_water_swimming', '']));
});

for (const nom of noms) test(`${nom} : TITAN et la montre disent la même chose, ou l’écart est expliqué`, () => {
  const attendu = fichiers[nom], o = lire(nom), lus = titan(o);
  assert.deepEqual(lus.map((p) => p.sport), attendu.parties.map((p) => p.sport));
  assert.equal(A.lire(o).damaged, false, 'le contrôle du fichier est juste');
  assert.equal(A.lire(o).truncated, false, 'rien ne manque');
  lus.forEach((lu, i) => {
    const p = attendu.parties[i];
    assert.deepEqual(ecarts(lu, p.montre), Object.keys(p.ecarts || {}), `${JSON.stringify(lu)} et ${JSON.stringify(p.montre)}`);
    for (const raison of Object.values(p.ecarts || {})) assert.ok(raison.length > 40);
  });
});

test('le banc lit dans le fichier déposé les totaux que l’autre lecteur a lus dans l’original', () => {
  for (const nom of noms.filter((n) => !fichiers[n].totauxDe)) montre(lire(nom)).forEach((m, i) => {
    for (const cle of Object.keys(MESURES)) {
      const vrai = fichiers[nom].parties[i].montre[cle];
      if (vrai === null) assert.equal(m[cle], null, `${nom} ${cle}`); else assert.ok(Math.abs(m[cle] - vrai) <= 0.11, `${nom} ${cle} : ${m[cle]} au lieu de ${vrai}`);
    }
  });
});

/* Les valeurs d'aujourd'hui, au chiffre près : un changement du calcul GPS se voit ici, sur de vraies traces, avant de se voir chez quelqu'un. */
test('le calcul sur la seule trace, sans les totaux de la montre, reste celui-ci', () => {
  const lignes = ['edge1000-pause.fit', 'fr935-velo.fit', 'fenix2-course.fit', 'fr920xt-triathlon.fit'].flatMap((n) => trace(lire(n)).map((t) => [n, t.km, t.secondes, t.montee]));
  assert.deepEqual(lignes, [['edge1000-pause.fit', 0.9, 126, 0], ['fr935-velo.fit', 36.27, 5112, 54], ['fenix2-course.fit', 9, 2820, 139],
    ['fr920xt-triathlon.fit', 1.63, 1986, null], ['fr920xt-triathlon.fit', 40.84, 4398, 29], ['fr920xt-triathlon.fit', 9.8, 2850, 0]]);
});

test('la même sortie en FIT et en TCX a la même durée et la même pause', () => {
  const [a, b] = ['fit', 'tcx'].map((x) => A.lire(lire(`edge1000-pause.${x}`), { trace: true, maxChars: G.WEB_MAX_CHARS }).parties[0]);
  assert.ok(Math.abs(a.movingMinutes - b.movingMinutes) < 0.02, `${a.movingMinutes} et ${b.movingMinutes}`);
  assert.deepEqual(b.trace.pauses, a.trace.pauses);
  assert.deepEqual(b.trace.pauses, [[53, 85]]);
});

test('F36 : les six dixièmes d’un vrai fichier FIT se lisent, et la fin qui manque est dite', () => {
  for (const nom of noms.filter((n) => n.endsWith('.fit'))) {
    const o = lire(nom), lu = A.lire(o.slice(0, Math.floor(o.length * 0.6)));
    assert.equal(lu.ok, true, nom);
    assert.equal(lu.truncated, true, nom);
  }
});

/* ---------- Ni lieu, ni nom, ni numéro de série ---------- */
test('aucun fichier déposé ne garde une position, une date, un nom ou un numéro de série', () => {
  for (const nom of noms) assert.deepEqual(restes(lire(nom)), [], nom);
});

test('sans passer par l’outil : toutes les positions sont en plein Pacifique, et aucun texte ne traîne dans un FIT', () => {
  for (const nom of noms) {
    const o = lire(nom), positions = [];
    if (A.estFit(o)) {
      for (const f of F.decode(o).files) for (const r of f.record) if (r.lat !== undefined) positions.push([r.lat * 180 / 2 ** 31, r.lon * 180 / 2 ** 31]);
      const vue = new DataView(o.buffer, o.byteOffset, o.byteLength);
      for (const c of champsFit(o)) {
        if ((c.type & 31) === 7) assert.ok(o.subarray(c.position, c.position + c.taille).every((x) => x === 0), `${nom} : un texte dans le message ${c.message}`);
        if (c.message === 0 && c.champ === 3) assert.equal(vue.getUint32(c.position, c.petit), 0, `${nom} : le numéro de série`);
      }
    } else {
      const t = texte(o);
      for (const m of t.matchAll(/lat="([^"]+)" lon="([^"]+)"|<LatitudeDegrees>([^<]+)<\/LatitudeDegrees><LongitudeDegrees>([^<]+)/g)) positions.push([Number(m[1] ?? m[3]), Number(m[2] ?? m[4])]);
      assert.doesNotMatch(t, /<(UnitId|Notes|name|desc|link|metadata|author|Author|email|Calories|Weight)\b/, nom);
      for (const [, n] of t.matchAll(/<Name>([^<]*)/g)) assert.match(n, /^(Garmin |Polar |EDGE|Edge|Forerunner|fenix)/, `${nom} : le nom de l’appareil, rien d’autre`);
    }
    assert.equal(positions.length > 10, nom !== 'fenix6-yoga.tcx', nom);
    // La terre la plus proche de ce point est à plus de 2 500 km.
    for (const [lat, lon] of positions) assert.ok(lat < -48 && lat > -50 && lon < -122 && lon > -124.5, `${nom} : ${lat}, ${lon}`);
  }
});

/* Le nom d'un fichier d'origine porte souvent le numéro de l'activité ou sa date : il suffit à retrouver la personne. */
const nomsInterdits = (t, connus = noms) => [...t.matchAll(/activity[-_ ]?\d+|\d{7,}|(?:19|20)\d\d([-_/.]?)(?:0[1-9]|1[0-2])\1(?:0[1-9]|[12]\d|3[01])(?!\d)|[\w.-]+\.(?:fit|tcx|gpx)\b/gi)].map((m) => m[0]).filter((x) => x !== '2020-01-01' && !connus.includes(x));

test('ni le numéro, ni la date, ni le nom d’origine d’une activité ne sont écrits à côté des fichiers', () => {
  const textes = readdirSync(DOSSIER).filter((f) => !f.endsWith('.gz'));
  assert.deepEqual(textes.sort(), ['LICENCES.md', 'README.md', 'attendu.json']);
  // « nom.fit » et « sortie.fit » sont les exemples du mode d'emploi.
  for (const f of textes) assert.deepEqual(nomsInterdits(readFileSync(DOSSIER + f, 'utf8'), [...noms, 'nom.fit', 'sortie.fit']), [], f);
  for (const f of ['banc', 'anonymiser']) assert.doesNotMatch(readFileSync(new URL(`../tools/montres/${f}.mjs`, import.meta.url), 'utf8'), /activity[-_ ]?\d|\d{7,}[\w-]*\.(?:fit|tcx|gpx)|(?!2020-01-01)(?:19|20)\d\d[-_/](?:0[1-9]|1[0-2])[-_/][0-3]\d/i, f);
  for (const f of Object.values(fichiers)) {
    assert.deepEqual(Object.keys(f).filter((k) => !['appareil', 'source', 'licence', 'totauxDe', 'parties'].includes(k)), []);
    assert.match(f.source, /^https:\/\/github\.com\/[\w-]+\/[\w-]+$/, 'le dépôt, jamais le fichier');
  }
  // Un .gz peut aussi garder le nom et la date du fichier compressé.
  for (const nom of noms) { const o = readFileSync(`${DOSSIER}${nom}.gz`); assert.deepEqual([o[3], o.readUInt32LE(4)], [0, 0], nom); }
  for (const faux of ['activity_12345.tcx', '1234567890.fit', '2019-02-03-10-20-30.fit', '20190203_run.tcx', 'le 2019-02-03', 'sample.tcx']) assert.notDeepEqual(nomsInterdits(faux), [], faux);
  for (const vrai of [...noms, '2020-01-01', 'Copyright (c) 2020', 'fr920xt']) assert.deepEqual(nomsInterdits(vrai), [], vrai);
});

test('la preuve sait dire non : un numéro, un titre, un lieu ou une date remis dans le fichier sont trouvés', () => {
  const fit = Uint8Array.from(lire('edge1000-pause.fit')), champs = [...champsFit(fit)], vue = new DataView(fit.buffer);
  const serie = champs.find((c) => c.message === 0 && c.champ === 3), lat = champs.find((c) => c.message === 20 && c.champ === 0);
  const essai = (c, v) => { const avant = vue.getUint32(c.position, c.petit); vue.setUint32(c.position, v >>> 0, c.petit); const r = restes(fit); vue.setUint32(c.position, avant, c.petit); return r; };
  assert.deepEqual(essai(serie, 123456789), ['le champ 3 du message 0']);
  assert.deepEqual(essai(lat, 0), ['une position hors du point choisi en mer']);
  assert.deepEqual(restes(fit), []);
  const gpx = texte(lire('edge1000-pause.gpx')), tcx = texte(lire('edge1000-pause.tcx')), changer = (t, de, a) => { const r = t.replace(de, a); assert.notEqual(r, t); return restes(octets(r)); };
  assert.ok(changer(gpx, '<type>', '<name>Tour du quartier</name><type>').includes('la balise <name>'));
  assert.ok(changer(gpx, /lat="[^"]+"/, 'lat="0.5"').includes('une position hors du point choisi en mer'));
  assert.ok(changer(tcx, '2020-01-01T12:00:05', '2024-05-06T12:00:05').includes('une vraie date'));
  assert.ok(changer(tcx, '</Name>', '</Name><UnitId>123456789</UnitId>').includes('la balise <UnitId>'));
});

test('retirer le lieu et l’identité ne change aucune mesure', () => {
  const sujet = '<metadata><name>Chez moi</name></metadata>', gpx = M.gpx(1201, { type: 'running', ext: '<extensions><x:hr>142</x:hr></extensions>' });
  for (const source of [M.course(), M.tcx({ pause: 120 }), M.triathlon(), gpx.replace('<trk>', `${sujet}<trk>`)]) {
    const avant = typeof source === 'string' ? octets(source) : source, apres = anonymiser(avant);
    assert.notDeepEqual(restes(avant), []);
    assert.deepEqual(restes(apres), []);
    assert.deepEqual(titan(apres), titan(avant));
  }
});
