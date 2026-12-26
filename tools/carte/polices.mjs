/* N4 : les lettres de la carte dans l'application. MapLibre y dessine le texte avec des images de lettres (SDF, 24 points), rangées par
   tranches de 256 caractères ; le site n'en a pas besoin. Elles viennent de la police déjà livrée (Archivo, licence OFL), par calcul : ni
   navigateur, ni outil de plus. Une tranche sans lettre existe aussi, vide : sans réponse, MapLibre garderait tous les noms du morceau. */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const POLICE = 'Archivo';
const FICHIER = new URL('../../mobile/assets/fonts/TitanText-Medium.ttf', import.meta.url);
/** À augmenter quand le calcul change : le dossier change alors de nom, et l'ancien reste lisible. */
const RECETTE = 1;
const TAILLE = 24, BORD = 3, RAYON = 8, SEUIL = .25, LIGNE = 26;

/* ---------- Lire la police ---------- */
export function lirePolice(b) {
  const T = Object.fromEntries(Array.from({ length: b.readUInt16BE(4) }, (_, i) => [b.toString('latin1', 12 + i * 16, 16 + i * 16), b.readUInt32BE(20 + i * 16)]));
  const em = b.readUInt16BE(T.head + 18), long = b.readInt16BE(T.head + 50) === 1, mesures = b.readUInt16BE(T.hhea + 34);
  const ou = (g) => T.glyf + (long ? b.readUInt32BE(T.loca + g * 4) : b.readUInt16BE(T.loca + g * 2) * 2);
  const avance = (g) => b.readUInt16BE(T.hmtx + Math.min(g, mesures - 1) * 4);
  /** Les contours d'une lettre : des suites de points { x, y, sur }, en unités de la police. */
  function contours(g, profondeur = 0) {
    let p = ou(g); if (ou(g + 1) === p || profondeur > 5) return [];
    const n = b.readInt16BE(p); p += 10;
    if (n < 0) {
      const out = [];
      for (let plus = true; plus;) {
        const f = b.readUInt16BE(p), sous = b.readUInt16BE(p + 2); p += 4;
        if (!(f & 2)) throw new Error('lettre composée par points : non prévu');
        const [dx, dy] = f & 1 ? [b.readInt16BE(p), b.readInt16BE(p + 2)] : [b.readInt8(p), b.readInt8(p + 1)]; p += f & 1 ? 4 : 2;
        const q = () => { const v = b.readInt16BE(p) / 16384; p += 2; return v; };
        let [xx, xy, yx, yy] = [1, 0, 0, 1];
        if (f & 8) xx = yy = q(); else if (f & 64) { xx = q(); yy = q(); } else if (f & 128) { xx = q(); xy = q(); yx = q(); yy = q(); }
        for (const c of contours(sous, profondeur + 1)) out.push(c.map((v) => ({ x: v.x * xx + v.y * yx + dx, y: v.x * xy + v.y * yy + dy, sur: v.sur })));
        plus = Boolean(f & 32);
      }
      return out;
    }
    const fins = Array.from({ length: n }, (_, i) => b.readUInt16BE(p + i * 2)); p += n * 2; p += 2 + b.readUInt16BE(p);
    const total = (fins.at(-1) ?? -1) + 1, drapeaux = [];
    while (drapeaux.length < total) { const f = b[p++]; drapeaux.push(f); if (f & 8) for (let k = b[p++]; k > 0; k--) drapeaux.push(f); }
    const axe = (court, meme) => { let v = 0; return drapeaux.map((f) => { if (f & court) v += f & meme ? b[p++] : -b[p++]; else if (!(f & meme)) { v += b.readInt16BE(p); p += 2; } return v; }); };
    const xs = axe(2, 16), ys = axe(4, 32), pts = drapeaux.map((f, i) => ({ x: xs[i], y: ys[i], sur: Boolean(f & 1) }));
    return fins.map((fin, i) => pts.slice(i ? fins[i - 1] + 1 : 0, fin + 1));
  }
  /** Le numéro de lettre de chaque caractère. */
  const lettres = new Map();
  for (let i = 0; i < b.readUInt16BE(T.cmap + 2); i++) {
    const t = T.cmap + b.readUInt32BE(T.cmap + 8 + i * 8), format = b.readUInt16BE(t);
    if (format === 12) for (let k = 0; k < b.readUInt32BE(t + 12); k++) { const q = t + 16 + k * 12, a = b.readUInt32BE(q); for (let c = a; c <= b.readUInt32BE(q + 4); c++) lettres.set(c, b.readUInt32BE(q + 8) + c - a); }
    if (format !== 4) continue;
    const n = b.readUInt16BE(t + 6) / 2, fin = t + 14, debut = fin + n * 2 + 2, ecart = debut + n * 2, saut = ecart + n * 2;
    for (let k = 0; k < n; k++) for (let c = b.readUInt16BE(debut + k * 2); c <= b.readUInt16BE(fin + k * 2) && c < 0xffff; c++) {
      const s = b.readUInt16BE(saut + k * 2), brut = s ? b.readUInt16BE(saut + k * 2 + s + (c - b.readUInt16BE(debut + k * 2)) * 2) : c, g = brut || !s ? (brut + b.readUInt16BE(ecart + k * 2)) & 0xffff : 0;
      if (g) lettres.set(c, g);
    }
  }
  return { em, avance, contours, lettres };
}

