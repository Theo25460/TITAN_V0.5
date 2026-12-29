// L'étalonnage du village : une table de 32 x 32 x 32 couleurs, calculée au chargement. La lumière brute entre, la couleur de l'écran sort.
// Un seul endroit règle donc toute l'image : la courbe, les ombres froides, les lumières chaudes, le jaune-vert retenu. Le soir garde les couleurs déjà validées.
import * as T from "../../chapitre-1/lib/three.mjs";
export const N = 32; const borne = (x) => Math.min(1, Math.max(0, x)), doux = (a, b, x) => { const t = borne((x - a) / (b - a)); return t * t * (3 - 2 * t); }, lum = (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b, film = (c) => (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14), ecran = (c) => borne(c) ** (1 / 2.2);
// le soir : la courbe d'origine, inchangée
export function soir(r, g, b) { const E = 0.86; r *= E; g *= E; b *= E; const l = lum(r, g, b); return [r, g, b].map((c) => ecran(film(Math.max(0, l + (c - l) * 1.1)))); }
export function jour(r, g, b) {
  const E = 0.90; r *= E; g *= E; b *= E; const l = lum(r, g, b) + 1e-6, f = film(l) / l; let c = [r, g, b].map((x) => 0.62 * film(x) + 0.38 * Math.min(1, x * f));                  // la courbe garde la teinte dans les lumières fortes au lieu de la jaunir
  c = c.map(ecran); const y = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
  const o = 1 - doux(0.02, 0.46, y), h = doux(0.36, 0.84, y); c = [c[0] * (1 - 0.055 * o + 0.055 * h), c[1] * (1 - 0.006 * o + 0.012 * h), c[2] * (1 + 0.075 * o - 0.085 * h) + 0.010 * o];   // ombres froides, lumières chaudes
  const mx = Math.max(...c), mn = Math.min(...c), s = mx - mn; if (s > 1e-4) {                    // le jaune-vert : ramené vers l'olive, un peu moins vif ; les autres teintes gardent leur force
    const t = ((mx === c[0] ? (c[1] - c[2]) / s : mx === c[1] ? 2 + (c[2] - c[0]) / s : 4 + (c[0] - c[1]) / s) * 60 + 360) % 360, k = doux(44, 62, t) * (1 - doux(92, 120, t)), v = 1.07 - 0.20 * k, m = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; c = c.map((x) => m + (x - m) * v); c[0] += 0.012 * k * s; }
  return c.map((x) => { x = borne(x); x += 0.10 * (x * x * (3 - 2 * x) - x); return x + 0.055 * x * (1 - x) ** 3 * 4; });
}
export class Palette {
  constructor(uTable) {
    const n = N ** 3 * 4; this.a = new Uint8Array(n); this.b = new Uint8Array(n); this.d = new Uint8Array(n); let i = 0; const inv = (k) => { const e = k / (N - 1), q = Math.min(e * e, 0.9995); return q / (1 - q); };
    for (let z = 0; z < N; z++) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++, i += 4) { const c = [inv(x), inv(y), inv(z)]; jour(...c).forEach((v, k) => (this.a[i + k] = Math.round(255 * borne(v)))); soir(...c).forEach((v, k) => (this.b[i + k] = Math.round(255 * borne(v)))); this.a[i + 3] = this.b[i + 3] = 255; }
    this.d.set(this.a); const t = (this.t = new T.DataTexture(this.d, N, N)); t.isDataTexture = false; t.isData3DTexture = true; t.image.depth = N; t.wrapR = T.ClampToEdgeWrapping; t.minFilter = t.magFilter = T.LinearFilter; t.generateMipmaps = false; t.unpackAlignment = 1; t.needsUpdate = true; this.k = 0; uTable.value = t;      // la classe des images en volume n'est pas dans le three.js réduit : on la fabrique
  }
  // 0 : le jour ; 1 : le soir
  regler(k) { if (Math.abs(k - this.k) < 0.004 && k !== 0 && k !== 1) return; if (k === this.k) return; this.k = k; const { a, b, d } = this, w = Math.round(k * 256); for (let i = 0; i < d.length; i++) d[i] = a[i] + (((b[i] - a[i]) * w) >> 8); this.t.needsUpdate = true; }
}
