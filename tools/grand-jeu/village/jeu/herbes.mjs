// Les touffes : où elles poussent, et pourquoi. L'herbe est haute là où personne ne passe : au bord des chemins, contre les pierres et les pieds, en bouquets dans le pré. Ailleurs elle est rase, et c'est le sol qui la montre.
import { hasard } from "./lieu.mjs";
const ZONE = [-25, -34, 25, 38];
// carte : la carte du sol, lue point par point (r chemin, g terre, b feuilles)
export function lecteur(image, R) { const l = image.width, h = image.height / 2, c = new OffscreenCanvas(l, image.height).getContext("2d", { willReadFrequently: true }); c.drawImage(image, 0, 0); const d = c.getImageData(0, 0, l, h).data; return (x, z) => { const i = Math.floor(((x - R.x) / R.z) * l), j = Math.floor(((z - R.y) / R.w) * h); if (i < 0 || j < 0 || i >= l || j >= h) return [0, 0, 0]; const k = (j * l + i) * 4; return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255]; }; }
const taches = (g, n = 64) => { const v = Array.from({ length: n * n }, () => g()), s = (t) => t * t * (3 - 2 * t); return (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = s(x - i), b = s(z - j), q = (p, r) => v[(((r % n) + n) % n) * n + (((p % n) + n) % n)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
// Ce que le décor pose au sol, lu dans le modèle lui-même : 2, quelque chose est là ; 1, quelque chose est enterré là (une dalle sous le chemin) ; 0, rien. L'herbe pousse autour, jamais au travers.
export function occuper(mailles, R, haut) {
  const P = 0.125, l = Math.ceil(R.z / P), h = Math.ceil(R.w / P), d = new Uint8Array(l * h), p = [0, 1, 2].map(() => [0, 0, 0]);
  for (const o of mailles) { o.updateWorldMatrix(true, false); const e = o.matrixWorld.elements, a = o.geometry.attributes.position, I = o.geometry.index, n = I.count;
    const Q = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i); for (let k = 0; k < 3; k++) Q[i * 3 + k] = e[k] * x + e[k + 4] * y + e[k + 8] * z + e[k + 12]; }
    for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) { const j = I.getX(i + k) * 3; p[k][0] = Q[j]; p[k][1] = Q[j + 1]; p[k][2] = Q[j + 2]; } const [A, B, C] = p, s0 = haut(A[0], A[2]); if (Math.min(A[1], B[1], C[1]) > s0 + 0.8) continue;
      const m = Math.min(60, 1 + Math.ceil(Math.max(Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]), Math.hypot(C[0] - A[0], C[1] - A[1], C[2] - A[2]), Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2])) / 0.1));
      for (let u = 0; u <= m; u++) for (let v = 0; v <= m - u; v++) { const s = u / m, t = v / m, q = 1 - s - t, x = A[0] * q + B[0] * s + C[0] * t, z = A[2] * q + B[2] * s + C[2] * t, c = Math.floor((x - R.x) / P), r = Math.floor((z - R.y) / P); if (c < 0 || r < 0 || c >= l || r >= h) continue; const y = A[1] * q + B[1] * s + C[1] * t - haut(x, z); if (y > 0.4) continue; const w = y > 0.05 ? 2 : 1, g = r * l + c; if (w > d[g]) d[g] = w; } } }
  // à combien de mètres est la chose posée la plus proche ; négatif : on est dessus
  const pres = (x, z) => { const c = Math.floor((x - R.x) / P), r = Math.floor((z - R.y) / P); let m = 9; for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const a = c + i, b = r + j; if (a >= 0 && b >= 0 && a < l && b < h && d[b * l + a] === 2) m = Math.min(m, Math.hypot(i, j)); } return m === 9 ? 9 : m < 0.5 ? -1 : (m - 0.7) * P; };
  const marquer = (x, z, r) => { for (let b = Math.floor((z - r - R.y) / P); b <= (z + r - R.y) / P; b++) for (let a = Math.floor((x - r - R.x) / P); a <= (x + r - R.x) / P; a++) if (a >= 0 && b >= 0 && a < l && b < h && Math.hypot(R.x + (a + 0.5) * P - x, R.y + (b + 0.5) * P - z) <= r) d[b * l + a] = 2; };
  return { pres, marquer, l, h, d };
}
// rend [x, y, z, taille, tour, genre, sec] ; genre : 0 et 1 basse, 2 haute, 3 à épis. pres(x, z) : à combien de mètres est la chose posée la plus proche
export function semer({ lire, haut, libre, pres, rive, eau }) {
  const g = hasard(91), t1 = taches(g), t2 = taches(g), L = []; const mettre = (x, z, s, k, sec) => L.push([x, haut(x, z) - 0.02, z, s, g() * 6.283, k, sec]);
  const [x0, z0, x1, z1] = ZONE, P = 0.25; for (let z = z0; z < z1; z += P) for (let x = x0; x < x1; x += P) {
    const X = x + (g() - 0.5) * 0.3, Z = z + (g() - 0.5) * 0.3, [r, te, fe] = lire(X, Z), nu = Math.max(r, te), h = g(); if (nu > 0.52 || (Math.abs(X + 4.6) < 3.3 && Math.abs(Z + 18.23) < 2.25)) continue; const d = pres(X, Z); if (d < 0) continue;
    const m = t1(X * 0.42, Z * 0.42) * 0.65 + t2(X * 1.1, Z * 1.1) * 0.35, sec = Math.min(1, Math.max(0, (t2(X * 0.31 + 9, Z * 0.31) - 0.48) * 3.2)), place = Math.hypot(X, Z) < 9; let p = 0, s = 0.5, k = g() < 0.5 ? 0 : 1;
    if (d < 0.34) { p = 0.72; s = 0.66 + 0.5 * g(); if (g() < 0.25) k = 2; }                                            // contre une chose posée, au pied d'un arbre : on ne marche pas là
    else if (nu > 0.05) { p = 0.60 * Math.min(1, m * 1.8); s = 0.50 + 0.34 * g(); }                                      // le bord du chemin
    else if (m > 0.60 && !place) { p = Math.min(0.85, (m - 0.60) * 8); s = 0.46 + 0.34 * g() + (m - 0.60) * 1.2; if (m > 0.70 && g() < 0.34) k = g() < 0.3 ? 3 : 2; }   // un bouquet
    else { p = 0.022; s = 0.40 + 0.22 * g(); }                                                                       // ailleurs, l'herbe est rase
    if (h < p && haut(X, Z) > eau + 0.12 && libre(X, Z)) mettre(X, Z, s, k, sec);
  }
  return L;
}
