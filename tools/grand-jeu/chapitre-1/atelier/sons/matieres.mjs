/* Chapitre 1, le son : les matières qui manquaient à synthese.mjs (copie exacte de la boîte à outils de la première palette). L'eau est faite de bulles, la
   vallée d'une réponse calculée, le bois et le fer de frottements qui collent et lâchent. Aucun enregistrement, aucune dépendance. */
import { HZ, ech, vide, bruit, passe, filtre, modes, rampe, hasard } from "./synthese.mjs";

const TAU = Math.PI * 2;
export const midi = (n) => 440 * 2 ** ((n - 69) / 12);
/** Une bosse douce : 0 en « a », 1 en « haut », 0 en « b ». */
export const bosse = (t, a, haut, b) => rampe(t, a, haut) * (1 - rampe(t, haut, b));

/* ---- L'espace ---- */

function fourier(re, im, sens) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let l = 2; l <= n; l <<= 1) {
    const m = l >> 1, c = Float64Array.from({ length: m }, (_, k) => Math.cos((TAU * k) / l)), s = Float64Array.from({ length: m }, (_, k) => sens * Math.sin((TAU * k) / l));
    for (let d = 0; d < n; d += l) for (let k = 0; k < m; k++) {
      const a = d + k, b = a + m, x = re[b] * c[k] - im[b] * s[k], y = re[b] * s[k] + im[b] * c[k];
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
  }
}
/** Deux sons réels convolués d'un coup : l'un dans la partie réelle, l'autre dans l'imaginaire. */
function convoluer(x, h) {
  let n = 1; while (n < x.length + h.length) n <<= 1;
  const a = new Float64Array(n), b = new Float64Array(n), c = new Float64Array(n), d = new Float64Array(n);
  a.set(x); b.set(h); fourier(a, b, -1);
  for (let i = 0; i < n; i++) { const j = (n - i) % n, xr = (a[i] + a[j]) / 2, xi = (b[i] - b[j]) / 2, hr = (b[i] + b[j]) / 2, hi = (a[j] - a[i]) / 2; c[i] = xr * hr - xi * hi; d[i] = xr * hi + xi * hr; }
  fourier(c, d, 1);
  return c.map((v) => v / n);
}
/** La réponse d'un lieu : une traîne de bruit par bandes, les aigus meurent d'abord, puis les échos que renvoie la montagne.
    echos : [retard en s, force, coupure en Hz, étalement en s]. Une force de 1 rend, dans sa bande, autant d'énergie que le son direct.
    traine : la force de la traîne seule. */
export function lieu(graine, { t60 = 2.4, clair = 0.35, retard = 0.02, monte = 0.05, traine = 1, echos = [] } = {}) {
  const r = hasard(graine), s = Math.min(3.2, Math.max(t60, ...echos.map(([a, , , e]) => a + e * 3)) + 0.05), h = vide(s);
  const ajouter = (y, large, g) => { const k = (g * Math.sqrt(large / (HZ / 2))) / (Math.sqrt(y.reduce((v, w) => v + w * w, 0)) || 1); for (let i = 0; i < h.length; i++) h[i] += y[i] * k; };
  for (const [bas, haut, duree, g] of [[90, 350, 1.1, 0.9], [350, 1100, 1, 1], [1100, 3000, clair * 1.7, 0.85], [3000, 8000, clair, 0.6]]) {
    const k = Math.log(1000) / (t60 * duree);
    ajouter(passe(filtre(filtre(bruit(s, r), "haut", bas), "bas", haut), (v, t) => (t > retard ? v * Math.exp(-k * (t - retard)) * Math.min(1, (t - retard) / monte) : 0)), haut - bas, g * traine);
  }
  for (const [a, force, coupure, etale] of echos) ajouter(filtre(filtre(passe(bruit(s, r), (v, t) => v * Math.exp(-(((t - a) / etale) ** 2)) * (t > a - etale * 1.2 ? 1 : 0)), "bas", coupure, 0.6), "haut", 110), coupure, force);
  return h;
}
/** Le son dans son lieu. sec et part : force du son direct et de la réponse. tourne : ce qui dépasse la fin revient au début. */
export function dansLieu(x, h, { sec = 1, part = 0.3, tourne = false } = {}) {
  const c = convoluer(x, h), y = passe(x, (v) => v * sec);
  for (let i = 0; i < x.length + h.length - 1; i++) { if (i < y.length) y[i] += c[i] * part; else if (tourne) y[i % y.length] += c[i] * part; }
  return y;
}

