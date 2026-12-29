// Se défendre : ce que les habitants prennent au râtelier de la place, ce qu'ils en font, et comment ils le rapportent. Le héron est dans attaque.mjs.
import * as T from "../../chapitre-1/lib/three.mjs"; import { BOIS, LIEN, mat4 } from "./choses.mjs"; import { cadre, dev, gau, haut, doux } from "./prises.mjs";
const P = Math.PI, V3 = T.Vector3, CUIVRE = [0.86, 0.47, 0.25], SUIE = [0.24, 0.18, 0.15], FER = [0.60, 0.62, 0.66], CLAIR = [0.95, 0.76, 0.56], CORDE = [0.84, 0.70, 0.48], BRINS = 16;
// le râtelier : une barre entre deux poteaux ; on se tient derrière, tourné vers le feu. X : où pend chaque casserole ; rouleau : la corde, au bout
export const RATELIER = { x: 1.55, z: 4.72, l: 2.3, h: 1.44, X: [0.92, 1.62, 2.32], rouleau: 0.31 }, DERRIERE = 0.50;
// où l'on se met pour faire face : les casseroles en arc ; la corde en travers du chemin (celui qui a le rouleau, celui qui tient le bout)
export const FACE = { bruit: [[-1.35, 4.75], [-2.55, 3.75], [-4.75, 3.55]], corde: [[-4.75, 3.95], [-1.45, 4.55]] };
export function pieces(f, n, fixe) {
  const R = RATELIER; fixe(R.x, R.z, 0, (f) => { for (const s of [-1, 1]) f.rondin([s * R.l / 2, -0.25, 0], [s * R.l / 2, R.h + 0.07, 0], 0.052, [1, 1, 1], { n: 7, r2: 0.044 }); f.barre([-R.l / 2 - 0.10, R.h, 0], [R.l / 2 + 0.05, R.h, 0], 0.05, 0.05, BOIS); for (const x of [...R.X, R.rouleau]) f.barre([x - R.x, R.h - 0.02, 0.01], [x - R.x, R.h - 0.055, 0.052], 0.014, 0.014, FER, { mat: "uni", bout: FER }); for (const x of R.X) f.barre([x + 0.25 - R.x, R.h - 0.02, 0.01], [x + 0.25 - R.x, R.h - 0.055, 0.052], 0.012, 0.012, FER, { mat: "uni", bout: FER }); });
  // une casserole : le manche le long de y, la main en 0, le fond du côté +z
  return { casserole: n(3, () => { const d = f.ici; f.tour([[0.0005, 0.065], [0.135, 0.065], [0.150, 0.045], [0.150, -0.065], [0.139, -0.065], [0.132, 0.045], [0.0005, 0.050]].map(([r, y]) => [r, -y]).reverse(), [SUIE, SUIE, CUIVRE.map((v) => v * 0.7), CUIVRE, CUIVRE, CUIVRE.map((v) => v * 0.8), CUIVRE.map((v) => v * 0.62)], { n: 14, lisse: false }); f.bouger(d, new T.Matrix4().makeRotationX(-P / 2).setPosition(0, 0.31, 0)); f.barre([0, -0.09, 0], [0, 0.175, 0], 0.030, 0.016, FER, { mat: "uni", bout: FER }); }),
    louche: n(3, () => f.barre([0, -0.09, 0], [0, 0.29, 0], 0.024, 0.018, CLAIR).boule([0, 0.325, 0], [0.048, 0.045, 0.048], FER, { n: 8, m: 5 })),
    // la corde : un rouleau de quatre tours, et les brins qu'on en tire
    rouleau: n(1, () => { for (let k = 0; k < 4; k++) { const d = f.ici; f.tour([[0.125, -0.016], [0.150, 0], [0.125, 0.016], [0.112, 0], [0.125, -0.016]], k % 2 ? CORDE : CORDE.map((v) => v * 0.8), { n: 14, sx: 0.86 + 0.05 * k, sz: 1.12 }); f.bouger(d, new T.Matrix4().makeRotationX(P / 2 + (k - 1.5) * 0.06).setPosition(0.006 * k, -0.155, (k - 1.5) * 0.027)); } f.barre([-0.03, -0.02, 0], [0.03, -0.02, 0], 0.13, 0.03, LIEN, { mat: "uni", bout: LIEN }); })[0],
    brin: n(BRINS, (i) => f.barre([-0.01, 0, 0], [1.01, 0, 0], 0.030, 0.030, i % 2 ? CORDE : CORDE.map((v) => v * 0.72), { mat: "uni", bout: CORDE })) };
}
const tourne = (ey, ez) => new T.Quaternion().setFromRotationMatrix((() => { const y = new V3(...ey).normalize(), x = y.clone().cross(new V3(...ez)).normalize(); return new T.Matrix4().makeBasis(x, y, x.clone().cross(y)); })());
// comment on tient chaque chose, le corps tourné vers +z : pendant la course, puis pour taper, puis les bras en l'air
const TENUE = { casserole: { va: tourne([0.10, -0.95, 0.28], [1, 0, 0]), tape: tourne([-0.36, 0.10, 0.90], [0, 1, 0]), joie: tourne([0.25, 0.92, 0.2], [0, 0, 1]) }, louche: { va: tourne([-0.05, -0.88, 0.45], [0, 0, 1]), tape: tourne([0.22, 0.5, 0.84], [0, -0.84, 0.5]), joie: tourne([-0.25, 0.92, 0.2], [0, 0, 1]) } };
const PEND = tourne([0, 1, 0], [1, 0, 0.35]);                                 // le rouleau pend droit sous la main
export class Defense {
  constructor(jeu) { this.jeu = jeu; this.noms = []; const { metiers } = jeu; this.c = metiers.c; this.A = metiers.A.defense; this.y = jeu.ch.sol(RATELIER.x, RATELIER.z) + RATELIER.h; this.corde = null; this.V = Array.from({ length: 5 }, () => new V3()); const R = RATELIER; this.barre = [R.x - R.l / 2 - 0.1, R.z - 0.1, R.x + R.l / 2 + 0.05, R.z + 0.1]; jeu.ch.bloquer(this.barre, 1); this.ranger(); }
  // chaque chose à son crochet
  ou(quoi, k) { const { X, z, rouleau } = RATELIER, y = this.y; return quoi === "casserole" ? cadre(X[k], y - 0.13, z + 0.055, [1, 0, 0], [0, -1, 0]) : quoi === "louche" ? cadre(X[k] + 0.25, y - 0.13, z + 0.055, [-1, 0, 0], [0, -1, 0]) : mat4(rouleau, y - 0.035, z + 0.055); }
  ranger() { const { c, A } = this; A.casserole.forEach((i, k) => c.mettre(i, this.ou("casserole", k))); A.louche.forEach((i, k) => c.mettre(i, this.ou("louche", k))); c.mettre(A.rouleau, this.ou("rouleau")); c.cacher(...A.brin); }
  // les pieds, derrière le râtelier, pour avoir l'objet en face
  devant(x) { return [x, RATELIER.z + DERRIERE]; }
  // on arrive par derrière, on repart par derrière : personne ne longe la barre au travers des autres
  venir(S, o = {}) { return [{ aller: [S[0], S[1] + 0.95], par: "course", ...o, fin: undefined }, { aller: S, ...o }]; }
  plan(choix, n, k, etat) { return this["f_" + choix](n, k, etat); }
  // ------------------------------------------------------------------ faire du bruit : une casserole, une louche, et on tape dessus
  f_bruit(n, k, etat) {
    const { c, A } = this, { h, sons, pou } = this.jeu, i = A.casserole[k], j = A.louche[k], ici = FACE.bruit[k], S = this.devant(RATELIER.X[k] + 0.125), pr = h.prises, L = [0, 0, 0], R = [0, 0, 0], cap = () => etat.vers(ici); this.pris ||= {};
    const poser = (p, nom, plus = {}) => { pr.changer(p, i, { sorte: "L", base: TENUE.casserole[nom], fondu: 0.35, ...plus }); pr.changer(p, j, { sorte: "R", base: TENUE.louche[nom], fondu: 0.35, ...plus }); }, fond = (p, o) => { const q = pr.port(p, i); return o.set(0, 0.31, 0.066).applyMatrix4(q ? q.N : c.ou[i]); };
    const coup = (t) => ({ k: t + 0.71, avant: 0.20, tient: 0.03, apres: 0.16, nom: "defense", sansSuite: 1, frappe: { i: j, pointe: [0, 0.325, 0.045], axe: [0, 0, 1], manche: [0, 1, 0], deux: 1, vers: () => new V3(0, -1, 0), tenu: (p) => dev(p.cap).add(gau(p.cap, 0.28)).add(haut(0.22)), cible: fond, sur: () => [c, i] }, fait: (p) => { const o = fond(p, new V3()); sons.jouer("seau", { g: 1.0, x: o.x, z: o.z, vitesse: 1.45 + 0.16 * k + Math.random() * 0.12 }); pou.bruit(o.x, o.y + 0.10, o.z); } });
    return [...this.venir(S, { dit: "defense" }), { faire: "ouvrage", vitesse: 1.5, tours: 1, cap: P, dit: "defense", touches: [{ k: 0.42, avant: 0.34, tient: 0.03, nom: "defense", prend: { c, i, sorte: "L", L, base: TENUE.casserole.va, fondu: 0.4, rentre: () => c.mettre(i, this.ou("casserole", k)) } }, { k: 0.50, avant: 0.34, tient: 0.03, nom: "defense", prend: { c, i: j, sorte: "R", R, base: TENUE.louche.va, fondu: 0.4, rentre: () => c.mettre(j, this.ou("louche", k)) } }] },
      { aller: [S[0], S[1] + 0.6], dit: "defense" }, { aller: ici, par: "course", dit: "defense", fin: () => etat.arrive(n) }, { faire: "guette", cap, d: 99, dit: "defense", attend: () => etat.agit },
      { faire: "marteau", vitesse: 1.62 + 0.13 * k, cap, d: 99, dit: "defense", debut: (p) => poser(p, "tape"), attend: () => etat.calme, touches: Array.from({ length: 40 }, (_, t) => coup(t)) },
      { faire: etat.bonne ? "joie" : "guette", cap, d: 99, dit: etat.bonne ? "joie" : "defense", debut: (p) => poser(p, etat.bonne ? "joie" : "va"), attend: () => etat.fini }];
  }
  // on raccroche tout, puis on retourne à son ouvrage
  retour(n) {
    const p = this.jeu.h.par[n], { c, A } = this, { h, sons } = this.jeu, k = A.casserole.findIndex((i) => h.prises.port(p, i)), L = [0, 0, 0]; if (this.corde?.noms.includes(n)) return this.enrouler(n); if (k < 0) return [];
    return [{ faire: "debout", d: 0.3 + 0.8 * this.rang(n), dit: "marche", debut: (q) => { h.prises.changer(q, A.casserole[k], { sorte: "L", base: TENUE.casserole.va, fondu: 0.4 }); h.prises.changer(q, A.louche[k], { sorte: "R", base: TENUE.louche.va, fondu: 0.4 }); } }, { aller: [RATELIER.X[k] + 0.125, RATELIER.z + DERRIERE + 0.95], dit: "marche" }, { aller: this.devant(RATELIER.X[k] + 0.125), dit: "marche" }, { faire: "ouvrage", tours: 1, vitesse: 1, cap: P, dit: "marche", touches: [{ k: 0.42, avant: 0.34, tient: 0.03, nom: "range", pose: { c, i: A.casserole[k], L, ou: () => this.ou("casserole", k) }, fait: (q) => sons.jouer("seau", { g: 0.4, x: q.x, z: q.z, vitesse: 1.5 }) }, { k: 0.56, avant: 0.34, tient: 0.03, nom: "range", pose: { c, i: A.louche[k], R: L, ou: () => this.ou("louche", k) } }] }, { aller: [RATELIER.X[k] + 0.125, RATELIER.z + DERRIERE + 0.7], dit: "marche" }];
  }
  // le plus près du râtelier rentre le premier
  rang(n) { const { h } = this.jeu, d = (q) => Math.hypot(h.par[q].x - RATELIER.x, h.par[q].z - RATELIER.z); return this.noms.filter((q) => d(q) < d(n)).length; }
  // cette personne a encore la corde ou une casserole à raccrocher
  occupe(n) { return !!this.corde?.noms.includes(n); }
  // ------------------------------------------------------------------ tendre une corde : l'un porte le rouleau, l'autre tire le bout
  f_corde(n, k, etat) {
    const { c, A } = this, i = A.rouleau, ici = FACE.corde[k], q = (this.corde ||= { noms: [], la: 0, tenue: 0, tendue: 0, bout: 0 }), S = this.devant(RATELIER.rouleau + (k ? 0.31 : -0.27)), cap = () => etat.vers(ici) + (k ? -0.42 : 0.42); q.noms[k] = n;
    // le bas du rouleau, d'où part la corde ; les mains sur la corde tendue : la main de dehors, puis celle du dedans
    const bas = (o) => o.set(0.02, -0.30, 0).applyMatrix4(c.ou[i]), s = k ? 1 : -1, tenir = (dehors) => (p, o) => { const e = Math.sin(this.jeu.m.t * 9 + k) * (etat.agit && !etat.calme ? 0.085 : 0.012), d = dev(p.cap, dehors ? 0.30 : 0.36), g = gau(p.cap, s * (dehors ? 0.17 : -0.20)); return o.set(p.x + d.x + g.x, p.y + 1.06 + e * (dehors ? 0.7 : 1), p.z + d.z + g.z); };
    const mains = k ? { L: tenir(1), R: tenir(0) } : { R: tenir(1), L: tenir(0) };
    return [...this.venir(S, { dit: "defense", fin: () => q.la++ }), { faire: "guette", cap: P, d: 9, dit: "defense", attend: () => q.la > 1 },
      { faire: "ouvrage", vitesse: 1.4, tours: 1, cap: P, dit: "defense", touches: [k ? { k: 0.50, avant: 0.34, tient: 0.04, apres: 0.25, nom: "defense", va: { c, i, L: [0, 0, 0], ou: () => c.ou[i], cible: (_, o) => bas(o), mesure: () => this.jeu.h.par[n].membres.L[3].getWorldPosition(this.V[0]).distanceTo(bas(this.V[1])) }, sansSuite: 1, mains: { L: (_, o) => bas(o) }, fait: () => { q.tenue = 1; } } : { k: 0.62, avant: 0.36, tient: 0.03, apres: 0.25, nom: "defense", prend: { c, i, sorte: "R", R: [0, 0, 0], base: PEND, fondu: 0.5, rentre: () => c.mettre(i, this.ou("rouleau")) } }] },
      { aller: [S[0] - 0.1, S[1] + 0.6], dit: "defense" }, { aller: ici, par: "course", dit: "defense", fin: () => { q.pret = (q.pret || 0) + 1; etat.arrive(n); } },
      { faire: "guette", cap, d: 99, dit: "defense", attend: () => etat.fini, touches: [{ k: 0.16, avant: 0.16, tient: 99, apres: 0.2, mains }], pendant: () => { if (q.pret > 1) q.but = 1; } }];
  }
  enrouler(n) {
    const { c, A } = this, q = this.corde, k = q.noms.indexOf(n), i = A.rouleau, S = this.devant(RATELIER.rouleau + (k ? 0.31 : -0.27)), bas = (o) => o.set(0.02, -0.30, 0).applyMatrix4(c.ou[i]); q.but = 0; q.la = 0;
    return [{ aller: [S[0], S[1] + 0.95], dit: "marche" }, { aller: S, dit: "marche", fin: () => q.la++ }, { faire: "debout", cap: P, d: 9, dit: "marche", attend: (p) => q.la > 1 || p.t > 9 },
      { faire: "ouvrage", tours: 1, vitesse: 1, cap: P, dit: "marche", touches: [k ? { k: 0.68, avant: 0.34, tient: 0.02, apres: 0.2, mains: { L: (_, o) => bas(o) }, fait: () => this.lacherCorde() } : { k: 0.42, avant: 0.36, tient: 0.03, nom: "range", pose: { c, i, R: [0, 0, 0], ou: () => this.ou("rouleau") } }] }];
  }
  lacherCorde() { this.corde = null; this.c.cacher(...this.A.brin); }
  // la corde passe dans les mains, là où elles sont vraiment, une fois les bras posés : appelé après les habitants
  suivre(dt) {
    const q = this.corde; if (!q?.tenue) return; const { h, m, ch } = this.jeu, [a, b] = q.noms.map((n) => h.par[n]), { c, A } = this; const porte = !!h.prises.port(a, A.rouleau); if (porte) q.prise = 1; else if (q.prise && q.but !== 0) return this.lacherCorde(); q.tendue += Math.sign((q.but || 0) - q.tendue) * Math.min(Math.abs((q.but || 0) - q.tendue), dt / 0.5);
    for (const p of [a, b]) p.racine.updateWorldMatrix(true, true); const [D, E, F, G, X] = this.V, w = doux(q.tendue), L = h.prises.port(a, A.rouleau); if (L && w > 0) { const M = c.ou[A.rouleau].clone(), o = D.setFromMatrixPosition(M).lerp(a.membres.R[3].getWorldPosition(X), w); c.mettre(A.rouleau, M.setPosition(o.x, o.y, o.z)); }                                 // le rouleau pend sous la main qui tient la corde
    L ? D.set(0.02, -0.30, 0).applyMatrix4(c.ou[A.rouleau]).lerp(a.membres.R[3].getWorldPosition(X), w) : D.set(0.02, -0.30, 0).applyMatrix4(c.ou[A.rouleau]); b.membres.L[3].getWorldPosition(G); E.copy(D).lerp(G, 0.10); F.copy(D).lerp(G, 0.90); E.lerp(a.membres.L[3].getWorldPosition(X), w); F.lerp(b.membres.R[3].getWorldPosition(X), w);
    // de main en main ; au milieu elle pend un peu, et elle bat quand on la secoue
    const l = E.distanceTo(F), creux = (0.10 + 0.05 * l) * (1 - 0.72 * w), N = BRINS, pts = [D.clone()]; for (let k = 0; k <= N - 2; k++) { const u = k / (N - 2), o = E.clone().lerp(F, u); o.y -= creux * 4 * u * (1 - u) - Math.sin(P * u) * Math.sin(m.t * 17 + u * 8) * 0.05 * w * (this.agite ? 1 : 0.1); o.y = Math.max(o.y, ch.sol(o.x, o.z) + 0.03); pts.push(o); } pts.push(G.clone()); const S = new V3(), Q = new T.Quaternion(), M = new T.Matrix4(), U = new V3(1, 0, 0); A.brin.forEach((i, k) => { S.subVectors(pts[k + 1], pts[k]); const e = S.length(); Q.setFromUnitVectors(U, S.divideScalar(e || 1)); c.mettre(i, M.compose(pts[k], Q, new V3(Math.max(e, 0.01), 1, 1))); });
  }
}
