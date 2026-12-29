// Le refuge : une cave sous l'herbe, au bord de la place. Pendant une vague, tout le monde y court ; la porte se ferme, il ne reste que la lumière dessous.
import { mat4, BOIS, VIEUX } from "./choses.mjs"; import { doux } from "./prises.mjs";
// la même place que dans atelier/refuge.py. dans : de ses mesures à lui aux mètres du village
export const REFUGE = { x: -4.3, z: -4.9, y: 0.6, a: 0.06, porte: [0.56, 1.94] }; const FER = [0.34, 0.35, 0.38];
export const dansRefuge = (x, z) => { const { x: X, z: Z, a } = REFUGE; return [X + x * Math.cos(a) + z * Math.sin(a), Z - x * Math.sin(a) + z * Math.cos(a)]; };
// la butte, au-dessus du sol du refuge
const dome = (x, z) => { const k = 1 - (x / 2.32) ** 2 - ((z + 1.0) / 3.2) ** 2; return k > 0 ? 2.24 * Math.sqrt(k) : -0.45; }, bosses = (x, z) => 0.07 * Math.sin(x * 2.9 + z * 1.7) + 0.05 * Math.sin(z * 4.3 - x * 1.3 + 1);
// la même surface, en points du village : elle est jointe au sol (lieu.mjs) et porte donc la même herbe. Le premier rang descend derrière le mur
export function butte(nx = 22, nz = 14) {
  const P = [], N = [], I = [], y = (x, z) => { const d = dome(x, z); return d > 0 ? d + bosses(x, z) * Math.min(1, d) : d; };
  for (let j = -1; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = -2.55 + (5.1 * i) / nx, z = -1.0 + (3.5 * Math.max(j, 0)) / nz, [X, Z] = dansRefuge(x, z), e = 0.12, a = (y(x - e, z) - y(x + e, z)) / (2 * e), c = (y(x, z - e) - y(x, z + e)) / (2 * e), l = Math.hypot(a, 1, c), u = [a / l, 1 / l + 1.15, c / l], m = Math.hypot(...u), s = Math.sin(REFUGE.a), k = Math.cos(REFUGE.a); P.push(X, REFUGE.y + y(x, z) - (j < 0 ? (Math.abs(x) < 1.1 ? 0.24 : 1.1) : 0), Z); N.push((u[0] * k + u[2] * s) / m, u[1] / m, (u[2] * k - u[0] * s) / m); }
  for (let j = 0; j <= nz; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + nx + 1; I.push(a, b, b + 1, a, b + 1, a + 1); } return { P, N, I };
}
export function herbes() { const L = []; for (let i = 0; i < 96; i++) { const x = -2.2 + 4.4 * ((i * 0.618) % 1), z = -0.85 + 2.7 * ((i * 0.414 + 0.2) % 1), y = dome(x, z); if (y < 0.2 || Math.hypot(x - 1.05, z - 0.1) < 0.4) continue; const [X, Z] = dansRefuge(x, z); L.push([X, REFUGE.y + y - 0.05, Z, 0.5 + 0.35 * ((i * 0.27) % 1), i * 2.4, i % 9 === 4 ? 3 : i % 3 ? 0 : 1]); } return L; }
// la porte : des planches debout, deux traverses, deux pentures ; ses gonds sont à x = 0
export function piecesRefuge(f, n) { const l = REFUGE.porte[0] * 2 - 0.03, h = REFUGE.porte[1] - 0.10, k = 6; return { porte: n(1, () => { for (let i = 0; i < k; i++) f.barre([((i + 0.5) * l) / k, 0, 0], [((i + 0.5) * l) / k, h - (i % 2) * 0.012, 0], l / k - 0.012, 0.055, i % 3 ? VIEUX : BOIS, { haut: [0, 0, 1] }); for (const y of [0.34, h - 0.34]) f.barre([0.05, y, -0.05], [l - 0.05, y, -0.05], 0.13, 0.045, BOIS).barre([-0.02, y, -0.078], [l * 0.72, y, -0.078], 0.045, 0.014, FER, { mat: "uni", bout: FER }); f.barre([l - 0.12, 0.86, -0.075], [l - 0.12, 1.06, -0.075], 0.03, 0.03, FER, { mat: "uni", bout: FER }); })[0] }; }
export class Refuge {
  constructor(metiers, ch) { this.c = metiers.c; this.i = metiers.A.porte; this.ch = ch; this.k = 0; this.but = 0; this.dernier = 0; this.poser(0); }
  // k : 0 fermée, 1 ouverte vers le dehors
  poser(k) { this.k = k; const [x, z] = dansRefuge(0.015 - REFUGE.porte[0], -1.42); this.c.mettre(this.i, mat4(x, REFUGE.y + 0.085, z, REFUGE.a + 1.95 * doux(k))); }
  ouvrir(v) { this.but = v ? 1 : 0; }
  avance(dt) { if (this.k === this.but) return; const a = this.k; this.poser(this.but > a ? Math.min(1, a + dt / 0.7) : Math.max(0, a - dt / 0.5)); }
}
