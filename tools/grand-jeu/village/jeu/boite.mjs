// La boîte aux lettres, entre le puits et le feu. Un petit drapeau se lève et une enveloppe dépasse quand il y a du courrier : ni chiffre, ni bulle.
// Ce qu'elle ouvre est fait ailleurs : on fournit « partie.ouvrirBoite » et l'on appelle « l.boite.lever(oui) ». Sans cela, elle se regarde, et son drapeau remue.
import * as T from "../../chapitre-1/lib/three.mjs"; import { BOIS, VIEUX, mat4 } from "./choses.mjs";
export const BOITE = { x: 4.35, z: 3.55, cap: 0.12, haut: 1.72 }; const OU = [0.37, 1.16, -0.16], COUCHE = -2.75, NOIR = [0.10, 0.08, 0.06], BLEU = [0.20, 0.52, 0.86], CLAIR = [1.30, 1.20, 1.0], TOIT = [[0.34, 0.56, 0.74], [0.27, 0.47, 0.64], [0.32, 0.52, 0.70]], P = new T.Vector3();
// les pièces rejoignent celles de la place (metiers.mjs) : pas un dessin de plus
export function piecesBoite(f, n) {
  const [corps] = n(1, () => {
    f.rondin([0, -0.25, 0.04], [0.02, 0.92, 0.04], 0.068, [1, 1, 1], { n: 8, r2: 0.058 }).barre([-0.20, 0.90, 0.04], [0.20, 0.90, 0.04], 0.12, 0.07, BOIS); for (const s of [-1, 1]) f.barre([s * 0.03, 0.62, 0.04], [s * 0.22, 0.88, 0.04], 0.05, 0.05, BOIS);
    // la caisse, peinte en clair ; le pignon nous regarde, avec la fente dedans
    for (const y of [1.02, 1.18, 1.34]) f.barre([-0.31, y, -0.24], [0.31, y, -0.24], 0.04, 0.155, CLAIR, { haut: [0, 1, 0] }).barre([-0.31, y, 0.30], [0.31, y, 0.30], 0.04, 0.155, CLAIR, { haut: [0, 1, 0] });
    for (const x of [-0.30, 0.30]) for (const y of [1.02, 1.18, 1.34]) f.barre([x, y, -0.22], [x, y, 0.30], 0.04, 0.155, CLAIR); f.barre([-0.32, 0.945, 0.03], [0.32, 0.945, 0.03], 0.60, 0.035, BOIS).barre([-0.21, 1.475, -0.24], [0.21, 1.475, -0.24], 0.04, 0.11, CLAIR, { haut: [0, 1, 0] }).barre([-0.10, 1.57, -0.24], [0.10, 1.57, -0.24], 0.04, 0.08, CLAIR, { haut: [0, 1, 0] });
    f.barre([-0.20, 1.335, -0.264], [0.20, 1.335, -0.264], 0.02, 0.075, NOIR, { mat: "uni", bout: NOIR, haut: [0, 1, 0] }).barre([-0.17, 1.13, -0.268], [0.17, 1.13, -0.268], 0.025, 0.20, BOIS, { haut: [0, 1, 0] }).boule([0.12, 1.13, -0.29], [0.024, 0.024, 0.024], [0.72, 0.58, 0.30], { n: 6, m: 4 });
    // le toit : deux pans peints en bleu, qui descendent à gauche et à droite
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) f.barre([s * (0.075 + k * 0.135), 1.635 - k * 0.115, -0.30], [s * (0.075 + k * 0.135), 1.635 - k * 0.115, 0.37], 0.19, 0.032, TOIT[k], { haut: [s * 0.65, 0.76, 0] }); f.barre([0, 1.69, -0.31], [0, 1.69, 0.38], 0.09, 0.05, TOIT[1]);
  });
  // le drapeau tourne dans le plan que l'on voit, autour de son clou ; il est fait debout
  const [drapeau] = n(1, () => f.barre([0, -0.06, 0], [0, 0.68, 0], 0.036, 0.036, [0.95, 0.78, 0.56]).barre([0.02, 0.555, 0], [0.34, 0.555, 0], 0.024, 0.22, BLEU, { haut: [0, 1, 0], mat: "toile", bout: BLEU, rabat: 0.2 }).boule([0, 0, -0.03], [0.034, 0.034, 0.03], [0.72, 0.58, 0.30], { n: 6, m: 4 }));
  // l'enveloppe sort de la fente, à plat : c'est d'en haut qu'on la voit
  const [lettre] = n(1, () => f.barre([-0.15, 0, 0], [0.15, 0, 0], 0.26, 0.016, [1.7, 1.62, 1.42], { mat: "uni", bout: [1.4, 1.32, 1.12] }).barre([-0.026, 0.014, -0.04], [0.026, 0.014, -0.04], 0.052, 0.014, [0.62, 0.10, 0.08], { mat: "uni", bout: [0.5, 0.08, 0.07] })); return { boite: corps, drapeau, lettre };
}
export class Boite {
  constructor(metiers, ch) { this.m = metiers; const { x, z, cap } = BOITE; this.y = ch.sol(x, z); this.la = mat4(x, this.y, z, cap); this.k = this.but = 0; this.t = 9; metiers.c.mettre(metiers.A.boite, this.la); ch.bloquer([x - 0.2, z - 0.2, x + 0.2, z + 0.2], 1); this.poser(); }
  // il y a du courrier, ou non
  lever(oui) { this.but = oui ? 1 : 0; }
  remuer() { this.t = 0; }
  poser() { const { c, A } = this.m, k = this.k, u = k * k * (3 - 2 * k), secoue = this.t < 0.9 ? Math.sin(this.t * 22) * 0.16 * (1 - this.t / 0.9) : 0; c.mettre(A.drapeau, this.la.clone().multiply(mat4(...OU, 0, 0, COUCHE * (1 - u) + secoue))); if (k > 0.5) c.mettre(A.lettre, this.la.clone().multiply(mat4(0.01, 1.335, -0.30, 0, -0.22))); else c.cacher(A.lettre); }
  avance(dt) { if (this.k === this.but && this.t >= 0.9) return; const d = Math.sign(this.but - this.k) * dt * 1.8; this.k = d > 0 ? Math.min(this.but, this.k + d) : Math.max(this.but, this.k + d); this.t += dt; this.poser(); }
  // 44 points au moins, même vue de loin
  touche(x, y, cam) { const pt = (h) => { P.set(BOITE.x, this.y + h, BOITE.z).project(cam); return P.z > 1 ? null : [(P.x * 0.5 + 0.5) * innerWidth, (0.5 - P.y * 0.5) * innerHeight]; }, a = pt(0.1), b = pt(BOITE.haut); if (!a || !b) return false; const h = a[1] - b[1]; return Math.abs(x - (a[0] + b[0]) / 2) < Math.max(22, h * 0.32) && Math.abs(y - (a[1] + b[1]) / 2) < Math.max(22, h * 0.55); }
}
