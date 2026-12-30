// Les lanternes du village, et les trois pièges posés sur le chemin du lac. Les pièges sont forgés par Thaïs (pieges-forges.mjs) : des lanternes sourdes sur une chaîne, une mâchoire à clochettes, une vasque de braises sous huit lances. Ils retiennent les ombres, la tour fait le reste.
// Les règles ne font pas de différence de nature entre eux : tous arrêtent des monstres et affaiblissent le géant, de plus en plus fort (part 0,4 puis 0,7 puis 1,1 dans nombres.mjs).
import { VIEUX, BOIS, mat4 } from "./choses.mjs"; import { doux } from "./prises.mjs"; import { PiegesForges, NOMS } from "./pieges-forges.mjs";
const P = Math.PI, FER = [0.30, 0.30, 0.33], NOIR = [0.36, 0.30, 0.25], VERRE = [1.35, 1.15, 0.72];
// x, z, de quel côté penche le bras ; H : la hauteur de la flamme, à portée de main
export const LANTERNES = [[3.2, 12.4, P], [1.1, 21.0, 0], [-5.4, 5.6, 0], [5.2, 8.6, 0]], H = 1.86, BRAS = 0.34;
// où est chaque piège, et où se tiennent les ombres qu'il arrête (autour de son milieu)
export const PIEGES = { clochettes: { x: -2.6, z: 22.8, l: 2.15, ou: [[0.1, 0.9], [-1.6, 1.1], [1.7, 1.0], [-0.8, 2.7], [1.0, 2.6]] }, lanternes: { x: -2.7, z: 17.0, l: 2.5, h: 2.42, ou: [[-0.6, 0.9], [1.1, 1.0], [-2.3, 1.2], [0.2, 2.6], [-1.6, 2.8]] }, braises: { x: -0.1, z: 13.6, ou: [[-1.3, 0.7], [1.2, 0.9], [-0.1, 2.0], [-1.7, -1.0], [1.7, -0.8]] } };
// le râtelier où Thaïs les montre, contre la forge ; clos : ce qu'il ferme au sol
export const RATELIER = { x: 7.4, z: -9.7, a: 0.2, clos: [-1.3, -0.45, 1.3, 0.80] };
export function piecesPieges(f, n) {
  const A = {}, boite = (c, k = 1) => { const [x, y, z] = c; f.tour([[0.070 * k, 0.135], [0.036 * k, 0.185], [0.01, 0.19]], NOIR, { n: 8, c, lisse: false }).tour([[0.046 * k, -0.095], [0.046 * k, 0.130]], VERRE, { n: 8, c }).tour([[0.01, -0.125], [0.068 * k, -0.123], [0.064 * k, -0.095], [0.01, -0.095]], NOIR, { n: 8, c, lisse: false }); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) f.barre([x + a * 0.037 * k, y - 0.10, z + b * 0.037 * k], [x + a * 0.037 * k, y + 0.14, z + b * 0.037 * k], 0.010, 0.010, NOIR, { mat: "uni", bout: NOIR }); };
  // une lanterne sur son poteau : le milieu de la lampe est à (0, H, 0)
  A.lampadaire = n(4, () => { f.rondin([-BRAS, -0.25, 0], [-BRAS, H + 0.42, 0], 0.052, [1, 1, 1], { n: 7, r2: 0.042 }).barre([-BRAS - 0.05, H + 0.33, 0], [0.07, H + 0.35, 0], 0.045, 0.045, BOIS).barre([-BRAS + 0.01, H + 0.10, 0], [-0.10, H + 0.33, 0], 0.03, 0.03, VIEUX).barre([0, H + 0.18, 0], [0, H + 0.34, 0], 0.012, 0.012, FER, { mat: "uni", bout: FER }); boite([0, H, 0]); }); return A;
}
// ce que chaque piège posé ferme au sol pour les habitants. Pendant l'attaque, la mâchoire et la chaîne s'ouvrent : les monstres doivent pouvoir marcher dedans
// L'avant reste libre même mâchoire fermée : la horde choisit ses places dès la fiche (horde.mjs, relier), et le piège n'agit que si un monstre s'arrête à moins de 1,70 m. Fermé jusqu'au bout, il ne se déclenchait plus et l'attaque ne finissait jamais
const PIEDS = { lanternes: [[-2.5, 0, 0.12], [2.5, 0, 0.12]], clochettes: [[-1.95, 0.62, 0.10], [1.95, 0.62, 0.10]], braises: [[0, 0, 0.72]] }, DANS = { clochettes: [-1.3, -1.2, 1.3, 0.35] };
export class Pieges {
  constructor(metiers, ch) {
    const { c, A } = metiers; this.m = metiers; this.c = c; this.ch = ch; this.S = (x, z) => ch.sol(x, z); this.f = new PiegesForges(c.m, this.S, PIEGES, RATELIER); this.poses = []; this.la = false;
    this.lampes = LANTERNES.map(([x, z, a], i) => { const X = x - Math.cos(a) * BRAS, Z = z + Math.sin(a) * BRAS, y = this.S(X, Z); c.mettre(A.lampadaire[i], mat4(x, y, z, a)); ch.bloquer([X - 0.05, Z - 0.05, X + 0.05, Z + 0.05], 1); return { x, y: y + H, z, a, pied: [X, Z] }; });
  }
  // noms : ceux que l'on a achetés, chacun séparément, et plusieurs fois le même si on veut (trois au plus) ; les autres ne sont pas au sol. Les formes ne se chargent qu'à la première fois (la promesse rendue)
  poser(noms = NOMS) { for (const p of this.places) this.fermer(p, -1); const r = this.f.poser(noms); this.poses = this.places.map((p) => p.n); for (const p of this.places) this.fermer(p, 1); this.la = this.places.length > 0; return r; }
  // où est chacun, dans l'ordre de noms : { n, x, z }
  get places() { return this.f.places; }
  fermer(p, v) { for (const [x, z, r] of PIEDS[p.n]) this.ch.bloquer([p.x + x - r, p.z + z - r, p.x + x + r, p.z + z + r], v); this.dedans(p, v > 0); }
  dedans(p, clos) { const d = DANS[p.n]; if (!d || !!(this.clos ||= {})[p.id] === clos) return; this.clos[p.id] = clos; this.ch.bloquer([p.x + d[0], p.z + d[1], p.x + d[2], p.z + d[3]], clos ? 1 : -1); }
  // q : l'indice dans noms, ou un nom, pour tous ceux de cette sorte
  ceux(q) { return typeof q === "number" ? [this.places[q]].filter(Boolean) : this.places.filter((p) => p.n === q); }
  // le râtelier de la forge : montré dès qu'elle est reconstruite
  exposer(oui = true, vite = false) { const { x, z, clos: q } = RATELIER; if (!!this.montre !== oui) this.ch.bloquer([x + q[0], z + q[1], x + q[2], z + q[3]], oui ? 1 : -1); this.montre = oui; return this.f.exposer(oui, vite); }
  // ce que la forge sait faire : 1, 2 ou 3 (voir pieges-forges.mjs)
  niveau(n) { this.f.niveau(n); }
  // tout est prêt pour une nouvelle vague
  ranger() { this.f.ranger(); for (const p of this.places) this.dedans(p, true); }
  // au lancement, il s'éveille ; rappelé pendant l'attaque, il agit (vague.mjs l'appelle encore ainsi)
  allumer(q) { for (const p of this.ceux(q)) if (this.f.etat[p.id].arme) this.gerer(p); else { this.f.armer(p.id); this.dedans(p, false); } }
  // les monstres sont dessus : autant de fois qu'il y a de groupes, même avant la fin du mouvement
  agir(q) { for (const p of this.ceux(q)) this.gerer(p); }
  gerer(p) { this.dedans(p, false); this.f.agir(p.id); }
  // l'attaque est finie : il a servi, on le voit
  user(q) { for (const p of this.ceux(q)) { this.f.user(p.id); this.dedans(p, true); } }
  get etat() { return this.f.etat; }
  dessiner() { this.f.sale = true; }
  // les halos des lampes et des braises : [x, y, z, force], pour ombres.mjs
  halos(L, k) { for (const p of this.places) if (p.n !== "clochettes") this.f.halos(p.id, L, k); }
  // la lumière qu'ils donnent : [x, y, z, force]. Deux lampes au plus : « lanternes » (ou 0) demande la plus forte, « braises » (ou 1) la suivante
  lumiere(n) {
    const L = this.places.filter((p) => p.n !== "clochettes").map((p) => { const e = this.f.etat[p.id], l = p.n === "lanternes"; return [p.x, this.S(p.x, p.z) + (l ? 1.5 : 0.95), p.z, (l ? 1.5 : 1.7) * Math.min(1.5, e.lum) * (1 - doux(e.use)) * (e.arme ? 1 : 0.4)]; }).sort((a, b) => b[3] - a[3]);
    return L[n === "braises" || n === 1 ? 1 : 0] || [0, -60, 0, 0];
  }
  avance(dt) { this.f.avance(dt); }
}
