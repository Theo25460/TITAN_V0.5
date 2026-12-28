/* Copie exacte de tools/grand-jeu/son/synthese.mjs (branche claude/grand-jeu-son), sauf cette ligne. */
/* Le grand jeu, le son : la petite boîte à outils qui fabrique et mesure des sons par le calcul. Aucune dépendance, aucun enregistrement.
   Un son est un Float32Array mono à HZ échantillons par seconde. Le hasard est toujours semé : la même recette rend toujours le même son. */

export const HZ = 32000;
const TAU = Math.PI * 2;
export const ech = (s) => Math.round(s * HZ);
export const db = (x) => 10 ** (x / 20);
export const enDb = (x) => 20 * Math.log10(Math.max(x, 1e-9));

/** Un hasard semé, entre 0 et 1. */
export function hasard(graine) {
  let a = graine >>> 0;
  const r = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.entre = (min, max) => min + (max - min) * r();
  r.bruit = () => r() * 2 - 1;
  return r;
}

export const vide = (s) => new Float32Array(ech(s));
export function bruit(s, r) {
  const x = vide(s);
  for (let i = 0; i < x.length; i++) x[i] = r.bruit();
  return x;
}
/** Applique f(échantillon, instant en secondes, rang) et rend un nouveau son. */
export const passe = (x, f) => x.map((v, i) => f(v, i / HZ, i));
export function melange(...pistes) {
  const y = new Float32Array(Math.max(...pistes.map(([x]) => x.length)));
  for (const [x, gain] of pistes) for (let i = 0; i < x.length; i++) y[i] += x[i] * gain;
  return y;
}
/** Pose un petit son dans un grand. boucle : ce qui dépasse la fin revient au début. */
export function poser(dans, son, a, gain = 1, boucle = false) {
  const d = ech(a);
  for (let i = 0; i < son.length; i++) {
    const j = boucle ? (d + i) % dans.length : d + i;
    if (j >= dans.length) break;
    dans[j] += son[i] * gain;
  }
}

/** Une courbe douce entre 0 et 1 qui revient exactement à son départ après « s » secondes. */
export function vague(s, r, harmoniques = 5) {
  const h = Array.from({ length: harmoniques }, (_, k) => [k + 1, r() * TAU, 1 / Math.sqrt(k + 1)]);
  const brut = (t) => h.reduce((v, [k, p, a]) => v + a * Math.sin((TAU * k * t) / s + p), 0);
  let min = Infinity, max = -Infinity;
  for (let i = 0; i < 2000; i++) { const v = brut((i / 2000) * s); min = Math.min(min, v); max = Math.max(max, v); }
  return (t) => Math.min(1, Math.max(0, (brut(t) - min) / (max - min)));
}
export const rampe = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * (3 - 2 * x); };

/** Filtre à variable d'état : la coupure peut bouger à chaque instant. type : bas, haut ou bande. */
export function filtre(x, type, coupure, q = 0.707) {
  const y = new Float32Array(x.length), f = typeof coupure === "function" ? coupure : () => coupure;
  let e1 = 0, e2 = 0;
  for (let i = 0; i < x.length; i++) {
    const g = Math.tan((Math.PI * Math.min(f(i / HZ), HZ * 0.45)) / HZ), k = 1 / q, a1 = 1 / (1 + g * (g + k));
    const v3 = x[i] - e2, v1 = a1 * e1 + a1 * g * v3, v2 = e2 + g * v1;
    e1 = 2 * v1 - e1; e2 = 2 * v2 - e2;
    y[i] = type === "bas" ? v2 : type === "bande" ? v1 * k : x[i] - k * v1 - v2;
  }
  return y;
}

/** Des matières qui sonnent : [fréquence, force, durée d'extinction à -60 dB]. */
export function modes(s, liste, attaque = 0.0008) {
  const y = vide(s);
  for (const [f, force, t60] of liste) {
    if (f > HZ * 0.45) continue;
    const k = Math.log(1000) / t60;
    for (let i = 0; i < y.length; i++) { const t = i / HZ; y[i] += force * Math.min(1, t / attaque) * Math.exp(-k * t) * Math.sin(TAU * f * t); }
  }
  return y;
}
/** Un éclat de bruit qui s'éteint, filtré autour d'une hauteur. */
export function eclat(s, f, q, t60, r) {
  const k = Math.log(1000) / t60;
  return filtre(passe(bruit(s, r), (v, t) => v * Math.exp(-k * t)), "bande", f, q);
}

/** Une réverbération : huit retards croisés, les aigus s'éteignent d'abord. */
export function salle(x, { t60 = 1.2, clarte = 0.5, taille = 1, part = 0.25 } = {}) {
  const longs = [887, 1021, 1153, 1301, 1439, 1583, 1741, 1907].map((n) => Math.round(n * taille)), lignes = longs.map((n) => new Float32Array(n)), bas = new Float32Array(8);
  const gains = longs.map((n) => 10 ** ((-3 * n) / (t60 * HZ))), y = new Float32Array(x.length), sorties = new Float32Array(8);
  for (let i = 0; i < x.length; i++) {
    let somme = 0;
    for (let l = 0; l < 8; l++) { bas[l] += (lignes[l][i % longs[l]] - bas[l]) * (0.15 + 0.8 * clarte); sorties[l] = bas[l]; somme += bas[l]; }
    let mouille = 0;
    for (let l = 0; l < 8; l++) { lignes[l][i % longs[l]] = x[i] + (sorties[l] - somme / 4) * gains[l]; mouille += sorties[l] * (l % 2 ? -1 : 1); }
    y[i] = x[i] * (1 - part) + mouille * part * 0.5;
  }
  return y;
}

