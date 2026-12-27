/* Mission F13 : d'un vrai fichier de montre à un fichier que l'on peut publier. Seul ce qui est listé ici reste ; tout le reste est vidé.
   - Les positions sont refaites : un tracé inventé au milieu du Pacifique, avec les vraies longueurs entre deux points. Ni le lieu ni la forme
     du parcours ne restent, et la distance, la vitesse et les arrêts sont les mêmes.
   - La séance commence le 01/01/2020 à midi, à 100 m d'altitude. Les écarts de temps et d'altitude sont les vrais.
   - Numéros de série, profil, titres, notes, champs d'applications et messages inconnus sont vidés.
   Un FIT garde sa structure à l'octet près (définitions, messages propres à la marque) : c'est elle que l'on veut éprouver.
   Usage : node tools/montres/anonymiser.mjs entrée sortie.gz */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
const require = createRequire(import.meta.url);
const { crc } = require('../../js/core/fit.js');
const { haversine } = require('../../js/core/gpx.js');

export const DEPART = { lat: -48.9, lon: -123.4 }, DEBUT = Date.UTC(2020, 0, 1, 12), ALTITUDE = 100;
const RAYON = 6371008.8, DEG = 180 / Math.PI, EPOCH = 631065600, DATE_MIN = 0x10000000, DEMI = 180 / 2 ** 31;

/** Un marcheur en mer : pour chaque vraie position, une position inventée à la même distance de la précédente. */
function marcheur(arrondir) {
  let vraie = null, ici = null, parcouru = 0;
  return (position) => {
    if (!vraie) ici = arrondir(DEPART);
    else {
      const d = haversine(vraie, position), cap = (90 + 70 * Math.sin(parcouru / 700)) / DEG, a = d / RAYON, lat = ici.lat / DEG;
      const y = Math.asin(Math.sin(lat) * Math.cos(a) + Math.cos(lat) * Math.sin(a) * Math.cos(cap));
      if (d > 0) ici = arrondir({ lat: y * DEG, lon: ici.lon + Math.atan2(Math.sin(cap) * Math.sin(a) * Math.cos(lat), Math.cos(a) - Math.sin(lat) * Math.sin(y)) * DEG });
      parcouru += d;
    }
    vraie = position;
    return ici;
  };
}

/* ---------- FIT ---------- */
/** message → champs gardés. 253 (l'heure) est gardée partout, déplacée. */
const GARDES = {
  0: [0, 1, 2, 4], 34: [0, 1, 2, 3, 4], 21: [0, 1, 4],
  18: [0, 1, 2, 5, 6, 7, 8, 9, 10, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 25, 26, 28, 34, 43, 44, 47],
  19: [0, 1, 2, 7, 8, 9, 13, 14, 15, 16, 21, 22, 24, 25], 20: [0, 1, 2, 3, 4, 5, 6, 7, 73, 78], 101: [0, 1, 2, 3, 4, 5, 7, 12],
};
const HEURES = { 0: [4], 18: [2], 19: [2], 101: [2] };
const TAILLES = { 3: 2, 4: 2, 5: 4, 6: 4, 8: 4, 9: 8, 11: 2, 12: 4, 14: 8, 15: 8, 16: 8 };
const VIDES = { 1: [0x7f], 3: [0x7f, 0xff], 5: [0x7f, 0xff, 0xff, 0xff], 7: [0], 10: [0], 11: [0, 0], 12: [0, 0, 0, 0], 14: [0x7f, 255, 255, 255, 255, 255, 255, 255], 16: [0, 0, 0, 0, 0, 0, 0, 0] };
/** Les octets « rien » d'un champ, d'après son type. */
function vide(type, taille, petit) {
  const t = type & 31, n = TAILLES[t] || 1, un = VIDES[t] || new Array(n).fill(255), motif = petit ? [...un].reverse() : un;
  return Uint8Array.from({ length: taille }, (_, i) => (taille % n ? 255 : motif[i % n]));
}
/** Chaque champ de chaque message, dans l'ordre : { message, champ (-1 : champ d'une application), type, position, taille, petit }. */
export function* champsFit(o) {
  const vue = new DataView(o.buffer, o.byteOffset, o.byteLength);
  for (let debut = 0; debut + 14 <= o.length && o[debut + 8] === 0x2e;) {
    const corps = debut + o[debut], fin = Math.min(o.length, corps + vue.getUint32(debut + 4, true)), definitions = [];
    let p = corps;
    while (p < fin) {
      const tete = o[p++];
      if (!(tete & 0x80) && tete & 0x40) {
        const petit = o[p + 1] === 0, message = vue.getUint16(p + 2, petit), liste = [];
        let n = o[p + 4]; p += 5;
        for (; n--; p += 3) liste.push({ champ: o[p], taille: o[p + 1], type: o[p + 2] });
        if (tete & 0x20) for (n = o[p++]; n--; p += 3) liste.push({ champ: -1, taille: o[p + 1], type: 13 });
        definitions[tete & 15] = { petit, message, liste };
      } else {
        const d = definitions[tete & 0x80 ? (tete >> 5) & 3 : tete & 15];
        if (!d) throw new Error('fichier FIT illisible');
        for (const c of d.liste) { yield { ...c, message: d.message, petit: d.petit, position: p }; p += c.taille; }
      }
    }
    debut = fin + 2;
  }
}
const garde = (c) => c.champ === 253 || (GARDES[c.message] || []).includes(c.champ);
const estHeure = (c) => c.champ === 253 || (HEURES[c.message] || []).includes(c.champ);

