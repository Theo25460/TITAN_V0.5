// Les vagues du lac : une image de 256 points qui se répète, calculée au chargement (rien à télécharger). Rouge et vert : la pente ; bleu : la hauteur.
// Une somme de vagues droites, plus nombreuses et plus hautes dans le sens du vent : de vraies crêtes allongées, pas des taches.
import * as T from "../../chapitre-1/lib/three.mjs"; import { hasard } from "./hasard.mjs";
export function ondes(n = 256) {
  const g = hasard(23), H = new Float32Array(n * n), X = new Float32Array(n * n), Y = new Float32Array(n * n), cx = new Float32Array(n), sx = new Float32Array(n);
  for (let i = 0; i < 46; i++) {
    const k = 3 + 30 * Math.pow(i / 45, 1.5), a = 1.15 + (g() + g() - 1) * 1.25, kx = Math.round(Math.cos(a) * k), ky = Math.round(Math.sin(a) * k), q = Math.hypot(kx, ky) || 1, A = (0.7 + 0.6 * g()) * Math.pow(q, -1.25), f = g() * 6.283, w = 6.28318 / n;
    for (let x = 0; x < n; x++) { cx[x] = Math.cos(kx * x * w + f); sx[x] = Math.sin(kx * x * w + f); }
    for (let y = 0, o = 0; y < n; y++) { const c = Math.cos(ky * y * w), s = Math.sin(ky * y * w); for (let x = 0; x < n; x++, o++) { const C = cx[x] * c - sx[x] * s, S = sx[x] * c + cx[x] * s; H[o] += A * C; X[o] -= A * kx * S; Y[o] -= A * ky * S; } }
  }
  const ecart = (v) => Math.sqrt(v.reduce((s, x) => s + x * x, 0) / v.length), e = Math.max(ecart(X), ecart(Y)) * 3, h = ecart(H) * 3, d = new Uint8Array(n * n * 4), b = (x) => Math.round(127.5 + 127.5 * Math.max(-1, Math.min(1, x)));
  for (let o = 0; o < n * n; o++) { d[o * 4] = b(X[o] / e); d[o * 4 + 1] = b(Y[o] / e); d[o * 4 + 2] = b(H[o] / h); d[o * 4 + 3] = 255; }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.anisotropy = 4; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
