// Le soir d'une vague : la lumière baisse, les couleurs pâlissent, le brouillard monte du lac et des bois. Tout se règle avec un seul nombre, de 0 (le jour) à 1 (le village est entouré).
import * as T from "../../chapitre-1/lib/three.mjs"; import { U } from "./lumiere.mjs";
const V3 = (...a) => new T.Vector3(...a), NUIT = { uSolC: V3(0.30, 0.43, 0.72), uCielH: V3(0.11, 0.175, 0.33), uCielB: V3(0.05, 0.065, 0.10), uAir: V3(0.10, 0.15, 0.24), uJour: V3(0.085, 0.13, 0.22), uFeuC: V3(2.6, 0.95, 0.20) }, JOUR = Object.fromEntries(Object.keys(NUIT).map((k) => [k, U[k].value.clone()]));
const doux = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export class Soir {
  constructor() { this.k = 0; this.lampes = []; }
  // les lampes du village : place et force ; elles s'allument quand le jour tombe
  poser(L_) { this.lampes = L_.map(([x, y, z, f = 1]) => ({ x, y, z, f, vie: 1 })); this.regler(this.k); }
  regler(k) {
    this.k = k; const n = doux(0, 0.75, k), f = doux(0.1, 1, k); for (const [u, v] of Object.entries(NUIT)) U[u].value.lerpVectors(JOUR[u], v, n);
    U.uFeuC.value.multiplyScalar(this.feu ?? 1);                                  // feu : le feu de la place baisse pendant la vague
    U.uBrume.value.set(1.5 + 0.9 * f, 0.62, 2.1 - 1.32 * f, k > 0 ? doux(0, 0.35, k) : 0); U.uBrumeC.value.set(0.62 - 0.50 * n, 0.70 - 0.53 * n, 0.80 - 0.54 * n);
    this.lampes.forEach((l, i) => U.uLampes.value[i]?.set(l.x, l.y, l.z, l.f * l.vie * doux(0.04, 0.55, k) * 1.8));
  }
  // le faisceau i part de P et vise le point C
  phare(P, C, force, ouverture = 0.055, i = 0) { U.uPhare.value[i].set(P.x, P.y, P.z, force); const d = V3(C.x - P.x, C.y - P.y, C.z - P.z).normalize(); U.uPhareD.value[i].set(d.x, d.y, d.z, Math.cos(ouverture)); }
}