function anonymiserFit(source) {
  const o = Uint8Array.from(source), vue = new DataView(o.buffer), tous = [...champsFit(o)], u32 = (c) => vue.getUint32(c.position, c.petit);
  const absolue = (v) => v >= DATE_MIN && v !== 0xffffffff;
  // La plus ancienne heure : certaines montres datent le fichier de la fin de la séance.
  const premiere = tous.reduce((n, c) => (estHeure(c) && c.taille === 4 && absolue(u32(c)) ? Math.min(n, u32(c)) : n), Infinity);
  // Un pas de 32 secondes : les heures compressées sur cinq bits restent justes.
  const pas = premiere < Infinity ? Math.ceil((DEBUT / 1000 - EPOCH - premiere) / 32) * 32 : 0;
  const entier = (v) => Math.round(v / DEMI) * DEMI, marche = marcheur((p) => ({ lat: entier(p.lat), lon: entier(p.lon) }));
  let monte = null, lat = null;
  for (const c of tous) {
    if (!garde(c)) { o.set(vide(c.type, c.taille, c.petit), c.position); continue; }
    if (estHeure(c)) { if (c.taille === 4 && absolue(u32(c))) vue.setUint32(c.position, u32(c) + pas, c.petit); continue; }
    if (c.message !== 20) continue;
    if (c.champ === 0) lat = c;
    if (c.champ === 1) {
      const y = vue.getInt32(lat.position, lat.petit), x = vue.getInt32(c.position, c.petit);
      if (y === 0x7fffffff || x === 0x7fffffff) { o.set(vide(5, 4, c.petit), lat.position); o.set(vide(5, 4, c.petit), c.position); continue; }
      const p = marche({ lat: y * DEMI, lon: x * DEMI });
      vue.setInt32(lat.position, Math.round(p.lat / DEMI), lat.petit); vue.setInt32(c.position, Math.round(p.lon / DEMI), c.petit);
    }
    if (c.champ === 2 || c.champ === 78) {
      const large = c.taille === 4, v = large ? u32(c) : vue.getUint16(c.position, c.petit);
      if (v === (large ? 0xffffffff : 0xffff)) continue;
      monte ??= (ALTITUDE + 500) * 5 - v;
      if (large) vue.setUint32(c.position, v + monte, c.petit); else vue.setUint16(c.position, v + monte, c.petit);
    }
  }
  for (let d = 0; d + 14 <= o.length && o[d + 8] === 0x2e;) {
    if (o[d] >= 14) vue.setUint16(d + 12, crc(o, d, d + 12), true);
    const fin = d + o[d] + vue.getUint32(d + 4, true);
    vue.setUint16(fin, crc(o, d, fin), true);
    d = fin + 2;
  }
  return o;
}