/* ---------- Dessiner une lettre ---------- */
/** Les contours, en points d'écran, coupés en petits traits droits. */
function traits(contours, k) {
  const out = [];
  for (const brut of contours) {
    if (brut.length < 2) continue;
    const c = [];
    brut.forEach((p, i) => { const s = brut[(i + 1) % brut.length]; c.push(p); if (!p.sur && !s.sur) c.push({ x: (p.x + s.x) / 2, y: (p.y + s.y) / 2, sur: true }); });
    const d = c.findIndex((p) => p.sur), tour = [...c.slice(d), ...c.slice(0, d), c[d]].map((p) => ({ x: p.x * k, y: p.y * k, sur: p.sur }));
    let a = tour[0];
    for (let i = 1; i < tour.length; i++) {
      if (tour[i].sur) { out.push([a.x, a.y, tour[i].x, tour[i].y]); a = tour[i]; continue; }
      const m = tour[i], z = tour[++i]; let x = a.x, y = a.y;
      for (let j = 1; j <= 8; j++) { const t = j / 8, u = 1 - t, nx = u * u * a.x + 2 * u * t * m.x + t * t * z.x, ny = u * u * a.y + 2 * u * t * m.y + t * t * z.y; out.push([x, y, nx, ny]); x = nx; y = ny; }
      a = z;
    }
  }
  return out;
}
/** Une lettre comme MapLibre l'attend : l'image des distances au contour, sa place et son avance. */
export function lettre(contours, avance, em) {
  const k = TAILLE / em, t = traits(contours, k);
  if (!t.length) return { width: 0, height: 0, left: 0, top: 0, advance: Math.round(avance * k), bitmap: null };
  const xs = t.flatMap(([a, , c]) => [a, c]), ys = t.flatMap(([, b, , d]) => [b, d]);
  const left = Math.floor(Math.min(...xs)), haut = Math.ceil(Math.max(...ys)), width = Math.ceil(Math.max(...xs)) - left, height = haut - Math.floor(Math.min(...ys)), W = width + BORD * 2, H = height + BORD * 2, bitmap = Buffer.alloc(W * H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = left - BORD + i + .5, y = haut + BORD - j - .5; let d2 = Infinity, tours = 0;
    for (const [x1, y1, x2, y2] of t) {
      const dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, u = l ? Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / l)) : 0, ex = x - x1 - u * dx, ey = y - y1 - u * dy;
      d2 = Math.min(d2, ex * ex + ey * ey);
      if ((y1 <= y) !== (y2 <= y) && x < x1 + (y - y1) / dy * dx) tours += y2 > y1 ? 1 : -1;
    }
    bitmap[j * W + i] = Math.max(0, Math.min(255, Math.round(255 - 255 * ((tours ? -1 : 1) * Math.sqrt(d2) / RAYON + SEUIL))));
  }
  return { width, height, left, top: haut - LIGNE, advance: Math.round(avance * k), bitmap };
}

/* ---------- Écrire une tranche (protobuf) ---------- */
const entier = (n) => { const o = []; do { o.push(n > 127 ? n & 127 | 128 : n); n = Math.floor(n / 128); } while (n); return Buffer.from(o); };
const nombre = (champ, v) => Buffer.concat([entier(champ << 3), entier(v)]), signe = (champ, v) => nombre(champ, v < 0 ? -v * 2 - 1 : v * 2);
const octets = (champ, b) => Buffer.concat([entier(champ << 3 | 2), entier(b.length), b]);
export function tranche(nom, debut, lettres) {
  const corps = lettres.map(([id, l]) => octets(3, Buffer.concat([nombre(1, id), ...(l.bitmap ? [octets(2, l.bitmap)] : []), nombre(3, l.width), nombre(4, l.height), signe(5, l.left), signe(6, l.top), nombre(7, l.advance)])));
  return octets(1, Buffer.concat([octets(1, Buffer.from(nom)), octets(2, Buffer.from(`${debut}-${debut + 255}`)), ...corps]));
}

/** Le triangle des sommets n'est pas dans la police : il est dessiné ici. */
const TRIANGLE = [0x25b2, (em) => ({ contours: [[[.08, 0], [.4, .6], [.72, 0]].map(([x, y]) => ({ x: x * em, y: y * em, sur: true }))], avance: .8 * em })];

/** Toutes les tranches : [nom de fichier, contenu]. */
export function polices(police = readFileSync(FICHIER)) {
  const p = lirePolice(police), par = Array.from({ length: 256 }, () => []);
  for (const [c, g] of p.lettres) if (c >= 32 && c < 65536) par[c >> 8].push([c, lettre(p.contours(g), p.avance(g), p.em)]);
  if (!p.lettres.has(TRIANGLE[0])) { const d = TRIANGLE[1](p.em); par[TRIANGLE[0] >> 8].push([TRIANGLE[0], lettre(d.contours, d.avance, p.em)]); }
  return par.map((l, i) => [`${POLICE}/${i * 256}-${i * 256 + 255}.pbf`, tranche(POLICE, i * 256, l.sort((a, b) => a[0] - b[0]))]);
}
/** Le nom du dossier vient du contenu : une même police garde le même dossier d'une carte à l'autre. */
export const dossierPolices = (police = readFileSync(FICHIER)) => `polices-${createHash('sha256').update(`${RECETTE}`).update(police).digest('hex').slice(0, 8)}`;
export function ecrirePolices(sortie) {
  const dossier = dossierPolices(), ou = path.join(sortie, dossier, POLICE); mkdirSync(ou, { recursive: true });
  for (const [nom, contenu] of polices()) writeFileSync(path.join(sortie, dossier, nom), contenu);
  return dossier;
}