/** Rend une boucle sans couture : deux tours calculés, le second gardé. Entrées et mouvements reviennent à leur départ, donc la sortie aussi. */
export function boucle(entree, traiter) {
  const deux = new Float32Array(entree.length * 2);
  deux.set(entree); deux.set(entree, entree.length);
  return traiter(deux).slice(entree.length);
}

/** Fond d'entrée et de sortie, pour un son qui ne tourne pas. */
export const bords = (x, entree = 0.002, sortie = 0.08) => passe(x, (v, t) => v * Math.min(1, t / entree) * Math.min(1, Math.max(0, x.length / HZ - 1 / HZ - t) / sortie));

/** Adoucit les seules crêtes qui dépassent « plafond » : gain baissé autour d'elles, sans écrêter. tourne : la fin et le début se suivent. */
export function limiter(x, plafond, tourne = false) {
  const n = x.length, garde = ech(0.004), y = new Float32Array(n), besoin = new Float32Array(n).fill(1);
  const a = (i) => (tourne ? ((i % n) + n) % n : Math.min(n - 1, Math.max(0, i)));
  for (let i = 0; i < n; i++) if (Math.abs(x[i]) > plafond) for (let j = -2 * garde; j <= 2 * garde; j++) { const k = a(i + j); besoin[k] = Math.min(besoin[k], plafond / Math.abs(x[i])); }
  let somme = 0;
  for (let j = -garde; j <= garde; j++) somme += besoin[a(j)];
  for (let i = 0; i < n; i++) { y[i] = x[i] * (somme / (2 * garde + 1)); somme += besoin[a(i + garde + 1)] - besoin[a(i - garde)]; }
  return y;
}

/* ---- Mesures ---- */

/** Pondération K de la norme ITU-R BS.1770, recalculée pour n'importe quelle cadence. */
function pondererK(x, hz) {
  const biquad = (e, [b0, b1, b2, a1, a2]) => { let x1 = 0, x2 = 0, y1 = 0, y2 = 0; return Float64Array.from(e, (v) => { const y = b0 * v + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = v; y2 = y1; y1 = y; return y; }); };
  let K = Math.tan((Math.PI * 1681.974450955533) / hz), Q = 0.7071752369554196;
  const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const aigu = biquad(x, [(Vh + (Vb * K) / Q + K * K) / a0, (2 * (K * K - Vh)) / a0, (Vh - (Vb * K) / Q + K * K) / a0, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]);
  K = Math.tan((Math.PI * 38.13547087602444) / hz); Q = 0.5003270373238773; a0 = 1 + K / Q + K * K;
  return biquad(aigu, [1, -2, 1, (2 * (K * K - 1)) / a0, (1 - K / Q + K * K) / a0]);
}
/** Niveau perçu, en LUFS : { moyen, fort }. fort : le moment le plus fort, sur 400 millisecondes. */
export function niveau(x, hz = HZ) {
  const k = pondererK(x, hz), bloc = Math.round(hz * 0.4), pas = Math.round(hz * 0.1), forces = [];
  if (k.length < bloc) { const long = new Float32Array(bloc); long.set(x); return niveau(long, hz); }
  for (let d = 0; d + bloc <= k.length; d += pas) { let e = 0; for (let i = d; i < d + bloc; i++) e += k[i] * k[i]; forces.push(e / bloc); }
  const lufs = (e) => -0.691 + 10 * Math.log10(Math.max(e, 1e-12)), moy = (l) => l.reduce((s, v) => s + v, 0) / Math.max(1, l.length);
  const gardes = forces.filter((e) => lufs(e) > -70), seuil = lufs(moy(gardes)) - 10;
  return { moyen: lufs(moy(gardes.filter((e) => lufs(e) > seuil))), fort: lufs(Math.max(...forces)) };
}
/** Crête vraie, en dB : quatre points calculés entre deux échantillons. */
export function crete(x) {
  let max = 0;
  const T = 12, noyaux = [0, 0.25, 0.5, 0.75].map((d) => Array.from({ length: 2 * T }, (_, j) => { const u = j - T + 1 - d; return (Math.abs(u) < 1e-9 ? 1 : Math.sin(Math.PI * u) / (Math.PI * u)) * (0.5 + 0.5 * Math.cos((Math.PI * u) / (T + 1))); }));
  for (let i = 0; i < x.length; i++) {
    if (Math.abs(x[i]) < max * 0.5) continue;
    for (const n of noyaux) { let v = 0; for (let j = 0; j < 2 * T; j++) v += n[j] * (x[i + j - T + 1] || 0); max = Math.max(max, Math.abs(v)); }
  }
  return enDb(max);
}
/** Ce qu'un petit haut-parleur de téléphone laisse passer : presque rien sous 400 Hz, peu au-dessus de 10 kHz. */
export const telephone = (x) => filtre(filtre(filtre(x, "haut", 420, 0.54), "haut", 420, 1.31), "bas", 10000);

/** Le même son au niveau voulu, sans crête trop haute. { vise: LUFS, sur: "moyen" | "fort", plafond: dB, tourne } */
export function regler(x, { vise, sur, plafond = -4, tourne = false }) {
  let y = x;
  for (let i = 0; i < 6; i++) {
    const g = db(vise - niveau(y)[sur]);
    y = limiter(passe(y, (v) => v * g), db(plafond), tourne);
  }
  return y;
}
