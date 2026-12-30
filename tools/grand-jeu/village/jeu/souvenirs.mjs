// L'arbre à souvenirs. Sa forme vient de la session finition visuelle : arbre.mjs et arbre-donnees.mjs sont ses fichiers, copiés tels quels.
// Ici : le poser, l'effacer quand il cache quelqu'un, le toucher, et plonger dans le creux. L'écran des souvenirs, lui, est fait ailleurs.
import * as T from "../../chapitre-1/lib/three.mjs"; import * as L from "./lumiere.mjs"; import { modele, brut } from "./charge.mjs"; import { LIEUX } from "./metiers.mjs"; import { BANC, SITE, TAILLES, ETATS, cartes, entree, etat, habiller, lampe, taille } from "./arbre.mjs";
export { SITE as ARBRE, taille }; const R = 1.2, doux = (t) => t * t * (3 - 2 * t), borne = (t) => Math.min(1, Math.max(0, t));
// là où il pousse, pas d'herbe haute : ni autour du pied, ni devant le creux
export const sousArbre = (x, z) => Math.hypot(x - SITE.x, z - SITE.z) < 1.7 || Math.hypot(x - SITE.x, z - SITE.z + 1.7) < 0.8;
const PLANS = [0, 1.15, 2.25], OR = [2.35, 3.35];                                                    // les trois plans de la caméra, puis l'or qui couvre l'image, en secondes
export class Souvenirs {
  // jour : l'âge du village ; souvenirs : combien il en garde
  async charger(jour = 0, souvenirs = 0, n = taille(jour)) { this.n = n; this.combien = souvenirs; [this.glb, this.octets] = await Promise.all([modele("arbre-" + n), brut(`arbre-${n}-feuilles.bin`)]); return this; }
  poser(m, im, pose) {
    const c = (this.cartes = TAILLES[this.n]), h = habiller(T, L, im, this.n, this.octets), e = ETATS[etat(this.combien)]; this.bois = pose(this.glb, L.decor(im, L.u(1), true), L.profondeur.decor(L.u(1))); Object.assign(this, h, { e, k: 0, vu: 0, plonge: 0, soir: -1 }); this.glb = null;
    // l'ombre au sol reste entière quand le feuillage s'efface : elle a ses propres cartes, que la caméra ne voit pas
    const o = new T.Mesh(cartes(T, this.octets, false), h.feuilles.material); o.frustumCulled = false; o.layers.disableAll(); o.userData.ombre = h.feuilles.userData.ombre; m.porteurs.push(o); m.scene.add(o, h.feuilles, h.lueurs); this.octets = null; this.regler({ lueurs: e.lueurs, creux: e.creux });
    this.trous = [0, 1, 2].map(() => ({ w: new T.Vector4(0, -60, 0, 0), r: 1 })); this.rayons = { value: [1, 1, 1] }; const M = h.feuilles.material; M.defines = { ...M.defines, TROUEE: 1 }; M.uniforms.uTrouee = { value: this.trous.map((q) => q.w) }; M.uniforms.uRayon = this.rayons;
    const b = h.feuilles.geometry; b.computeBoundingBox(); const q = b.boundingBox; this.houppe = { x: SITE.x + (q.min.x + q.max.x) / 2, y: SITE.base + (q.min.y + q.max.y) / 2, z: SITE.z + (q.min.z + q.max.z) / 2, r: Math.max(q.max.x - q.min.x, q.max.y - q.min.y) / 2 - 0.3 }; this.haut = q.max.y;
  }
  // personne ne marche dans le banc ni dans les racines, ni sous la branche basse du grand arbre ; et deux places pour s'asseoir, dès que l'arbre est assez grand pour avoir un banc
  barrer(ch) { ["arbreEst", "arbreOuest"].forEach((n, i) => { if (BANC[i].tailles.includes(this.n)) LIEUX[n] = BANC[i]; else delete LIEUX[n]; }); const d = ch.d; for (let j = 0; j < d.nz; j++) for (let i = 0; i < d.nx; i++) if (Math.hypot(ch.X(i) - SITE.x, ch.Z(j) - SITE.z) < R || (this.n === 4 && Math.hypot(ch.X(i) - SITE.x - 1.35, ch.Z(j) - SITE.z) < 0.56)) ch.pris[j * d.nx + i]++; }
  lampe() { return lampe(this.n, etat(this.combien)); }
  // Quand quelqu'un passe derrière, le feuillage s'ouvre juste devant lui : une trouée, trois au plus. L'arbre garde tout le reste, on ne le voit jamais nu. Pendant une vague, il s'en va tout à fait ; pendant la plongée, il reste entier
  effacer(cam, dt, points, vague) {
    const C = cam.position, S = this.houppe, U = this.trous, vus = []; if (!vague && !this.plonge) for (const p of points) { const dx = p.x - C.x, dy = p.y - C.y, dz = p.z - C.z, D = Math.hypot(dx, dy, dz), t = ((S.x - C.x) * dx + (S.y - C.y) * dy + (S.z - C.z) * dz) / (D * D); if (t > 0.02 && t * D < D - 0.6 && Math.hypot(S.x - C.x - dx * t, S.y - C.y - dy * t, S.z - C.z - dz * t) < S.r + 0.8) vus.push(p); }
    for (const q of U) { let i = -1, d = q.w.w > 0 ? 1.5 : 0; vus.forEach((p, k) => { const e = Math.hypot(p.x - q.w.x, p.z - q.w.z); if (e < d) { d = e; i = k; } }); const p = i < 0 ? null : vus.splice(i, 1)[0]; if (p) { q.w.set(p.x, p.y, p.z, q.w.w); q.r = 1.15 + (p.r || 0) * 0.5; } q.la = !!p; }
    for (const q of U) { if (!q.la && !q.w.w && vus.length) { const p = vus.shift(); q.w.set(p.x, p.y, p.z, 0); q.r = 1.15 + (p.r || 0) * 0.5; q.la = true; } q.w.w = q.la ? Math.min(1, q.w.w + dt * 3) : Math.max(0, q.w.w - dt * 1.6); }
    this.rayons.value = U.map((q) => q.r); const but = vague ? 1 : 0; if (this.k !== but) { this.k = this.k < but ? Math.min(but, this.k + dt * 3) : Math.max(but, this.k - dt * 2.2); this.regler({ efface: this.k }); }
  }
  nuit(k) { if (Math.abs(k - this.soir) > 0.01) { this.soir = k; this.regler({ soir: k }); } }
  // le doigt est-il sur l'arbre ? Le tronc et son banc d'abord, puis le feuillage quand il est là
  touche(x, y, cam) {
    const p = new T.Vector3(), W = innerWidth, H = innerHeight, pt = (X, Y, Z) => { p.set(X, Y, Z).project(cam); return p.z > 1 ? null : [(p.x * 0.5 + 0.5) * W, (0.5 - p.y * 0.5) * H]; }, a = pt(SITE.x, SITE.base, SITE.z), b = pt(SITE.x, SITE.base + 1.9, SITE.z), c = pt(SITE.x + 1, SITE.base, SITE.z); if (!a || !b || !c) return false; const m = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (Math.abs(x - (a[0] + b[0]) / 2) < Math.max(24, m * 1.15) && y > b[1] - 6 && y < a[1] + Math.max(12, m * 0.6)) return true; if (this.k > 0.5) return false; const S = this.houppe, q = pt(S.x, S.y, S.z); return !!q && Math.hypot(x - q[0], (y - q[1]) * 1.15) < S.r * m * 0.9;
  }
  // un appui : la caméra va jusqu'au creux, la lumière couvre l'image. Alors « dedans » ouvre l'écran des souvenirs et le jeu attend ; « revenir » fait le chemin inverse
  plonger(vue, dedans) { if (this.plonge) return; this.plonge = 1; this.t = 0; this.i = 0; this.vue = vue; this.dedans = dedans; this.plans = entree(this.n); }
  revenir() { if (this.plonge === 2) { this.plonge = 3; this.t = 0; this.vue.filmer(null, 1.5); } }
  avance(dt) {
    if (!this.plonge) return; if (this.plonge === 2) { if (this.attend > 0 && (this.attend -= dt) <= 0) this.revenir(); return; } this.t += dt; if (this.plonge === 3) { this.regler({ plonge: 1 - doux(borne(this.t / 0.9)) }); if (this.t >= 1.5) { this.plonge = 0; this.fin?.(); } return; }
    while (this.i < 3 && this.t >= PLANS[this.i]) this.vue.filmer(this.plans[this.i++], 1.5); const q = borne((this.t - OR[0]) / (OR[1] - OR[0])); this.regler({ plonge: doux(q) }); if (q >= 1) { this.plonge = 2; this.dedans(); }
  }
}