/* ---- L'eau ---- */

/** Une bulle qui chante (formules de van den Doel) : son rayon, en millimètres, donne la hauteur et la durée ; elle monte en s'éteignant.
    Les grosses, près de la surface, s'éteignent plus vite que la formule. */
export function bulle(y, a, mm, force, monte = 0.1, tourne = false) {
  const R = mm / 1000, f = 3 / R, d = (0.13 / R + 0.0072 * R ** -1.5) * (1 + mm / 14), n = Math.min(ech(6.9 / d), ech(1.2)), debut = Math.round(a * HZ), att = Math.max(8, (HZ / f) * (mm > 8 ? 1.6 : 0.33));
  if (f > HZ * 0.42) return;
  let p = 0;
  const k = Math.exp(-d / HZ); let e = force;
  for (let i = 0; i < n; i++) {
    p += (TAU * Math.min(HZ * 0.42, f * (1 + monte * Math.min(5, d * (i / HZ))))) / HZ; e *= k;
    let j = debut + i; if (j < 0) continue;
    if (j >= y.length) { if (!tourne) return; j %= y.length; }
    y[j] += e * Math.sin(p) * Math.min(1, i / att);
  }
}
/** Un ruissellement : beaucoup de bulles, tirées selon une densité qui bouge. rayon : [petit, gros] en mm ; loi > 1 favorise les petites. */
export function nuee(y, r, { de, a, combien, rayon: [rm, rM], loi = 1.6, densite = () => 1, force = () => 1, monte = [0, 0.18], tourne = false }) {
  for (let i = 0, essais = 0; i < combien && essais < combien * 40; essais++) {
    const t = r.entre(de, a);
    if (r() > densite(t)) continue;
    const u = r() ** loi, mm = rm * (rM / rm) ** u;
    bulle(y, t, mm, force(t) * (0.25 + 0.75 * r() ** 2) * (mm / rM) ** 0.45, r.entre(...monte), tourne);
    i++;
  }
}

/* ---- Le frottement, le bois, le fer ---- */

/** Une matière qui colle puis lâche : une suite de petits chocs irréguliers dans des résonances [fréquence, finesse, force]. */
export function frotte(s, r, cadence, force, resonances, { desordre = 0.12, souffle = 0.25 } = {}) {
  const x = vide(s);
  for (let t = r.entre(0, 0.004); t < s;) {
    const g = force(t) * r.entre(0.55, 1), d = ech(t);
    if (g > 0.001) { x[d] += g; for (let i = 1; i < 26 && d + i < x.length; i++) x[d + i] += g * souffle * r.bruit() * (1 - i / 26); }
    t += (1 / Math.max(4, cadence(t))) * (1 + desordre * r.bruit());
  }
  const y = vide(s);
  for (const [f, q, g] of resonances) { const b = filtre(x, "bande", f, q); for (let i = 0; i < y.length; i++) y[i] += b[i] * g * Math.sqrt(q); }
  return y;
}
/** Des grains : sable, braises, brindilles. Chacun est un petit choc de bruit résonnant. */
export function grains(y, r, { de, a, combien, hauteur: [fm, fM], q = 1.4, eteint = [0.002, 0.012], densite = () => 1, force = () => 1, rare = 2.5, tourne = false }) {
  for (let i = 0, essais = 0; i < combien && essais < combien * 40; essais++) {
    const t = r.entre(de, a);
    if (r() > densite(t)) continue;
    const f = fm * (fM / fm) ** r(), te = r.entre(...eteint), n = ech(te * 1.3), g = force(t) * (0.12 + 0.88 * r() ** rare), k = 6.9 / te / HZ, w = TAU * f / HZ, l = w / q;
    let e1 = 0, e2 = 0;
    for (let j = 0; j < n; j++) { // un résonateur court, frappé par du bruit
      const v = r.bruit() * Math.exp(-k * j); e1 += w * (v - e2) - l * e1; e2 += w * e1;
      let c = ech(t) + j; if (c >= y.length) { if (!tourne) break; c %= y.length; }
      if (c >= 0) y[c] += g * e1 * Math.min(1, (n - j) / 12);
    }
    i++;
  }
}
/** Une planche libre aux deux bouts : les rapports de ses vibrations sont ceux d'une poutre. */
export const poutre = (s, f, eteint, dur = 1) => modes(s, [[1, 1, 1], [2.757, 0.8, 0.62], [5.404, 0.55 * dur, 0.4], [8.933, 0.36 * dur, 0.26], [13.34, 0.2 * dur, 0.16]].map(([k, g, t]) => [f * k, g, eteint * t]), 0.0007);
/** Un choc sourd dont la hauteur tombe : le poids d'un corps qui touche le sol. */
export function chute(s, haut, bas, vite, eteint, dur = 1.5) {
  let p = 0;
  return passe(vide(s), (_, t) => { p += (TAU * (bas + (haut - bas) * Math.exp(-t * vite))) / HZ; return Math.tanh(dur * Math.sin(p) * Math.exp((-6.9 * t) / eteint)) * Math.min(1, t / 0.0015); });
}

