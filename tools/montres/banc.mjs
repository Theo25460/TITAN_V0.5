/* Mission F13 : ce que TITAN lit dans un vrai fichier, à côté de ce que la montre y a écrit. Un écart n'est jamais caché : il s'affiche.
   Usage : node tools/montres/banc.mjs            les fichiers de tests/fixtures/montres, avec l'explication de chaque écart
           node tools/montres/banc.mjs dossier    ses propres fichiers : rien n'est copié ni envoyé */
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gunzipSync } from 'node:zlib';
const require = createRequire(import.meta.url);
const A = require('../../js/core/activity-file.js'), F = require('../../js/core/fit.js'), G = require('../../js/core/gpx.js');

export const DOSSIER = fileURLToPath(new URL('../../tests/fixtures/montres/', import.meta.url));
export const MESURES = { km: ['distance', 'km'], secondes: ['durée', 's'], montee: ['dénivelé', 'm'], fc: ['cardio moyen', 'bpm'], fcMax: ['cardio maximal', 'bpm'] };
/** Au-delà de l'arrondi de l'écran, une différence est un écart : 10 m, 1 seconde, 1 m, 1 battement. */
const ARRONDI = { km: 0.0051, secondes: 1, montee: 0.5, fc: 0.5, fcMax: 0 };
const DEMI = 180 / 2 ** 31, n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null), rond = (v, d = 0) => (n(v) === null ? null : Number(v.toFixed(d)));

export const ouvrir = (chemin) => { const o = readFileSync(chemin); return new Uint8Array(chemin.endsWith('.gz') ? gunzipSync(o) : o); };

/** Ce que TITAN retient, une ligne par sport. */
export function titan(octets) {
  const r = A.lire(octets, { maxChars: G.WEB_MAX_CHARS });
  if (!r.ok) throw new Error(`refusé : ${r.error} ${r.message}`);
  return r.parties.map((p) => ({ sport: p.sport, km: p.distanceKm, secondes: rond(p.movingMinutes * 60), montee: p.ascent, fc: rond(p.mesures.hr), fcMax: rond(p.mesures.hrMax) }));
}

/** Ce que la montre a écrit : le bilan d'un FIT, les tours d'un TCX. Un GPX n'écrit aucun total. */
export function montre(octets) {
  if (A.estFit(octets)) return F.decode(octets).files.flatMap((f) => f.session).filter((s) => s.sport !== 3).sort((a, b) => a.start - b.start)
    .map((s) => ({ km: rond((s.distance || 0) / 1000, 3), secondes: rond(s.timer, 1), montee: n(s.ascent), fc: n(s.hr), fcMax: n(s.hrMax) }));
  const xml = new TextDecoder().decode(octets), tours = xml.split(/<Lap /).slice(1);
  if (!tours.length) return [];
  const lire = (t, forme) => n(Number(forme.exec(t)?.[1] ?? NaN)), somme = (forme) => tours.reduce((x, t) => x + (lire(t, forme) || 0), 0), chrono = /<TotalTimeSeconds>([^<]+)/, bpm = /<AverageHeartRateBpm[^>]*>\s*<Value>([^<]+)/, haut = /<MaximumHeartRateBpm[^>]*>\s*<Value>([^<]+)/;
  const poids = tours.reduce((x, t) => x + (lire(t, bpm) ? lire(t, chrono) : 0), 0);
  return [{ km: rond(somme(/<\/TotalTimeSeconds>\s*<DistanceMeters>([^<]+)/) / 1000, 3), secondes: rond(somme(chrono), 1), montee: null, fc: poids ? rond(tours.reduce((x, t) => x + (lire(t, bpm) || 0) * lire(t, chrono), 0) / poids, 1) : null, fcMax: poids ? Math.max(...tours.map((t) => lire(t, haut) || 0)) : null }];
}

/** Ce que TITAN trouverait dans la seule trace d'un FIT, sans les totaux de la montre : le même calcul que pour un GPX. */
export function trace(octets) {
  if (!A.estFit(octets)) return [];
  return F.decode(octets).files.flatMap((f) => {
    const sessions = f.session.slice().sort((a, b) => a.start - b.start);
    return sessions.map((s, i) => {
      if (s.sport === 3) return undefined;
      const points = f.record.filter((r) => r.lat !== undefined && r.lon !== undefined && r.time >= (i ? s.start : 0) && r.time < (sessions[i + 1]?.start ?? Infinity)).map((r) => ({ lat: r.lat * DEMI, lon: r.lon * DEMI, ele: r.altitudeFine ?? r.altitude ?? null, time: r.time, segment: 0 }));
      const r = G.analysePoints({ ok: true, error: '', points, invalidPoints: 0, invalidTimes: 0, recording: true });
      return r.ok ? { km: r.distanceKm, secondes: rond(r.movingMinutes * 60), montee: r.ascent } : null;
    }).filter((x) => x !== undefined);
  });
}

/** Les mesures où TITAN et la montre diffèrent. */
export const ecarts = (lu, ecrit) => Object.keys(MESURES).filter((m) => n(ecrit?.[m]) !== null && (n(lu[m]) === null || Math.abs(lu[m] - ecrit[m]) > ARRONDI[m]));

const cellule = (v) => (n(v) === null ? '—' : String(v).replace('.', ','));
function afficher(nom, octets, attendu) {
  const lus = titan(octets), ecrits = attendu ? attendu.parties.map((p) => p.montre) : montre(octets), seule = trace(octets);
  lus.forEach((lu, i) => {
    console.log(`\n${nom}${attendu ? `, ${attendu.appareil}` : ''} : ${lu.sport || 'sport non écrit'}`);
    const differents = ecarts(lu, ecrits[i]);
    for (const [m, [titre, unite]] of Object.entries(MESURES)) {
      const raison = differents.includes(m) ? `  ÉCART. ${attendu?.parties[i].ecarts?.[m] || 'Pas encore expliqué.'}` : '';
      console.log(`  ${titre.padEnd(15)} montre ${cellule(ecrits[i]?.[m]).padStart(8)}  TITAN ${cellule(lu[m]).padStart(8)} ${unite.padEnd(4)}${seule[i] && m in seule[i] ? ` trace seule ${cellule(seule[i][m]).padStart(8)}` : ''}${raison}`);
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const dossier = process.argv[2], attendus = dossier ? null : JSON.parse(readFileSync(join(DOSSIER, 'attendu.json'), 'utf8')).fichiers;
  for (const f of readdirSync(dossier || DOSSIER).filter((x) => /\.(fit|tcx|gpx)(\.gz)?$/i.test(x)).sort()) {
    try { afficher(f, ouvrir(join(dossier || DOSSIER, f)), attendus?.[f.replace(/\.gz$/, '')]); } catch (e) { console.log(`\n${f} : ${e.message}`); }
  }
}
