// L'œil de l'attaque : toujours du sud vers le nord, on ne perd jamais le sens du village. Il suit les monstres, se pose devant le bâtiment avant le coup, recule un peu pendant que les morceaux tombent, puis glisse jusqu'au suivant en prenant un peu de recul. Il ne coupe jamais, sauf si l'on a demandé moins de mouvement.
import { calme } from "./moteur.mjs"; import { Vector3 } from "../../chapitre-1/lib/three.mjs";
const P = Math.PI, borne = (x, a, b) => Math.min(b, Math.max(a, x)), doux = (a, b, x) => { const t = borne((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, entre2 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), PENTE = (44 * P) / 180, C44 = Math.cos(PENTE), S44 = Math.sin(PENTE);
// CHUTE : ce que durent les morceaux qui tombent ; GLISSE : la douceur d'un trajet, en secondes ; VITE : jamais plus vite, en mètres par seconde, sinon on ne lit plus rien ; d'un bout à l'autre du village, on voit plus large et l'on peut aller jusqu'à 1,7 fois plus vite ; X, Z : où il peut aller
const CHUTE = 0.85, GLISSE = 0.26, VITE = 34, X = 19.5, Z = [-32, 27.5];
export class Oeil {
  constructor(jeu, vague) { this.jeu = jeu; this.va = vague; this.p = new Vector3(); this.debut(); }
  // de : [x, z], ce que l'on regardait juste avant
  debut(de = null) { this.o = de && { x: de[0], z: de[1], l: 8, a: 40, v: { x: 0, z: 0, l: 0, a: 0 } }; this.t = 0; this.foyers = {}; this.fin = null; this.cle = null; this.regard = null; }
  // la moitié de la hauteur que l'on voit, quand l'image fait « large » mètres de large sur un téléphone
  demi(large) { return Math.max((large * innerHeight) / innerWidth, large * 1.1) / 2; }
  // est-ce dans l'image ?
  voit(x, z, part = 1.15) { const p = this.p.set(x, 1, z).project(this.jeu.m.camera); return p.z < 1 && Math.abs(p.x) < part && Math.abs(p.y) < part; }
  // on va vers ce point sans à-coup : la vitesse ne saute jamais, et l'on recule un peu quand le trajet est long
  aller(cle, x, z, l, dt, a = 44) {
    const o = (this.o ||= { x, z, l, a, v: { x: 0, z: 0, l: 0, a: 0 } }); if (calme() && this.cle !== cle && entre2([o.x, o.z], [x, z]) > 1) { Object.assign(o, { x, z, l, a, v: { x: 0, z: 0, l: 0, a: 0 } }); this.sec = true; } this.cle = cle;
    // le but lui-même avance à vitesse bornée ; plus il reste de chemin, plus on voit large
    const c = (o.but ||= { x: o.x, z: o.z }), r0 = entre2([c.x, c.z], [x, z]), f0 = Math.min(1, (VITE * (1 + borne((r0 - 14) * 0.05, 0, 0.7)) * dt) / (r0 || 1)); if (this.sec) Object.assign(c, { x, z }); c.x += (x - c.x) * f0; c.z += (z - c.z) * f0; x = c.x; z = c.z; l += borne((r0 - 4) * 0.28, 0, 5.5); const w = 2 / GLISSE, q = w * dt, e = 1 / (1 + q + 0.48 * q * q + 0.235 * q ** 3); for (const [k, b] of [["x", x], ["z", z], ["l", l], ["a", a]]) { const d = o[k] - b, v = (o.v[k] + w * d) * dt; o.v[k] = (o.v[k] - w * v) * e; o[k] = b + (d + v) * e; }
    // pres : ce qui est collé à l'objectif (le fanion de la tour, la cime d'un arbre) n'est pas dessiné
    const f = 42, D = this.demi(o.l) / Math.tan((f * P) / 360), r = (o.a * P) / 180, y = this.jeu.ch.sol(borne(o.x, -X, X), borne(o.z, ...Z)) * 0.5 + 1, bas = innerWidth < innerHeight ? -D * 0.06 : 0; this.regard = { x: o.x, y: y + 1, z: o.z }; this.jeu.v.filmer({ de: [o.x, y + Math.sin(r) * D, o.z - bas - Math.cos(r) * D], vers: [o.x, y, o.z - bas], f, pres: 0.5, vif: 3 + 9 * doux(0.2, 1.2, (this.t += dt)) });
    if (this.sec) { const F = this.jeu.v.film; F.p.copy(F.w.p); F.r.copy(F.w.r); F.f = F.w.f; this.sec = false; }
  }
  // celui qui casse, ce qu'il frappe et le toit au-dessus, ensemble dans l'image ; assez près pour voir la patte. Rend [x, z, largeur]
  cadre({ n, q, m, r }) {
    const T = this.va.toits.trous[n].vise, y0 = this.jeu.ch.sol(q[0], q[1]), haut = Math.min(T[1] - y0, 6), dans = borne(this.jeu.l.sites[n].x, m[0] - 3, m[0] + 3), tx = borne(T[0], m[0] - 3, m[0] + 3), X_ = [q[0] - r, q[0] + r, m[0] - 1.2, m[0] + 1.2, tx - 1.4, tx + 1.4, dans - 1, dans + 1], a = Math.min(...X_), b = Math.max(...X_), l = borne(b - a + (r > 2 ? 2.6 : 0.9), 7, r > 2 ? 12.5 : 9.6), mx = (a + b) / 2, bord = l / 2 - r - 0.4, h = this.demi(l), pied = q[1] * S44, v = borne((pied - r * 0.5 + Math.max(m[1] * S44 + haut * C44, pied + (r > 2 ? 4.4 : 2) * C44)) / 2, pied + 1.4 - h * 0.6, pied + 1.4 + h * 0.6);
    return [borne(borne(mx + (dans - mx) * 0.15, m[0] - l / 2 + 1.5, m[0] + l / 2 - 1.5), q[0] - bord, q[0] + bord), (v - 1.0 * C44) / S44, l];
  }
  // où celui-là frappera ce bâtiment : sa place, ou celle qu'il prendra
  foyer(j, o) { const c = this.va.plan.casses[j], H = this.va.horde, p = (o.n === c.n && o.place) || (!this.foyers[j] && H.autour(c.n, o.m.sorte)[0]); if (p) this.foyers[j] = { n: c.n, q: [p.x, p.z], m: p.mur, r: o.m.grand ? 2.6 : 1.3 }; return this.foyers[j]; }
  suivre(dt) {
    const { horde: H, plan: { casses: C, groupes: D, pieges } } = this.va, t = H.t, vu = (o) => o.q.presence > 0.2 && o.etat !== "attend", la = (o) => (o.etat === "battu" ? o.tb < (H.g < D.length ? 0.7 : 1.2) : !["fini", "fuit"].includes(o.etat)), de = (k) => D[k].L.map((i) => H.L[i]);
    // le groupe que l'on regarde : on reste sur le bâtiment qui vient de céder le temps que tout tombe, même si le suivant est déjà sorti
    let k = Math.max(0, H.g - 1); const reste = (k) => k >= 0 && D[k].casses.length && !(t > C[D[k].casses.at(-1)].quand + CHUTE); if (k && reste(k - 1)) k--; else if (H.g && !reste(k) && D[k + 1] && !de(k).some((o) => o.etat === "attend" || la(o))) k++;
    const G = D[k], L = de(k).filter(vu), V = L.filter(la), j = G.casses.find((j) => !C[j].fait || t < C[j].quand + CHUTE), o = j === undefined ? null : de(k).find((o) => o.m.casse.includes(j)), F = o && this.foyer(j, o), B = F && this.cadre(F), loin = F && o.q ? entre2([o.q.x, o.q.z], F.q) : 99;
    // le piège : on le voit de près quand ils arrivent dessus, et le temps qu'il agisse
    const agit = pieges.find((p) => p.quand !== undefined && t - p.quand < 0.95), p = agit || (L.length && !G.pris ? pieges[L[0].m.piege ?? L[0].m.detours?.[0]] : null); if (p) return this.aller("p" + pieges.indexOf(p), p.ou[0], p.ou[1] + (agit ? 1 : 2), 8.6, dt);
    // un seul monstre pour plusieurs bâtiments : on est devant le suivant avant lui. Et l'on est posé bien avant le coup
    if (F && (C[j].fait || loin < 4.5 || o.etat === "frappe" || (V.length && (o.j || o.m.loin) && o.saute !== j) || !V.length || (t > C[j].t - 1.5 && loin < 8))) { const e = C[j].fait || !V.length || loin > 12 ? 0 : 0.18, [x, z, l] = B; this.fin = B; return this.aller("b" + j, x + (V.length ? (o.q.x - F.q[0]) * e : 0), z + (V.length ? (o.q.z - F.q[1]) * e : 0), l + (C[j].fait ? 1.8 * doux(0, 0.6, t - C[j].quand) : 0), dt); }
    // le groupe qui court, au milieu de l'image : celui que la lumière va frapper, et un peu du bâtiment vers lequel ils vont
    const but = F ? F.m : H.g >= D.length && C.length && C.every((c) => c.fait) ? null : ((q) => q && [q[0], q[2]])(this.va.toits.trous[G.but]?.vise); if (V.length) {
      const v = V.filter((o) => o.m.meurt !== null).sort((a, b) => a.m.meurt - b.m.meurt)[0] || V[0], m = [0, 1].map((i) => (V.reduce((a, o) => a + (i ? o.q.z : o.q.x), 0) / V.length + (i ? v.q.z : v.q.x)) / 2), d = but ? entre2(m, but) : 1, e = but ? Math.min(0.34, 3.2 / Math.max(1, d)) : 0, x = borne(m[0] + (but ? (but[0] - m[0]) * e : 0), -X, X), z = borne(m[1] + (but ? (but[1] - m[1]) * e : 0) - 0.4, ...Z); this.fin = [x, z, 9]; return this.aller("g" + k, x, z, V[0].m.grand ? 10 : V.length > 3 ? 9.4 : 8.4, dt);
    }
    // personne encore : le chemin par où ils arrivent, jamais le brouillard vide
    if (k >= H.g || de(k).some((o) => o.etat === "attend" || !vu(o))) { const b = but || [0, 0], d = entre2(G.ou, b), e = de(k).some((o) => o.m.grand) ? 0.3 : 0.55; return this.aller("g" + k, borne(G.ou[0] + (b[0] - G.ou[0]) * e, -X, X), borne(G.ou[1] + (b[1] - G.ou[1]) * e, ...Z), 9, dt); }
    // les derniers : on les voit se retourner à la lisière, ou filer entre les arbres
    const E = H.L.filter((o) => o.etat !== "fini" && o.etat !== "battu" && (o.coin || !o.ecarte) && o.q.presence > 0.35 && vu(o)); if (E.length) { const x = E.reduce((a, o) => a + o.q.x, 0) / E.length, z = E.reduce((a, o) => a + o.q.z, 0) / E.length; this.fin = this.dernier || [x, z, 11]; return this.aller("f", x - Math.sign(x) * 1.4, z, 9.6, dt, 36); }
    // plus personne : on recule au-dessus de ce qui vient de se passer
    if (this.fin) this.aller("z", this.fin[0] * 0.8, this.fin[1], 14, dt);
  }
}
