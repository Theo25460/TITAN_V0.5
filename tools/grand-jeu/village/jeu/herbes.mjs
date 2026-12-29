// Les touffes : où elles poussent, et pourquoi. L'herbe est haute là où personne ne passe : au bord des chemins, contre les pierres et les pieds, en bouquets dans le pré. Ailleurs elle est rase, et c'est le sol qui la montre.
import { hasard } from "./lieu.mjs";
// le coin travaillé d'abord : le puits, la charrette, un bout de chemin, un arbre, et un bout de rive. Ailleurs, rien n'est replanté pour l'instant
export const TEMOIN = [[1.2, -1, 14.8, 14.6], [1.6, 26.5, 12.4, 36]], dedans = (x, z) => TEMOIN.some(([a, b, c, d]) => x > a && x < c && z > b && z < d);
// carte : la carte du sol, lue point par point (r chemin, g terre, b feuilles)
export function lecteur(image, R) { const l = image.width, h = image.height / 2, c = new OffscreenCanvas(l, image.height).getContext("2d", { willReadFrequently: true }); c.drawImage(image, 0, 0); const d = c.getImageData(0, 0, l, h).data; return (x, z) => { const i = Math.floor(((x - R.x) / R.z) * l), j = Math.floor(((z - R.y) / R.w) * h); if (i < 0 || j < 0 || i >= l || j >= h) return [0, 0, 0]; const k = (j * l + i) * 4; return [d[k] / 255, d[k + 1] / 255, d[k + 2] / 255]; }; }
const taches = (g, n = 64) => { const v = Array.from({ length: n * n }, () => g()), s = (t) => t * t * (3 - 2 * t); return (x, z) => { const i = Math.floor(x), j = Math.floor(z), a = s(x - i), b = s(z - j), q = (p, r) => v[(((r % n) + n) % n) * n + (((p % n) + n) % n)]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
// rend [x, y, z, taille, tour, genre, sec] ; genre : 0 et 1 basse, 2 haute, 3 à épis. pres(x, z) : à combien de mètres est la chose posée la plus proche
export function semer({ lire, haut, libre, pres, rive, eau }) {
  const g = hasard(91), t1 = taches(g), t2 = taches(g), L = []; const mettre = (x, z, s, k, sec) => L.push([x, haut(x, z) - 0.02, z, s, g() * 6.283, k, sec]);
  for (const [x0, z0, x1, z1] of TEMOIN) for (let z = z0; z < z1; z += 0.20) for (let x = x0; x < x1; x += 0.20) {
    const X = x + (g() - 0.5) * 0.24, Z = z + (g() - 0.5) * 0.24, [r, te, fe] = lire(X, Z), nu = Math.max(r, te), y = haut(X, Z); if (nu > 0.52 || y < eau + 0.12 || !libre(X, Z)) continue;
    const m = t1(X * 0.42, Z * 0.42) * 0.65 + t2(X * 1.1, Z * 1.1) * 0.35, d = pres(X, Z), sec = Math.min(1, Math.max(0, (t2(X * 0.31 + 9, Z * 0.31) - 0.48) * 3.2)); let p = 0, s = 0.5, k = g() < 0.5 ? 0 : 1;
    if (d < 0) continue; if (d < 0.34) { p = 0.62; s = 0.62 + 0.5 * g(); if (g() < 0.22) k = 2; }                                           // contre une chose posée : on ne marche pas là
    else if (nu > 0.05) { p = 0.46 * Math.min(1, m * 1.7); s = 0.46 + 0.30 * g(); }                                      // le bord du chemin
    else if (m > 0.56) { p = Math.min(0.8, (m - 0.56) * 6); s = 0.50 + 0.40 * g() + (m - 0.56) * 1.2; if (m > 0.66 && g() < 0.4) k = g() < 0.35 ? 3 : 2; }   // un bouquet
    else { p = 0.09; s = 0.40 + 0.22 * g(); }
    if (g() < p) mettre(X, Z, s, k, sec);
  }
  return L;
}