/* ---------- TCX et GPX ---------- */
const NOMBRE = /^-?\d+(?:\.\d+)?$/, HEURE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/, MODELE = /^(?:Garmin |Polar |Suunto )?(?:Edge|Forerunner|fenix|EDGE|Ambit|M|Vantage)[ \w]{0,20}$/;
const NOEUDS = ['TrainingCenterDatabase', 'Activities', 'Activity', 'Lap', 'Track', 'Trackpoint', 'Position', 'HeartRateBpm', 'AverageHeartRateBpm', 'MaximumHeartRateBpm', 'Extensions', 'TPX', 'Creator', 'gpx', 'trk', 'trkseg', 'trkpt', 'extensions', 'TrackPointExtension'];
const FEUILLES = {
  TotalTimeSeconds: NOMBRE, DistanceMeters: NOMBRE, MaximumSpeed: NOMBRE, Value: NOMBRE, Cadence: NOMBRE, RunCadence: NOMBRE, Speed: NOMBRE, Watts: NOMBRE, hr: NOMBRE, cad: NOMBRE, atemp: NOMBRE, LatitudeDegrees: NOMBRE, LongitudeDegrees: NOMBRE,
  AltitudeMeters: NOMBRE, ele: NOMBRE, Time: HEURE, time: HEURE, Id: HEURE, Intensity: /^(?:Active|Resting)$/, TriggerMethod: /^(?:Manual|Distance|Location|Time|HeartRate)$/, SensorState: /^(?:Present|Absent)$/, type: /^[a-z_]{1,24}$/, Name: MODELE,
};
const ATTRIBUTS = /\s(?:xmlns(?::\w+)?|xsi:\w+|version|Sport|StartTime|CadenceSensor|lat|lon)\s*=\s*"[^"]*"|\screator="Garmin Connect"/g;
const nu = (nom) => nom.split(':').pop();

/** Relit un XML balise par balise. voir(chemin, balise, texte) décide de ce qui reste ; une balise inconnue part avec tout son contenu. */
function* jetons(xml) {
  const forme = /<(\/)?([A-Za-z_][\w.:-]*)([^<>]*?)(\/)?>([^<]*)/g;
  for (const m of xml.replace(/<!--[\s\S]*?-->|<\?[\s\S]*?\?>/g, '').replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, '').matchAll(forme)) yield { ferme: Boolean(m[1]), nom: m[2], attributs: m[3], seule: Boolean(m[4]), texte: m[5].trim() };
}

function anonymiserXml(xml) {
  const temps = /<(?:\w+:)?Time>([^<]+)|<time>([^<]+)/.exec(xml.replace(/<metadata>[\s\S]*?<\/metadata>/, '')), pas = Math.round((DEBUT - Date.parse(temps[1] || temps[2])) / 1000) * 1000;
  const heure = (t) => { const d = new Date(Date.parse(t) + pas).toISOString(); return /\.\d/.test(t) ? d : d.replace('.000Z', 'Z'); };
  const fin = (v) => Number(v.toFixed(8)), marche = marcheur((p) => ({ lat: fin(p.lat), lon: fin(p.lon) }));
  const sortie = ['<?xml version="1.0" encoding="UTF-8"?>\n'], pile = [];
  let saute = 0, monte = null, lat = null;
  for (const j of jetons(xml)) {
    const nom = nu(j.nom);
    if (saute) { if (!j.seule) saute += j.ferme ? -1 : 1; continue; }
    if (j.ferme) { pile.pop(); sortie.push(`</${j.nom}>${NOEUDS.includes(nom) ? '\n' : ''}`); continue; }
    const feuille = FEUILLES[nom], createur = nom === 'Name' && pile.at(-1) !== 'Creator';
    if ((!feuille && !NOEUDS.includes(nom)) || createur || (feuille && !feuille.test(j.texte))) { if (!j.seule) saute = 1; continue; }
    let attributs = (j.attributs.match(ATTRIBUTS) || []).join('').replace(/StartTime="([^"]+)"/, (_, t) => `StartTime="${heure(t)}"`), texte = feuille ? j.texte : '';
    if (nom === 'trkpt') {
      const p = marche({ lat: Number(/lat="([^"]+)"/.exec(attributs)[1]), lon: Number(/lon="([^"]+)"/.exec(attributs)[1]) });
      attributs = ` lat="${p.lat}" lon="${p.lon}"`;
    }
    if (nom === 'LatitudeDegrees') { lat = [Number(texte), sortie.length]; }
    if (nom === 'LongitudeDegrees') { const p = marche({ lat: lat[0], lon: Number(texte) }); texte = String(p.lon); sortie[lat[1]] = sortie[lat[1]].replace(/>[^<]*$/, `>${p.lat}`); }
    if (feuille === HEURE) texte = heure(texte);
    if (nom === 'AltitudeMeters' || nom === 'ele') { monte ??= Math.round((ALTITUDE - Number(texte)) * 5) / 5; texte = String(Number((Number(texte) + monte).toFixed(6))); }
    if (!j.seule) pile.push(nom);
    sortie.push(`<${j.nom}${attributs}${j.seule ? '/' : ''}>${texte}`);
  }
  return new TextEncoder().encode(sortie.join(''));
}

