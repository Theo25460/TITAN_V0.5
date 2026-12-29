// Ce qui attend devant chaque ruine : les pierres, les poutres, l'établi, la chèvre qui hisse les charges. Tout est là dès le début, et tout part dans le bâtiment à mesure que les habitants le montent.
import * as T from "../../chapitre-1/lib/three.mjs"; import { Moule, Choses, BOIS, VIEUX, PALE, LIEN, mat4 } from "./choses.mjs"; import { cadre, gau, haut, doux } from "./prises.mjs";
const P = Math.PI, UN = [1, 1, 1], FER = [0.60, 0.62, 0.66], CORDE = [0.80, 0.68, 0.48], SOMBRE = [0.52, 0.40, 0.26], PIERRE = [1.12, 1.03, 0.89], BRAS = 0.95, ARRIERE = 0.20, BAS = 0.62, HAUTE = 2.42, POULIE = 3.02;
export const TABLE = 0.80, CHARGE = BRAS;
// L : la longueur des poutres. pierres : le tas, et les places du mur où on les pose (x, z, tourné vers). etabli : le banc et ce qui l'attend. chevre : le mât, sa charge du côté du joueur. toit : où part ce qui est prêt
export const RESERVES = {
  puits: { L: 1.5, pierres: { x: 8.9, z: 2.55, n: 4 }, murs: [[6.40, 4.47, 0.20], [7.46, 4.99, -1.12]], etabli: { x: 4.3, z: 4.5, n: 2 }, toit: { bois: [6.6, 2.0, 5.2] } },
  auberge: { L: 1.8, pierres: { x: -10.1, z: 2.9, n: 3 }, murs: [[-9.4, 6.22, 0]], etabli: { x: -7.4, z: 2.7, n: 3 }, chevre: { x: -4.75, z: 8.5, quoi: "paille", n: 3 }, toit: { bois: [-8.6, 3.5, 7.6], paille: [-6.9, 4.0, 8.6] } },
  tour: { L: 1.7, etabli: { x: 10.3, z: 18.7, n: 3 }, chevre: { x: 6.75, z: 20.4, quoi: "bois", n: 3 }, toit: { bois: [8.8, 5.2, 21.8] } },
};
export class Reserve {
  constructor(m, im, ch, n, site, graine, plan = RESERVES[n]) {
    const pl = (this.plan = plan), f = new Moule(graine), S = (this.sol = (x, z) => ch.sol(x, z)), A = (this.A = {}), k = (q, fn) => Array.from({ length: q }, (_, i) => { const p = f.piece(); fn(i); return p; }), fixes = []; this.n = n; this.site = site; this.ch = ch; const L = pl.L, X = [], Z = [];
    const poutre = (i) => f.barre([-L / 2, 0, 0], [L / 2, 0, 0], 0.13, 0.13, i % 2 ? VIEUX : BOIS, { rabat: 0.12 }), pose = (i, m) => fixes.push([i, m]), clos = []; this.clos = clos;
    // les pierres : taillées, presque carrées, en deux rangs
    A.pierre = []; if (pl.pierres) { const q = pl.pierres; A.pierre = k(q.n, (i) => f.pierre([0, 0.115, 0], [0.185 + (i % 3) * 0.012, 0.118, 0.135], PIERRE, { fin: 2, mat: i % 2 ? "roche" : "mur", rude: 0.05, ech: 1.5, carre: 0.5 })); const gr = pl.murs.length, par = q.n / gr, b = Math.ceil(par * 0.6); this.tasPierre = Array.from({ length: gr }, () => []); A.pierre.forEach((i, r) => { const g = Math.floor(r / par), e = r % par, x = q.x + (g - (gr - 1) / 2) * 1.35, [u, y, v] = e < b ? [(e - (b - 1) / 2) * 0.45, 0, r % 2 ? 0.04 : -0.04] : [(e - b - (par - b - 1) / 2) * 0.45, 0.215, 0]; this.tasPierre[g].push(i); pose(i, mat4(x + u, S(x + u, q.z) - 0.02 + y, q.z + v, r * 0.13 - 0.15)); }); clos.push([q.x - 0.45 - (gr - 1) * 0.68, q.z - 0.2, q.x + 0.45 + (gr - 1) * 0.68, q.z + 0.2]); }
    if (pl.etabli) {
      const e = pl.etabli, y = S(e.x, e.z), l = L / 2 + 0.08; const [b] = k(1, () => { for (const z of [-0.165, 0.004, 0.17]) f.barre([-l, TABLE - 0.022, z], [l, TABLE - 0.022, z + 0.003], 0.162, 0.044, VIEUX); for (const x of [-l + 0.22, l - 0.22]) { f.barre([x, TABLE - 0.09, -0.25], [x, TABLE - 0.09, 0.25], 0.08, 0.09, BOIS); for (const z of [-0.2, 0.2]) f.barre([x, TABLE - 0.12, z * 0.9], [x + Math.sign(x) * 0.05, -0.06, z * 1.45], 0.065, 0.065, BOIS); f.barre([x, 0.30, -0.22], [x, 0.30, 0.22], 0.05, 0.05, BOIS); } }); pose(b, mat4(e.x, y, e.z)); this.etabli = { i: b, x: e.x, y, z: e.z };
      A.bois = k(e.n, poutre); A.cheville = k(e.n, () => f.barre([0, 0, 0], [0, 0.13, 0], 0.032, 0.032, PALE)); this.cheville0 = mat4(0, 0.045, 0); this.surBanc = () => mat4(e.x, y + TABLE + 0.065, e.z); this.tasBois = { x: e.x, z: e.z - 1.95 };
      A.bois.forEach((i, r) => { const M = r ? mat4(e.x, S(e.x, e.z - 1.95) + 0.062 + 0.128 * Math.floor((r - 1) / 2), e.z - 1.95 + ((r - 1) % 2) * 0.16, 0.01 * r) : this.surBanc(); pose(i, M); pose(A.cheville[r], M.clone().multiply(this.cheville0)); }); clos.push([e.x - l, e.z - 0.28, e.x + l, e.z + 0.28], [e.x - l, e.z - 2.1, e.x + l, e.z - 1.7]);
    }
    if (pl.chevre) {
      const c = pl.chevre, y = S(c.x, c.z), roue = (z) => { const d = f.ici; f.tour([[0.02, -0.022], [0.085, -0.022], [0.066, 0], [0.085, 0.022], [0.02, 0.022]], CORDE.map((v) => v * 0.75), { n: 10, lisse: false }); f.bouger(d, new T.Matrix4().makeRotationZ(P / 2).setPosition(0, POULIE, z)); };
      const [b] = k(1, () => { f.rondin([0, -0.3, 0], [0, 3.12, 0], 0.085, UN, { n: 9, r2: 0.07 }).barre([0, 2.86, 0.30], [0, 2.86, -BRAS - 0.14], 0.10, 0.11, BOIS).barre([0, 1.95, 0], [0, 2.82, -0.62], 0.07, 0.07, BOIS); for (const x of [-0.55, 0.55]) f.barre([0, 0.95, 0], [x, -0.05, 0], 0.07, 0.07, BOIS); f.barre([0, 0.95, 0], [0, -0.05, -0.50], 0.07, 0.07, BOIS); roue(-BRAS); roue(ARRIERE); f.barre([0, POULIE + 0.078, ARRIERE], [0, POULIE + 0.078, -BRAS], 0.022, 0.022, CORDE, { mat: "uni", bout: CORDE }); for (let r = 0; r < 3; r++) f.tour([[0.10, 0.03 * r], [0.135, 0.03 * r + 0.012], [0.10, 0.03 * r + 0.028]], r % 2 ? SOMBRE : CORDE, { n: 10, c: [0, 0, ARRIERE] }); }); pose(b, mat4(c.x, y, c.z)); this.chevre = { ...c, i: b, y, s: 0, charge: null };
      A.cable = k(1, () => f.barre([0, 0, 0], [0, 1, 0], 0.022, 0.022, CORDE, { mat: "uni", bout: CORDE }))[0]; A.tire = k(1, () => { for (let r = 0; r < 21; r++) f.barre([0, r * 0.14, 0], [0, r * 0.14 + 0.14, 0], 0.026, 0.026, r % 2 ? SOMBRE : CORDE, { mat: "uni", bout: CORDE }); })[0]; A.crochet = k(1, () => f.tour([[0.012, 0.0], [0.034, 0.018], [0.012, 0.036]], FER, { n: 7 }).barre([0, 0, 0], [0, -0.09, 0], 0.022, 0.022, FER, { mat: "uni", bout: FER }).barre([0, -0.085, -0.01], [0, -0.115, 0.045], 0.022, 0.022, FER, { mat: "uni", bout: FER }).barre([0, -0.115, 0.042], [0, -0.06, 0.07], 0.018, 0.018, FER, { mat: "uni", bout: FER }))[0];
      const paille = c.quoi === "paille", r = paille ? 0.15 : 0.092; this.rayon = paille ? 0.15 : 0.065; A.elingue = k(1, () => { for (const x of [-0.24, 0.24]) { const d = f.ici; f.tour([[r * 1.04, -0.014], [r * 1.04 + 0.02, 0], [r * 1.04, 0.014]], CORDE, { n: 9 }); f.bouger(d, new T.Matrix4().makeRotationZ(P / 2).setPosition(x, 0, 0)); f.barre([x, r + 0.01, 0], [0, r + 0.24, 0], 0.02, 0.02, CORDE, { mat: "uni", bout: CORDE }); } })[0]; this.elingueH = r + 0.24 + 0.09;
      A.charge = k(c.n, paille ? () => { const d = f.ici; f.gerbe(1.0, 0.15); f.bouger(d, new T.Matrix4().makeRotationZ(P / 2).setPosition(0.5, 0, 0)); } : poutre); const zt = c.z - 2.75, d = paille ? 0.31 : 0.16; this.tasCharge = { x: c.x, z: zt }; A.charge.forEach((i, q) => { const b2 = q === c.n - 1 && c.n > 2; pose(i, cadre(c.x, S(c.x, zt) + this.rayon + (b2 ? (paille ? 0.26 : 0.128) : 0), zt + (b2 ? d / 2 : q * d), gau(P), haut())); }); this.sousCrochet = () => cadre(c.x, S(c.x, c.z - BRAS) + this.rayon, c.z - BRAS, gau(0), haut()); clos.push([c.x - 0.45, c.z - 0.25, c.x + 0.45, c.z + 0.25], [c.x - 0.5, c.z - BRAS - 0.12, c.x + 0.5, c.z - BRAS + 0.12], [c.x - 0.6, zt - 0.15, c.x + 0.6, zt + d + 0.1]);
    }
    for (const [a, b, c, d] of clos) { X.push(a, c); Z.push(b, d); } const cx = (Math.min(...X) + Math.max(...X)) / 2, cz = (Math.min(...Z) + Math.max(...Z)) / 2; const c = (this.c = new Choses(m, im, f, { x: cx, z: cz, r: Math.hypot(Math.max(...X) - cx, Math.max(...Z) - cz) + 2.2, loin: 70 })); for (const [i, M] of fixes) c.mettre(i, M);
    this.mains = {}; for (const i of A.pierre) this.mains[i] = c.bords(i, 0.115); if (this.chevre) { c.cacher(A.elingue); this.hisser(0); } this.clore(1);
  }
  // la chèvre que l'on dresse pour une réparation, puis que l'on range
  dresser(v) { const { c, A, chevre: h } = this; if (v === !this.couchee) return; this.couchee = !v; if (v) { c.mettre(h.i, mat4(h.x, h.y, h.z)); h.charge = null; this.hisser(0); } else c.cacher(h.i, A.cable, A.crochet, A.tire, A.elingue); this.clore(v ? 1 : -1); }
  clore(v) { for (const q of this.clos) this.ch.bloquer(q, v); this.ferme = v > 0; }
  // s : la corde tirée, en mètres. Le crochet monte d'autant, la corde passe dans les mains
  hisser(s) {
    const { c, A } = this, h = this.chevre, z = h.z - BRAS, b = this.sol(h.x, z), y = b + BAS + s; h.s = s; c.mettre(A.cable, new T.Matrix4().makeScale(1, Math.max(0.05, h.y + POULIE - y - 0.03), 1).setPosition(h.x, y + 0.03, z)); c.mettre(A.crochet, mat4(h.x, y, z)); c.mettre(A.tire, mat4(h.x, h.y - 0.02 - (s % 0.28), h.z + ARRIERE + 0.085));
    if (h.charge !== null) { const Y = y - this.elingueH, M = cadre(h.x, Math.max(Y, b + this.rayon), z, gau(0), haut()); c.mettre(h.charge, M); c.mettre(A.elingue, M); }
  }
  get course() { return HAUTE - BAS; }
  corde(o, y) { const h = this.chevre; return o.set(h.x, y, h.z + ARRIERE + 0.085); }
  // le bas du crochet repos est juste au-dessus de la charge : il descend l'attraper
  get creux() { return BAS - this.elingueH - this.rayon; }
  // tout ce qui reste s'en va quand personne ne regarde
  ranger(metiers) { const fin = () => { if (!this.ferme) return; this.clore(-1); this.c.fermer(); }; if (!metiers) return fin(); const q = this.etabli; metiers.perdus.push({ x: q.x, z: q.z, r: 2.6, f: fin }); }
}
