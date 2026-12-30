// l'abri : la toile est basse, mais on passe dessous. Son milieu, son angle ; dans = de ses mesures à lui aux mètres du village
export const ABRI = { x: -10.8, z: -8.8, a: 0.16 }; export const dans = (x, z, { x: X, z: Z, a } = ABRI) => [X + x * Math.cos(a) + z * Math.sin(a), Z - x * Math.sin(a) + z * Math.cos(a)];
// Où l'on marche : une grille d'un demi-mètre, lue dans les vraies formes du décor. On suit de préférence les chemins de terre.
// Une personne a une largeur : le milieu de son corps reste à MARGE de ce qui est fermé, et à MARGE des pierres du feu (FEU, leur vrai bord). Là où c'est trop étroit, on passe au milieu
export const MARGE = 0.31, FEU = 0.87;
// là où la grille est trop grosse pour voir le milieu d'un passage étroit, le vrai bord de ce qui ferme la case : son milieu, puis x0, x1, z0, z1
const BORDS = [
  [9.25, -24.25, 9, 9.3, -24.5, -24], [10.25, -23.75, 9.91, 10.5, -24, -23.5], [10.25, -23.25, 9.91, 10.5, -23.5, -23],                        // l'entrée de l'enclos : le portillon ouvert, l'abreuvoir
  [-5.75, -9.75, -6, -5.5, -9.7, -9.5], [-6.25, -9.75, -6.5, -6, -9.7, -9.5], [-6.75, -9.75, -7, -6.5, -9.7, -9.5],                            // les gerbes, face à la tanière
  [-8.75, 3.25, -9, -8.5, 3.4, 3.5],                                                                                                                 // une lanterne de l'auberge
  [-12.25, -11.25, -12.5, -12.32, -11.5, -11.14, 1], [-12.25, -11.75, -12.5, -12.36, -11.75, -11.5, 1], [-12.75, -10.75, -13, -12.78, -11, -10.64, 1], [-12.75, -9.75, -13, -12.9, -9.82, -9.5, 1], [-12.25, -8.75, -12.25, -12.08, -8.8, -8.5, 1],     // sous l'abri, ce qui dépasse dans une case ouverte (1)
  [6.25, -32.25, 6.31, 6.44, -32.07, -31.95, 2],                                                                                                      // le pieu que l'on taille devant les remparts (2 : les gens n'y passent pas, les monstres si)
  [-2.25, -14.75, -2.5, -2.43, -14.86, -14.5], [-1.75, -14.75, -1.91, -1.66, -14.68, -14.5], [-1.25, -15.75, -1.42, -1.19, -16, -15.71],     // au bout du potager
];
// devant la scène, une fois la ruine déblayée : entre les bancs et les planches, 1,28 m
const SCENE = [[-6.75, -0.75, -7, -6.86, -0.56, -0.5], [-7.25, -0.75, -7.5, -7, -0.82, -0.5], [-6.75, -1.75, -6.93, -6.5, -2, -1.79], [-6.25, -1.75, -6.5, -6, -2, -1.74], [-5.75, -1.75, -6, -5.5, -2, -1.7], [-5.25, -1.75, -5.5, -5.29, -2, -1.68]];
export class Chemins {
  constructor(d, haut) {
    this.d = d; this.haut = haut; const n = d.nx * d.nz, g = (this.g = new Uint8Array(n)); let k = 0; for (const r of d.m) { const q = Math.floor(r / 3); g.fill(r % 3, k, k + q); k += q; }
    this.ronds = []; this.rond(0, 0, FEU, 1.05);                                    // personne ne marche dans le feu
    for (let x = -1.6; x <= 1.5; x += 0.2) for (let z = -3; z <= -0.3; z += 0.2) { if (x < -0.9 && z < -2.2) continue; /* le coin où sont les caisses */ const [X, Z] = dans(x, z); g[Math.floor((Z - d.z0) / d.pas) * d.nx + Math.floor((X - d.x0) / d.pas)] = 0; }
    this.plus = new Uint8Array(n); this.murs = {};
    this.bords = new Map(BORDS.map(([x, z, ...q]) => [this.k(x, z), q])); this.pris = new Uint8Array(n); this.prix = new Float32Array(n); this.c = new Float32Array(n); this.v = new Int32Array(n); this.t = new Int32Array(n); this.tour = 0;
  }
  k(x, z) { return Math.floor((z - this.d.z0) / this.d.pas) * this.d.nx + Math.floor((x - this.d.x0) / this.d.pas); }
  // une case s'ouvre ou se ferme : ce que coûtent ses voisines est à recompter
  change(k) { const { prix } = this, nx = this.d.nx; for (const q of [k, k - 1, k + 1, k - nx, k + nx]) if (q >= 0 && q < prix.length) prix[q] = 0; }
  X(i) { return this.d.x0 + (i + 0.5) * this.d.pas; } Z(j) { return this.d.z0 + (j + 0.5) * this.d.pas; }
  // ce que ferme un bâtiment, au niveau où il est ; pendant un chantier, l'ancien et le nouveau
  batir(n, ...niveaux) { this.prix.fill(0); const q = niveaux.flatMap((k) => this.d.sites[n]?.[k] || []); for (const [L, v] of [[this.murs[n] || [], -1], [q, 1]]) for (let i = 0; i < L.length; i += 2) for (let k = 0; k < L[i + 1]; k++) this.plus[L[i] + k] += v; this.murs[n] = q; if (n === "scene") for (const [x, z, ...b] of SCENE) if (niveaux.every((k) => k > 0)) this.bords.set(this.k(x, z), b); else this.bords.delete(this.k(x, z)); }
  // des cases prises pour un temps : un tas de pierres, un établi
  bloquer([x0, z0, x1, z1], v) { const d = this.d, m = 0.17, i0 = Math.floor((x0 - m - d.x0) / d.pas), i1 = Math.floor((x1 + m - d.x0) / d.pas), j0 = Math.floor((z0 - m - d.z0) / d.pas), j1 = Math.floor((z1 + m - d.z0) / d.pas); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.change(j * d.nx + i, this.pris[j * d.nx + i] += v); }
  // la hauteur sous les pieds : le sol, ou les planches du ponton
  sol(x, z) { const p = this.d.pont, h = this.haut(x, z); return x > p[0] - 0.2 && x < p[1] + 0.2 && z > p[2] && z < p[3] + 0.6 ? Math.max(h, p[4]) : h; }
  libre(i, j) { const { nx, nz } = this.d; return i >= 0 && j >= 0 && i < nx && j < nz && this.g[j * nx + i] < 2 && !this.plus[j * nx + i] && !this.pris[j * nx + i]; }
  ferme(x, z) { return !this.libre(Math.floor((x - this.d.x0) / this.d.pas), Math.floor((z - this.d.z0) / this.d.pas)); }
  // un rond dont on connaît le vrai bord r : le feu, le banc de l'arbre à souvenirs (jeu/souvenirs.mjs). Il ferme les cases dont le milieu est à moins de R ; les gens et les bêtes, eux, se mesurent au rond (3)
  rond(x, z, r, R) { this.ronds.push([x, z, r]); this.prix?.fill(0); const { nx, nz } = this.d; for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) if (Math.hypot(this.X(i) - x, this.Z(j) - z) < R) this.g[j * nx + i] = 3; }
  // la place autour d'un point : jusqu'au rond, ou jusqu'à la case fermée la plus proche ; MARGE quand il y en a assez. pousse : de quoi s'en écarter ; murs : faux pour ne compter que les ronds
  place(x, z, pousse = null, murs = true) {
    const { x0, z0, pas, nx } = this.d, i = Math.floor((x - x0) / pas), j = Math.floor((z - z0) / pas); let m = MARGE; for (const [a, b, r] of this.ronds) { const f = Math.hypot(x - a, z - b) || 1e-6, d = f - r; if (d >= MARGE) continue; m = Math.min(m, d); if (pousse) { pousse[0] += ((x - a) / f) * (MARGE - d); pousse[1] += ((z - b) / f) * (MARGE - d); } }
    if (murs) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const k = (j + b) * nx + i + a; const V = this.bords.get(k); if ((this.libre(i + a, j + b) && !V?.[4]) || this.g[k] === 3) continue; const X = x0 + (i + a) * pas, Z = z0 + (j + b) * pas, [p, q, r, s] = V || [X, X + pas, Z, Z + pas], dx = Math.max(p - x, 0) - Math.max(x - q, 0), dz = Math.max(r - z, 0) - Math.max(z - s, 0), d = Math.hypot(dx, dz); if (d >= MARGE) continue; m = Math.min(m, d); if (pousse && d > 1e-4) { pousse[0] -= (dx / d) * (MARGE - d); pousse[1] -= (dz / d) * (MARGE - d); } }
    return m;
  }
  // a-t-on la place d'aller tout droit ?
  large(a, b, m = MARGE, murs = true) { if (!murs && !this.vue(a, b)) return false; const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.12) || 1; for (let k = 0; k <= n; k++) if (this.place(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n, null, murs) < m - 0.005) return false; return true; }
  // un coin du chemin, écarté des murs autant qu'il le faut
  ecarter([x, z]) { for (let k = 0; k < 4; k++) { const q = [0, 0]; if (this.place(x, z, q) >= MARGE) break; if (this.ferme(x + q[0] * 0.6, z + q[1] * 0.6)) break; x += q[0] * 0.6; z += q[1] * 0.6; } return [x, z]; }
  // les cases où quelqu'un tient sans toucher un rond ; seuil : celle d'où l'on part, et où l'on arrive, quand la place elle-même est contre un mur
  aPart = (k) => this.ronds.every(([x, z, r]) => Math.hypot(this.X(k % this.d.nx) - x, this.Z((k / this.d.nx) | 0) - z) >= r + MARGE);
  seuil(x, z) { const c = this.case(x, z, this.aPart); return c ? c[1] * this.d.nx + c[0] : -1; }
  // le chemin, avec des gens debout pris pour des murs. Leurs carrés ne ferment ni le départ ni l'arrivée : sinon on partait de la case libre la plus proche, même de l'autre côté d'un banc
  // cerné par eux, il repart d'une case qu'il voit sans mur entre deux (vus)
  autour(a, b, B) { const { pris } = this, vus = this.voir(a), S = [...new Set([this.seuil(...a), this.seuil(...b)])].filter((k) => k >= 0), v = S.map((k) => pris[k]); for (const q of B) this.bloquer(q, 1); const w = S.map((k) => pris[k]); S.forEach((k, i) => this.change(k, (pris[k] = v[i]))); this.vus = vus; const R = this.marcher(a, b); this.vus = null; S.forEach((k, i) => this.change(k, (pris[k] = w[i]))); for (const q of B) this.bloquer(q, -1); /* les gens partis, il reste les murs : on s'en écarte encore */ for (let i = 0; i < R.length - 1; i++) R[i] = this.ecarter(R[i]); return R; }
  voir(a) { const { x0, z0, pas, nx, nz } = this.d, V = new Set(), i = Math.floor((a[0] - x0) / pas), j = Math.floor((a[1] - z0) / pas), m = Math.min(0.24, this.place(...a)); for (let q = Math.max(0, j - 4); q <= Math.min(nz - 1, j + 4); q++) for (let p = Math.max(0, i - 4); p <= Math.min(nx - 1, i + 4); p++) if (this.libre(p, q) && this.aPart(q * nx + p) && this.vue(a, [this.X(p), this.Z(q)]) && this.large(a, [this.X(p), this.Z(q)], m)) V.add(q * nx + p); return V; }
  // ce que coûte une case à quelqu'un qui a une largeur : le long d'un mur, on préfère s'éloigner ; entre deux murs, on ne passe que faute de mieux
  // retenu d'un chemin à l'autre (prix) : 0 à compter, -1 là où l'on ne passe pas
  cout(n, x, y) { return this.prix[n] || (this.prix[n] = this.aPart(n) && this.bords.get(n)?.[4] !== 2 ? this.serre(x, y) : -1); }
  serre(x, y) { const g = !this.libre(x - 1, y), d = !this.libre(x + 1, y), b = !this.libre(x, y - 1), h = !this.libre(x, y + 1); return (g && d) || (b && h) ? 12 : g || d || b || h ? 2.5 : 1; }
  // rien autour : deux personnes s'y croisent sans peine
  ouvert(x, z) { const k = this.k(x, z), nx = this.d.nx; return this.libre(k % nx, (k / nx) | 0) && this.cout(k, k % nx, (k / nx) | 0) === 1; }
  // la case libre la plus proche ; veut : seulement parmi celles-là
  case(x, z, veut = null) { const d = this.d, bon = (i, j) => this.libre(i, j) && (!veut || veut(j * d.nx + i)); let i = Math.floor((x - d.x0) / d.pas), j = Math.floor((z - d.z0) / d.pas); if (bon(i, j)) return [i, j]; for (let r = 1; r < 9; r++) { let m = null, md = 1e9; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.max(Math.abs(a), Math.abs(b)) === r && bon(i + a, j + b)) { const q = Math.hypot(this.X(i + a) - x, this.Z(j + b) - z); if (q < md) { md = q; m = [i + a, j + b]; } } if (m) return m; } return null; }
  vue(a, b) { const d = this.d.pas * 0.4, l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / d); for (let k = 0; k <= n; k++) { const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[1] + ((b[1] - a[1]) * k) / n; if (!this.libre(Math.floor((x - this.d.x0) / this.d.pas), Math.floor((z - this.d.z0) / this.d.pas))) return false; } return true; }
  // de A à B : une suite de points, sans les coudes inutiles ; les derniers pas vont droit à la place, même contre un banc
  // detail : le chemin case par case, de voisine en voisine : pour qui a buté sur un coin, aucun pas n’y touche un mur
  // corps : pour quelqu'un du village. Il lui faut sa largeur ; on ne longe un mur que si l'on ne peut pas faire autrement
  aller(ax, az, bx, bz, veut = null, detail = false, corps = false) {
    const nx = this.d.nx, hors = corps ? this.aPart : null; let vues = 0, coupe = false, B = this.case(bx, bz, hors); const A = this.case(ax, az, hors && veut ? (k) => hors(k) && veut(k) : veut || hors); if (!A || !B) return [[bx, bz]]; const t = ++this.tour; let but = B[1] * nx + B[0]; const dep = A[1] * nx + A[0], tas = [[0, dep]], c = this.c, v = this.v, T = this.t; c[dep] = 0; T[dep] = t; v[dep] = -1;
    const met = (q) => { let i = tas.push(q) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= q[0]) break; tas[i] = tas[p]; i = p; } tas[i] = q; }, prend = () => { const r = tas[0], q = tas.pop(); if (tas.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= tas.length) break; if (k + 1 < tas.length && tas[k + 1][0] < tas[k][0]) k++; if (tas[k][0] >= q[0]) break; tas[i] = tas[k]; i = k; } tas[i] = q; } return r; };
    while (tas.length) { const [, k] = prend(); if (k === but) break; vues++; const i = k % nx, j = (k / nx) | 0; for (const [a, b, l] of VOISINS) { const x = i + a, y = j + b; if (!this.libre(x, y) || (a && b && (!this.libre(i + a, j) || !this.libre(i, j + b)))) continue; const n = y * nx + x; const s = corps ? this.cout(n, x, y) : 1; if (s < 0) continue; const q = c[k] + l * (this.g[n] === 1 ? 1 : 1.55) * s; if (T[n] !== t || q < c[n] - 1e-4) { T[n] = t; c[n] = q; v[n] = k; met([q + Math.hypot(x - B[0], y - B[1]), n]); } } }
    // une poche fermée (entre le feu et un banc, par exemple) n'est pas un but, ni un départ : on prend la case d'à côté que l'on peut atteindre (coupe : les derniers pas passent par-dessus ce qui ferme)
    if (T[but] !== t) { if (vues < 40) { const Q = veut ? [[bx, bz]] : this.aller(ax, az, bx, bz, (k) => T[k] !== t && (!this.vus || this.vus.has(k)), detail, corps); if (corps && (veut || !this.vus)) Q.coupe = true; return Q; } B = this.case(bx, bz, (k) => T[k] === t); if (!B) return [[bx, bz]]; but = B[1] * nx + B[0]; coupe = true; }
    let L = []; for (let k = but; k >= 0; k = v[k]) L.push([this.X(k % nx), this.Z((k / nx) | 0)]); L.reverse(); if (corps) L = L.map((q) => this.ecarter(q)); /* parti d'un coin serré, il en sort par la case libre d'à côté, sans couper */ if (corps && L.length > 1 && !this.large([ax, az], L[1])) L.unshift([ax, az]); else L[0] = [ax, az];
    if (detail) return [...L, [bx, bz]]; const R = [L[0]]; let i = 0; while (i < L.length - 1) { let j = Math.min(L.length - 1, i + 9); while (j > i + 1 && !(corps ? this.large(R.at(-1), L[j]) : this.vue(R.at(-1), L[j]))) j--; R.push(L[j]); i = j; } /* à un pas de sa place, passer par le milieu de la dernière case est un détour */ if (corps && R.length > 1 && Math.hypot(R.at(-2)[0] - bx, R.at(-2)[1] - bz) < 1.3 && this.large(R.at(-2), [bx, bz])) R.pop(); R.push([bx, bz]); const Q = R.slice(1); Q.coupe = coupe; return Q;
  }
  // le chemin d'un habitant ou d'une bête
  marcher(a, b) { return this.aller(...a, ...b, null, false, true); }
}
const D = Math.SQRT2, VOISINS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, D], [1, -1, D], [-1, 1, D], [-1, -1, D]];