const estFit = (o) => o[8] === 0x2e && o[9] === 0x46 && o[10] === 0x49 && o[11] === 0x54;
export const anonymiser = (octets) => (estFit(octets) ? anonymiserFit(octets) : anonymiserXml(new TextDecoder().decode(octets).replace(/^\uFEFF/, '')));

/* ---------- La preuve ---------- */
/** Ce qui ne devrait pas se trouver dans un fichier publié : une liste de phrases, vide si tout va bien. Relit le fichier sans rien supposer
    de la façon dont il a été fait. */
export function restes(octets) {
  const trouves = new Set(), dire = (t) => trouves.add(t), borne = DEBUT + 86400000;
  const lieu = (lat, lon) => { if (haversine(DEPART, { lat, lon }) > 100000) dire('une position hors du point choisi en mer'); };
  const quand = (ms) => { if (!(ms >= DEBUT - 60000 && ms <= borne)) dire('une vraie date'); };
  if (estFit(octets)) {
    const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
    let lat = null;
    for (const c of champsFit(octets)) {
      if (!garde(c)) { if (vide(c.type, c.taille, c.petit).some((v, i) => octets[c.position + i] !== v)) dire(`le champ ${c.champ} du message ${c.message}`); continue; }
      if (estHeure(c)) { const v = vue.getUint32(c.position, c.petit); if (v >= DATE_MIN && v !== 0xffffffff) quand((v + EPOCH) * 1000); continue; }
      if (c.message !== 20) continue;
      const v = c.champ < 2 ? vue.getInt32(c.position, c.petit) : 0;
      if (c.champ === 0) lat = v;
      if (c.champ === 1 && (v !== 0x7fffffff || lat !== 0x7fffffff)) lieu(lat * DEMI, v * DEMI);
    }
    return [...trouves];
  }
  const xml = new TextDecoder().decode(octets);
  let lat = null;
  if (/<!--|<!\[CDATA/.test(xml)) dire('un commentaire');
  for (const j of jetons(xml)) {
    if (j.ferme) { if (j.texte) dire(`un texte après </${j.nom}>`); continue; }
    const nom = nu(j.nom), feuille = FEUILLES[nom];
    if (!feuille && (!NOEUDS.includes(nom) || j.texte)) dire(`la balise <${j.nom}>`);
    if (feuille && !feuille.test(j.texte)) dire(`le texte de <${j.nom}>`);
    if (j.attributs.replace(ATTRIBUTS, '').trim()) dire(`un attribut de <${j.nom}>`);
    if (feuille === HEURE) quand(Date.parse(j.texte));
    const depart = /StartTime="([^"]+)"/.exec(j.attributs)?.[1];
    if (depart) quand(Date.parse(depart));
    if (nom === 'trkpt') lieu(Number(/lat="([^"]+)"/.exec(j.attributs)?.[1]), Number(/lon="([^"]+)"/.exec(j.attributs)?.[1]));
    if (nom === 'LatitudeDegrees') lat = Number(j.texte);
    if (nom === 'LongitudeDegrees') lieu(lat, Number(j.texte));
  }
  return [...trouves];
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const [, , entree, sortie] = process.argv;
  if (!entree || !sortie) { console.error('Usage : node tools/montres/anonymiser.mjs entrée sortie.gz'); process.exit(2); }
  const propre = anonymiser(new Uint8Array(readFileSync(entree))), reste = restes(propre);
  if (reste.length) { console.error(`Refusé, il reste : ${reste.join(', ')}`); process.exit(1); }
  writeFileSync(sortie, gzipSync(propre, { level: 9 }));
  console.log(`${sortie} : ${propre.length} octets, position et identité retirées`);
}
