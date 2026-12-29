// Bâtir : les habitants accourent avec leurs outils, déblaient la ruine, puis posent les pièces une à une. On les regarde, on ne fait rien d'autre.
import { VILLAGEOIS } from "./gens.mjs"; import { T, BATIMENTS } from "./textes.mjs";
const P = Math.PI, C = (x, z, ax, az) => Math.atan2(ax - x, az - z);
// d : durée de la pose ; postes : qui martèle, qui apporte (d'où → jusqu'où), qui hisse ; vue : ce que la caméra regarde
const PLANS = {
  puits: { d: 9, vue: { x: 6.7, z: 5.9, zoom: 0.22 }, tour: 1.7, postes: [{ marteau: [4.75, 4.6] }, { apporte: [2.9, 2.6], a: [5.6, 3.55], outil: "pierre" }, { marteau: [8.3, 4.2] }, { apporte: [5.0, 8.4], a: [6.0, 7.15], outil: "poutre" }] },
  auberge: { d: 15, vue: { x: -9.7, z: 10.0, zoom: 0.66 }, tour: 4.6, postes: [{ marteau: [-12.9, 4.4] }, { apporte: [-2.4, 4.4], a: [-8.2, 4.3], outil: "poutre" }, { hisse: [-6.3, 4.2] }, { apporte: [-6.6, -0.4], a: [-10.6, 4.1], outil: "gerbe" }, { marteau: [-4.5, 8.4] }] },
  tour: { d: 12, vue: { x: 9.0, z: 21.6, zoom: 0.52 }, tour: 2.6, postes: [{ marteau: [6.6, 19.6] }, { apporte: [2.6, 17.2], a: [8.2, 19.2], outil: "pierre" }, { hisse: [10.6, 19.4] }, { apporte: [4.6, 14.4], a: [9.4, 18.9], outil: "poutre" }] },
};
export class Chantier {
  constructor(jeu, n, fin) {
    Object.assign(this, { jeu, n, fin, plan: PLANS[n], t: 0, etape: "venir", s: jeu.l.sites[n], arrives: 0, coups: 0 }); const { m, l, v, vie, h } = jeu, s = this.s; s.chantier = true; this.ruine = s.e[0]; this.neuf = s.e[1]; this.po = (o) => (m.mobiles.includes(o) || m.mobiles.push(o)); this.ote = (o) => { const i = m.mobiles.indexOf(o); if (i >= 0) m.mobiles.splice(i, 1); };
    this.po(this.ruine); this.neuf.visible = false; const garde = m.porteurs; m.porteurs = garde.filter((o) => o !== this.ruine && o !== this.neuf); m.refaire(); m.porteurs = garde;               // l'ombre de la ruine passe dans l'ombre qui bouge
    v.suivi = null; v.aller(this.plan.vue, 1.5); const libres = VILLAGEOIS.map((q) => h.par[q]).sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)), k = this.plan.postes.length; this.noms = libres.slice(0, k).map((p) => p.nom);
    vie.appeler(this.noms, (q, i) => this.taches(this.plan.postes[i], h.par[q])); for (const q of this.noms) this.approcher(h.par[q]);
  }
  // quelqu'un que l'on ne voit pas et qui est loin prend de l'avance : on n'attend pas
  approcher(p) { const { x, z } = this.s; if (!p.e?.aller) return; const vue = { ...this.plan.vue }; let r = p.route.length ? 0 : 0; const pts = [[p.x, p.z], ...p.route]; let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); let saut = L - 9; if (saut < 2 || p.vu) return; while (p.route.length > 1 && saut > 0) { const [a, b] = p.route[0], d = Math.hypot(a - p.x, b - p.z); if (d > saut) { p.x += ((a - p.x) / d) * saut; p.z += ((b - p.z) / d) * saut; saut = 0; } else { p.x = a; p.z = b; p.route.shift(); saut -= d; } } p.y = this.jeu.ch.sol(p.x, p.z); }
  taches(q, p) {
    const { x, z } = this.s, la = () => { this.arrives++; }, travail = "chantier", F = [], bat = () => this.etape === "finir";
    if (q.marteau) { const [a, b] = q.marteau, cap = C(a, b, x, z); F.push({ aller: [a, b], par: "course", dit: travail, fin: la }); for (let i = 0; i < 9; i++) { F.push({ faire: "marteau", outil: "marteau", cap, d: 4.2 + (i % 2), dit: travail, attend: bat2(4.2 + (i % 2)), pendant: (p) => this.frapper(p, a, b) }); F.push({ faire: i % 2 ? "pencher" : "etendre", cap, d: 2.2, dit: travail, attend: bat2(2.2) }); } }
    else if (q.hisse) { const [a, b] = q.hisse, cap = C(a, b, x, z); F.push({ aller: [a, b], par: "course", dit: travail, fin: la }); for (let i = 0; i < 9; i++) { F.push({ faire: "etendre", cap, d: 3.4, dit: travail, attend: bat2(3.4) }); F.push({ faire: "marteau", outil: "marteau", cap, d: 3.2, dit: travail, attend: bat2(3.2), pendant: (p) => this.frapper(p, a, b) }); } }
    else { const [a, b] = q.apporte, [c, d] = q.a; F.push({ aller: [a, b], par: "course", dit: travail, fin: la }); for (let i = 0; i < 6; i++) { F.push({ faire: "pencher", cap: C(a, b, 0, 99), d: 0.9, dit: travail, attend: bat2(0.9) }); F.push({ aller: [c, d], par: "porte", porte: q.outil, dit: travail }); F.push({ faire: "pencher", cap: C(c, d, x, z), d: 0.9, dit: travail, attend: bat2(0.9), debut: () => { this.jeu.pou.souffler(c, this.jeu.ch.sol(c, d) + 0.1, d, { n: 4, r: 0.3, t: 0.6 }); this.jeu.sons.jouer(q.outil === "pierre" ? "ramasse" : "planche", { g: 0.8, x: c, z: d, vitesse: 0.8 }); } }); F.push({ aller: [a, b], par: "marche", dit: travail }); } }
    const moi = this; function bat2(d) { return (p) => p.t >= d || moi.etape === "joie"; } return F;
  }
  // le bruit et la poussière tombent quand le marteau touche, pas avant
  frapper(p, a, b) { const g = p.lods[0].act, k = g.time / g.getClip().duration, f = 0.42; if (p.ph !== undefined && p.ph < f && k >= f) { this.jeu.sons.jouer("planche", { g: 0.75, x: a, z: b, vitesse: 1.05 + Math.random() * 0.25, ecart: 0.12 }); } p.ph = k; }
  avance(dt) {
    const { m, l, pou, sons, vie, i } = this.jeu, s = this.s, pl = this.plan; this.t += dt; const pR = this.ruine.userData.pose, pN = this.neuf.userData.pose;
    if (this.etape === "venir" && !m.travail && (this.arrives > 1 || this.t > 4.5)) { this.etape = "deblayer"; this.t = 0; pR.value = 2; sons.jouer("ramasse", { g: 1.2, x: s.x, z: s.z, vitesse: 0.6 }); }
    if (this.etape === "deblayer") { const k = Math.min(1, this.t / 1.9); pR.value = 2 + k; if ((this.nu = (this.nu || 0) - dt) < 0) { this.nu = 0.16; const a = Math.random() * 6.28; pou.souffler(s.x + Math.cos(a) * pl.tour * 0.8, s.y + 0.2 + Math.random() * 1.0, s.z + Math.sin(a) * pl.tour * 0.8, { n: 3, r: 0.6, t: 1.1, v: 0.8 }); } if (k > 0.55 && !this.neuf.visible) { this.neuf.visible = true; pN.value = 0; this.po(this.neuf); this.d0 = 0; } if (k >= 1) { this.etape = "batir"; this.t = 0; this.ruine.visible = false; this.ote(this.ruine); } }
    if (this.etape === "batir") { const k = Math.min(1, this.t / pl.d); pN.value = k; if (this.n === "puits") this.jeu.treuil.batir(k); if ((this.nu -= dt) < 0) { this.nu = 0.42; const a = Math.random() * 6.28, r = pl.tour * (0.75 + Math.random() * 0.2), H = { puits: 1.2, auberge: 3.4, tour: 6 }[this.n] * k; pou.souffler(s.x + Math.cos(a) * r, s.y + H * Math.random(), s.z + Math.sin(a) * r, { n: 2, r: 0.3, t: 0.65, v: 0.5 }); if (Math.random() < 0.6) sons.jouer(k < 0.5 ? "ramasse" : "planche", { g: 0.5, x: s.x, z: s.z, vitesse: 0.7 + Math.random() * 0.4 }); } if (k >= 1) { this.etape = "joie"; this.t = 0; pN.value = 1; s.bati = true; s.chantier = false; this.joie(); } }
    if (this.etape === "joie" && this.t > 2.9 && !m.travail && !this.rendu) { this.rendu = 1; m.refaire(() => { this.ote(this.neuf); }); }
    if (this.etape === "joie" && this.t > 3.4 && this.rendu && !m.travail) { this.etape = "fini"; vie.liberer(this.noms); this.fin?.(); }
  }
  joie() { const { vie, h, i, sons } = this.jeu, { x, z } = this.s; for (const q of this.noms) { const p = h.par[q]; vie.donner(p, [{ faire: "joie", cap: C(p.x, p.z, this.jeu.v.x, this.jeu.v.z - 8), d: 3.9 + Math.random() * 0.6, dit: "joie", vitesse: 0.9 + Math.random() * 0.2 }]); } sons.jouer("motif_laine", { g: 1.1 }); }
}
