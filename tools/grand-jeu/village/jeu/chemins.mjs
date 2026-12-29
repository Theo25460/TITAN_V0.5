// l'abri : la toile est basse, mais on passe dessous. Son milieu, son angle ; dans = de ses mesures à lui aux mètres du village
export const ABRI = { x: -10.8, z: -8.8, a: 0.16 }; export const dans = (x, z, { x: X, z: Z, a } = ABRI) => [X + x * Math.cos(a) + z * Math.sin(a), Z - x * Math.sin(a) + z * Math.cos(a)];
// Où l'on marche : une grille d'un demi-mètre, lue dans les vraies formes du décor. On suit de préférence les chemins de terre.
export class Chemins {
  constructor(d, haut) {
    this.d = d; this.haut = haut; const n = d.nx * d.nz, g = (this.g = new Uint8Array(n)); let k = 0; for (const r of d.m) { const q = Math.floor(r / 3); g.fill(r % 3, k, k + q); k += q; }
    for (let j = 0; j < d.nz; j++) for (let i = 0; i < d.nx; i++) if (Math.hypot(this.X(i), this.Z(j)) < 1.05) g[j * d.nx + i] = 2;                       // personne ne marche dans le feu
    for (let x = -1.6; x <= 1.5; x += 0.2) for (let z = -3; z <= -0.3; z += 0.2) { const [X, Z] = dans(x, z); g[Math.floor((Z - d.z0) / d.pas) * d.nx + Math.floor((X - d.x0) / d.pas)] = 0; }
    this.plus = new Uint8Array(n); this.murs = {};
    this.pris = new Uint8Array(n); this.c = new Float32Array(n); this.v = new Int32Array(n); this.t = new Int32Array(n); this.tour = 0;
  }
  X(i) { return this.d.x0 + (i + 0.5) * this.d.pas; } Z(j) { return this.d.z0 + (j + 0.5) * this.d.pas; }
  // ce que ferme un bâtiment, au niveau où il est ; pendant un chantier, l'ancien et le nouveau
  batir(n, ...niveaux) { const q = niveaux.flatMap((k) => this.d.sites[n]?.[k] || []); for (const [L, v] of [[this.murs[n] || [], -1], [q, 1]]) for (let i = 0; i < L.length; i += 2) for (let k = 0; k < L[i + 1]; k++) this.plus[L[i] + k] += v; this.murs[n] = q; }
  // des cases prises pour un temps : un tas de pierres, un établi
  bloquer([x0, z0, x1, z1], v) { const d = this.d, m = 0.17, i0 = Math.floor((x0 - m - d.x0) / d.pas), i1 = Math.floor((x1 + m - d.x0) / d.pas), j0 = Math.floor((z0 - m - d.z0) / d.pas), j1 = Math.floor((z1 + m - d.z0) / d.pas); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.pris[j * d.nx + i] += v; }
  // la hauteur sous les pieds : le sol, ou les planches du ponton
  sol(x, z) { const p = this.d.pont, h = this.haut(x, z); return x > p[0] - 0.2 && x < p[1] + 0.2 && z > p[2] && z < p[3] + 0.6 ? Math.max(h, p[4]) : h; }
  libre(i, j) { const { nx, nz } = this.d; return i >= 0 && j >= 0 && i < nx && j < nz && this.g[j * nx + i] < 2 && !this.plus[j * nx + i] && !this.pris[j * nx + i]; }
  ferme(x, z) { return !this.libre(Math.floor((x - this.d.x0) / this.d.pas), Math.floor((z - this.d.z0) / this.d.pas)); }
  case(x, z) { const d = this.d; let i = Math.floor((x - d.x0) / d.pas), j = Math.floor((z - d.z0) / d.pas); if (this.libre(i, j)) return [i, j]; for (let r = 1; r < 9; r++) { let m = null, md = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && this.libre(i + a, j + b)) { const q = Math.hypot(this.X(i + a) - x, this.Z(j + b) - z); if (q < md) { md = q; m = [i + a, j + b]; } } if (m) return m; } return null; }
  vue(a, b) { const d = this.d.pas * 0.4, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / d); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; if (!this.libre(Math.floor((x - this.d.x0) / this.d.pas), Math.floor((z - this.d.z0) / this.d.pas))) return false; } return true; }
  // de A à B : une suite de points, sans les coudes inutiles ; les derniers pas vont droit à la place, même contre un banc
  aller(ax, az, bx, bz, poche = false) {
    const A = this.case(ax, az), B = this.case(bx, bz), nx = this.d.nx; if (!A || !B) return [[bx, bz]]; const t = ++this.tour; let but = B[1] * nx + B[0]; const dep = A[1] * nx + A[0], tas = [[0, dep]], c = this.c, v = this.v, T = this.t; c[dep] = 0; T[dep] = t; v[dep] = -1;
    const met = (q) => { let i = tas.push(q) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= q[0]) break; tas[i] = tas[p]; i = p; } tas[i] = q; }, prend = () => { const r = tas[0], q = tas.pop(); if (tas.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= tas.length) break; if (k + 1 < tas.length && tas[k + 1][0] < tas[k][0]) k++; if (tas[k][0] >= q[0]) break; tas[i] = tas[k]; i = k; } tas[i] = q; } return r; };
    // on est dans une poche sans issue, entre un banc et le feu : les cases libres à deux pas servent aussi de départ, un peu plus chères
    if (poche) for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const i = A[0] + a, j = A[1] + b, n = j * nx + i, l = Math.hypot(a, b); if (!l || l > 3 || !this.libre(i, j)) continue; T[n] = t; v[n] = -1; c[n] = l * 4; met([c[n] + Math.hypot(i - B[0], j - B[1]), n]); }
    while (tas.length) { const [, k] = prend(); if (k === but) break; const i = k % nx, j = (k / nx) | 0; for (const [a, b, l] of VOISINS) { const x = i + a, y = j + b; if (!this.libre(x, y) || (a && b && (!this.libre(i + a, j) || !this.libre(i, j + b)))) continue; const n = y * nx + x, q = c[k] + l * (this.g[n] === 1 ? 1 : 1.55); if (T[n] !== t || q < c[n] - 1e-4) { T[n] = t; c[n] = q; v[n] = k; met([q + Math.hypot(x - B[0], y - B[1]), n]); } } }
    // et l'arrivée peut être dans la même poche : on va à la case la plus proche où l'on arrive, puis les derniers pas tout droit
    if (T[but] !== t) { let m = 9e9; for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const n = (B[1] + b) * nx + B[0] + a, l = Math.hypot(a, b); if (T[n] === t && l < m) { m = l; but = n; } } }
    if (T[but] !== t) return poche ? [[bx, bz]] : this.aller(ax, az, bx, bz, true); let L = []; for (let k = but; k >= 0; k = v[k]) L.push([this.X(k % nx), this.Z((k / nx) | 0)]); L.reverse(); if (Math.hypot(L[0][0] - ax, L[0][1] - az) < this.d.pas) L[0] = [ax, az]; else L.unshift([ax, az]);
    const R = [L[0]]; let i = 0; while (i < L.length - 1) { let j = Math.min(L.length - 1, i + 9); while (j > i + 1 && !this.vue(R.at(-1), L[j])) j--; R.push(L[j]); i = j; } R.push([bx, bz]); return R.slice(1);
  }
}
const D = Math.SQRT2, VOISINS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, D], [1, -1, D], [-1, 1, D], [-1, -1, D]];
