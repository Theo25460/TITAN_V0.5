// Ce que tiennent les mains : hache, marteau, balai, canne, seau, panier, poutre… Dessinés par le code, une seule matière.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modeles } from "./outils-gens.mjs";
const BOIS = [0.38, 0.30, 0.22], CLAIR = [0.50, 0.41, 0.31], FER = [0.30, 0.31, 0.34], PAILLE = [0.62, 0.52, 0.29], OSIER = [0.46, 0.35, 0.22], CORDE = [0.50, 0.40, 0.26], EAU = [0.10, 0.30, 0.36];
class Forme {
  constructor() { this.P = []; this.N = []; this.C = []; this.I = []; }
  pousse(g, c, m) { const b = this.P.length / 3, p = g.attributes.position, n = g.attributes.normal, v = new T.Vector3(), q = new T.Matrix3().getNormalMatrix(m); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); this.P.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(q).normalize(); this.N.push(v.x, v.y, v.z); this.C.push(...c); } if (g.index) for (const i of g.index.array) this.I.push(i + b); else for (let i = 0; i < p.count; i++) this.I.push(i + b); return this; }
  tige(a, b, r, c, r2 = r, n = 7) { const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), m = new T.Matrix4().compose(A.clone().add(B).multiplyScalar(0.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize()), new T.Vector3(1, 1, 1)); return this.pousse(new T.CylinderGeometry(r2, r, d.length(), n), c, m); }
  bloc(x, y, z, l, h, p, c, ry = 0) { return this.pousse(new T.BoxGeometry(l, h, p), c, new T.Matrix4().makeRotationY(ry).setPosition(x, y, z)); }
  geo() { const g = new T.BufferGeometry(); for (const [n, a] of [["position", this.P], ["normal", this.N], ["aTeinte", this.C]]) g.setAttribute(n, new T.Float32BufferAttribute(a, 3)); g.setIndex(this.I); return g; }
}
// y : le long du manche, vers le haut du poing. « deux » : l'axe va d'une main à l'autre
const MODELES = {
  hache: { deux: 1, f: (o) => o.tige([0, -0.16, 0], [0, 0.52, 0], 0.017, CLAIR).bloc(0.045, 0.47, 0, 0.15, 0.10, 0.032, FER).bloc(0.125, 0.47, 0, 0.04, 0.155, 0.016, [0.42, 0.44, 0.47]) },
  marteau: { f: (o) => o.tige([0, -0.10, 0], [0, 0.26, 0], 0.015, CLAIR).bloc(0, 0.27, 0, 0.055, 0.055, 0.15, FER) },
  balai: { deux: -1, f: (o) => o.tige([0, -0.22, 0], [0, 0.86, 0], 0.014, CLAIR).tige([0, 0.84, 0], [0, 1.16, 0], 0.045, PAILLE, 0.13, 9).tige([0, 0.86, 0], [0, 0.91, 0], 0.055, BOIS, 0.06) },
  louche: { f: (o) => o.tige([0, -0.08, 0], [0, 0.30, 0], 0.012, CLAIR).pousse(new T.SphereGeometry(0.05, 9, 6), FER, new T.Matrix4().makeTranslation(0, 0.33, 0)) }, casserole: { f: (o) => o.tige([0, -0.07, 0], [0, 0.17, 0], 0.013, FER).tige([0, 0.31, -0.075], [0, 0.31, 0.075], 0.145, [0.46, 0.27, 0.16], 0.155, 14).tige([0, 0.31, 0.060], [0, 0.31, 0.078], 0.130, [0.16, 0.12, 0.10], 0.130, 14) },
  canne: { deux: -1, f: (o) => o.tige([0, -0.30, 0], [0, 2.3, 0], 0.014, CLAIR, 0.006), ligne: 2.3 },
  baton: { f: (o) => o.tige([0, -1.02, 0], [0, 0.50, 0], 0.017, BOIS, 0.022) },
  seau: { pend: 1, f: (o) => o.tige([0, -0.52, 0], [0, -0.24, 0], 0.115, CLAIR, 0.150, 12).tige([0, -0.235, 0], [0, -0.23, 0], 0.135, EAU, 0.135, 12).tige([0, -0.33, 0], [0, -0.30, 0], 0.146, FER, 0.149, 12).tige([-0.145, -0.24, 0], [-0.04, 0, 0], 0.007, FER).tige([0.145, -0.24, 0], [0.04, 0, 0], 0.007, FER).tige([-0.045, 0, 0], [0.045, 0, 0], 0.011, BOIS) },
  panier: { pend: 1, f: (o) => o.tige([0, -0.42, 0], [0, -0.22, 0], 0.13, OSIER, 0.19, 12).tige([-0.17, -0.23, 0], [-0.09, -0.03, 0], 0.010, BOIS).tige([0.17, -0.23, 0], [0.09, -0.03, 0], 0.010, BOIS).tige([-0.09, -0.03, 0], [0.09, -0.03, 0], 0.012, BOIS).bloc(0.05, -0.20, 0.03, 0.09, 0.07, 0.09, [0.55, 0.10, 0.06], 0.6).bloc(-0.05, -0.20, -0.02, 0.09, 0.07, 0.09, [0.60, 0.26, 0.07], 0.3) },
  poutre: { charge: 1, f: (o) => o.bloc(0, 0.02, 0.05, 1.9, 0.15, 0.16, CLAIR).bloc(0.95, 0.02, 0.05, 0.012, 0.13, 0.14, [0.60, 0.49, 0.36]).bloc(-0.95, 0.02, 0.05, 0.012, 0.13, 0.14, [0.60, 0.49, 0.36]) },
  pierre: { charge: 1, f: (o) => o.pousse(new T.IcosahedronGeometry(0.19, 0), [0.40, 0.375, 0.335], new T.Matrix4().makeRotationZ(0.4).scale(new T.Vector3(1.3, 0.85, 1)).setPosition(0, 0.05, 0.06)) },
  gerbe: { charge: 1, f: (o) => o.tige([-0.55, 0.05, 0.05], [0.55, 0.05, 0.05], 0.15, PAILLE, 0.19, 9).tige([-0.05, 0.05, 0.05], [0.05, 0.05, 0.05], 0.185, BOIS, 0.185, 9) },
  linge: { charge: 1, f: (o) => o.bloc(0, 0.02, 0.05, 0.42, 0.12, 0.30, [0.66, 0.62, 0.54]).bloc(0.02, 0.10, 0.05, 0.36, 0.06, 0.26, [0.20, 0.34, 0.46]) },
};
Object.assign(MODELES, modeles(T));                                                // ceux qui font reconnaître chacun
const HAUT = new T.Vector3(0, 1, 0), Q = new T.Quaternion(), M = new T.Matrix4(), X = new T.Vector3(), Y = new T.Vector3(), Z = new T.Vector3();
// Tous les outils en un seul dessin : chacun a sa place dans la même forme, et sa position dans une petite image.
const OUTILS = 96;
export class Outils {
  constructor(m) { this.m = m; this.libres = {}; this.geos = {}; this.tout = []; this.cle = ""; this.d = new Float32Array(OUTILS * 12); this.tex = new T.DataTexture(this.d, 3, OUTILS, T.RGBAFormat, T.FloatType); this.o = new T.Mesh(new T.BufferGeometry(), L.trousse(L.u(this.tex))); this.o.frustumCulled = false; this.o.visible = false; m.scene.add(this.o); }
  // noeud : là où l'outil tient, quand ce n'est pas la main droite
  prendre(nom, noeud = null) { let q = (this.libres[nom] ||= []).pop(); if (!q) { const d = MODELES[nom]; if (!d) throw new Error("outil inconnu : " + nom); this.geos[nom] ||= d.f(new Forme()).geo(); const o = new T.Mesh(this.geos[nom]); o.layers.disableAll(); this.m.scene.add(o); q = { nom, d, o, i: this.tout.length }; if (q.i >= OUTILS) throw new Error("trop d'outils"); this.tout.push(q); this.neuf = true; } q.noeud = noeud; return q; }
  refaire() { this.neuf = false; const g = new T.BufferGeometry(), S = { position: [], normal: [], aTeinte: [], _o: [] }; let b = 0; for (const q of this.tout) { const a = this.geos[q.nom], n = a.attributes.position.count; for (const k of ["position", "normal", "aTeinte"]) S[k].push(a.attributes[k].array); S._o.push(new Float32Array(n).fill(q.i)); q.faces = Uint32Array.from(a.index.array, (i) => i + b); b += n; } for (const [k, L_] of Object.entries(S)) { const A = new Float32Array(L_.reduce((s, x) => s + x.length, 0)); let j = 0; for (const x of L_) { A.set(x, j); j += x.length; } g.setAttribute(k, new T.BufferAttribute(A, k === "_o" ? 1 : 3)); } const ix = new T.BufferAttribute(new Uint32Array(this.tout.reduce((s, q) => s + q.faces.length, 0)), 1); ix.setUsage(35048); g.setIndex(ix); this.o.geometry.dispose(); this.o.geometry = g; this.cle = "?"; }
  ranger() { const L_ = this.tout.filter((q) => q.o.visible), cle = L_.map((q) => q.i).join(); if (this.neuf) this.refaire(); for (const q of L_) { const e = q.o.matrixWorld.elements, k = q.i * 12; for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) this.d[k + r * 4 + c] = e[c * 4 + r]; } this.tex.needsUpdate = true; if (cle === this.cle) return; this.cle = cle; const ix = this.o.geometry.index; let n = 0; for (const q of L_) { ix.array.set(q.faces, n); n += q.faces.length; } ix.clearUpdateRanges(); if (n) ix.addUpdateRange(0, n); ix.needsUpdate = true; this.o.geometry.setDrawRange(0, n); this.o.visible = n > 0; }
  rendre(q) { q.o.visible = false; this.libres[q.nom].push(q); }
  suivre(q, h, A, B) {
    const [r, l] = h.mains, o = q.o, n = q.noeud || r; o.visible = h.vu; if (!h.vu) return; n.getWorldPosition(A); if (q.d.pend) { o.position.copy(A); o.rotation.set(0, h.cap, 0); return; }
    if (q.d.charge || q.d.deux) l.getWorldPosition(B); if (q.d.charge) { o.position.copy(A).add(B).multiplyScalar(0.5); o.rotation.set(0, h.cap, 0); return; }
    if (q.d.deux) { Y.copy(q.d.deux > 0 ? A : B).sub(q.d.deux > 0 ? B : A).normalize(); X.set(Math.sin(h.cap), 0, Math.cos(h.cap)); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); o.quaternion.setFromRotationMatrix(M.makeBasis(X, Y, Z)); o.position.copy(q.d.deux > 0 ? B : A); return; }
    n.getWorldQuaternion(Q); o.quaternion.copy(Q); o.position.copy(A);
  }
}
export { Forme };
// ce qui se tient à deux mains séparées : [outil, nœud]
export const PAIRES = { casseroles: [["louche", "prise_R"], ["casserole", "prise_L"]] };
