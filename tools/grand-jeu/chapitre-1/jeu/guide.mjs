// Par où passer, à pied : une petite grille du lieu et le chemin le plus court vers la chose à faire.
// Le repère se pose sur le prochain endroit que l'on rejoint tout droit : on ne pousse jamais contre un mur, ni dans l'eau à côté du ponton.
const PAS = 0.35, X0 = -23, Z0 = -9.6, NX = 121, NZ = 118, CAR = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];
export class Guide {
  constructor(lieu) { this.l = lieu; this.f = new Uint8Array(NX * NZ); this.d = new Float32Array(NX * NZ); this.sol = null; this.but = null; }
  case(x, z) { const i = Math.round((x - X0) / PAS), j = Math.round((z - Z0) / PAS); return i < 0 || j < 0 || i >= NX || j >= NZ ? -1 : j * NX + i; }
  lieuDe(c) { return [X0 + (c % NX) * PAS, Z0 + Math.floor(c / NX) * PAS]; }
  // 0 : on ne passe pas ; 1 : la terre, l'eau basse ; 2 : le ponton, dont on ne descend que par le bout côté rive
  dessiner() {
    const l = this.l, D = l.d, P = D.ponton, r = 0.30; this.sol = `${!!l.troubouche}${!!l.cheminOuvert}${l.devant ?? ""}`; this.but = null;
    for (let c = 0; c < NX * NZ; c++) {
      const [x, z] = this.lieuDe(c); let f = 1; if (x < -22.8 || x > 18.8 || z < -9.3 || z > P.z1 - 0.35) f = 0;
      else if (Math.abs(x - P.x) < 0.64 && z > P.z0 + 0.1) f = !l.troubouche && z > P.trou[0] - 0.3 ? 0 : z > P.z0 + 1 ? 2 : 1;
      else if (l.sol(x, z) < l.eau - 0.10) f = 0;
      if (f === 1 && !l.cheminOuvert && x < (l.devant ?? -10.2) + 0.1 && z < 11.3 && z > 1.4) f = 0;
      if (f === 1) for (const [a, b, w] of D.ronds) if (Math.hypot(x - a, z - b) < w + r) { f = 0; break; }
      if (f === 1) for (const [a, b, e, h, w] of D.segments) { const vx = e - a, vz = h - b, t = Math.max(0, Math.min(1, ((x - a) * vx + (z - b) * vz) / (vx * vx + vz * vz))); if (Math.hypot(x - a - t * vx, z - b - t * vz) < w + r) { f = 0; break; } }
      this.f[c] = f;
    }
  }
  viser(p, pres) {
    const { d, f } = this; this.but = p.clone(); d.fill(1e9); const file = []; for (let c = 0; c < NX * NZ; c++) if (f[c]) { const [x, z] = this.lieuDe(c); if (Math.hypot(x - p.x, z - p.z) < pres * 0.8) { d[c] = 0; file.push(c); } }
    for (let n = 0; n < file.length; n++) { const c = file[n], i = c % NX, j = (c - i) / NX; for (const [a, b, k] of CAR) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const q = v * NX + u; if (f[q] && (f[q] + f[c] !== 3 || a === 0) && d[c] + k < d[q] - 1e-4) { d[q] = d[c] + k; file.push(q); } } }
  }
  droit(x, z, u, v) { const L = Math.hypot(u - x, v - z), n = Math.ceil(L / 0.16); let av = 0; for (let i = 1; i <= n; i++) { if ((i / n) * L < 0.2) continue; const X = x + ((u - x) * i) / n, c = this.case(X, z + ((v - z) * i) / n), f = c < 0 ? 0 : this.f[c]; if (!f || (av && av !== f && Math.abs(X + 3) > 0.45)) return false; av = f; } return true; }
  // le prochain point à rejoindre depuis P ; null : le but lui-même est droit devant
  suivant(P, p, pres) {
    const l = this.l; if (this.sol !== `${!!l.troubouche}${!!l.cheminOuvert}${l.devant ?? ""}`) this.dessiner(); if (!this.but || Math.hypot(this.but.x - p.x, this.but.z - p.z) > 0.3) this.viser(p, pres);
    const { d } = this; let c = -1, m = 1e8; const b = Math.abs(P.x + 3) < 0.7 && P.z > l.d.ponton.z0 + 1.2; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const q = this.case(P.x + i * PAS, P.z + j * PAS); if (q < 0 || !this.f[q] || d[q] > 1e8 || (this.f[q] === 2) !== b) continue; const k = Math.hypot(i, j) * 4 + d[q] * 0.01; if (k < m) { m = k; c = q; } }
    if (c < 0) return null; let bon = c; const ici = this.case(P.x, P.z), [x0, z0] = ici >= 0 && this.f[ici] ? [P.x, P.z] : this.lieuDe(c);   // collé à une limite : on regarde depuis le premier endroit libre, sinon l'anneau reste à ses pieds
    for (let n = 0; n < 90 && d[c] > 0; n++) { const i = c % NX, j = (c - i) / NX; let q = c; for (const [a, e] of CAR) { const u = i + a, v = j + e; if (u < 0 || v < 0 || u >= NX || v >= NZ) continue; const g = v * NX + u; if (this.f[g] && (this.f[g] + this.f[c] !== 3 || a === 0) && d[g] < d[q]) q = g; } if (q === c) break; c = q; const [x, z] = this.lieuDe(c); if (this.droit(x0, z0, x, z)) bon = c; else if (n > 6) break; }
    if (d[bon] === 0) return null; return this.lieuDe(bon);
  }
}