/* ---- La musique ---- */

/** Une corde pincée au doigt : l'onde fait des allers et retours dans la corde et perd ses aigus à chaque passage (Karplus et Strong). */
export function pincee(note, s, r, { doux = 1500, place = 0.22, t60 = 3.2 } = {}) {
  const f = midi(note), terne = Math.max(0.08, 0.5 * Math.min(1, 220 / f)), tour = HZ / f, retard = terne / (1 - terne), N = Math.floor(tour - retard - 0.3), reste = tour - retard - N, c = (1 - reste) / (1 + reste);
  const ligne = new Float32Array(N), g = 10 ** (-3 / (t60 * f)), y = vide(s);
  let n = filtre(filtre(bruit((N * 3) / HZ + 0.001, r), "bas", doux, 0.6), "bas", doux * 1.8, 0.6).slice(N, 2 * N);
  const moy = n.reduce((a, b) => a + b, 0) / N, peigne = Math.max(1, Math.round(N * place));
  n = n.map((v) => v - moy);
  let e = 0; for (let i = 0; i < N; i++) { ligne[i] = n[i] - n[(i + peigne) % N]; e += ligne[i] ** 2; }
  e = Math.sqrt(e / N) || 1; for (let i = 0; i < N; i++) ligne[i] /= e;
  let bas = 0, px = 0, py = 0;
  for (let i = 0; i < y.length; i++) {
    const v = ligne[i % N]; y[i] = v;
    bas = v * (1 - terne) + bas * terne; const u = bas * g, z = c * u + px - c * py; px = u; py = z; ligne[i % N] = z;
  }
  // Le corps en bois de l'instrument, et le doigt qui quitte la corde.
  const caisse = [[112, 5, 0.5], [218, 6, 0.55], [405, 5, 0.35], [720, 4, 0.2]].map(([q, k, a]) => filtre(y, "bande", q, k).map((v) => v * a));
  return passe(y, (v, t, i) => (v * 0.62 + caisse.reduce((a, b) => a + b[i], 0)) * Math.min(1, t / 0.003) * 0.42);
}
/** Une lame de bois frappée avec une mailloche de laine. */
export const lame = (note, s, r, eteint = 1.1) => {
  const f = midi(note), y = modes(s, [[1, 1, eteint], [1.0015, 0.3, eteint * 1.2], [3.93, 0.16, eteint * 0.3], [9.4, 0.04, eteint * 0.12]].map(([k, g, t]) => [f * k, g, t]), 0.005), m = filtre(passe(bruit(0.06, r), (v, t) => v * Math.exp(-t * 130)), "bas", 420);
  for (let i = 0; i < m.length; i++) y[i] += m[i] * 1.1;
  return y;
};
