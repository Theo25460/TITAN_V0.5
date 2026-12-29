// La tour de guet aux niveaux 1 à 3 : ce que le jeu doit savoir pour la brancher. La ruine reste celle du village ; tour-1.glb remplace le sien, aux mêmes places et dans le même ordre de pose. Monde, en mètres ; h part du sol, y est absolu.
import { P, repere, etapes } from "./places.mjs";
export { allumer } from "./places.mjs";
export const SITE = { x: 9.4, z: 23.4, t: 0.22, base: 1.05 };
const { ici, lieu } = repere(SITE);
// Ruben guette sur le balcon, où la caméra le voit ; au niveau 3 le balcon devient une galerie, dont il fait le tour. « y » : la hauteur absolue de ses pieds (le sol monte sous la tour).
export const LIEUX = { longue_vue: lieu(0.55, -2.5, P, { y: 6.065 }), cor: lieu(0.55, -2.5, P, { y: 6.065 }), galerie_est: lieu(2.5, 0.2, P / 2, { y: 6.065 }), poulie: lieu(-3.1, -3.0, -0.5), echelle: lieu(-0.5, -3.55, 0) };
export const GESTE = { galerie_est: "longue_vue", poulie: "guette", echelle: "debout" };
export const NIVEAU = { galerie_est: 3, poulie: 3 };
export const pieces = () => [];
// Les lanternes du fichier, par niveau, un peu devant leur verre pour éclairer la façade : à donner aux deux places libres de soir.poser, [x, y, z, f]. Le verre lui-même s'allume avec « allumer ».
export const LAMPE = { 1: [{ ...ici(0.63, -2.2), y: 4.6, f: 0.7 }], 2: [{ ...ici(0, -2.75), y: 6.5, f: 1.1 }], 3: [{ ...ici(0, -3.1), y: 6.5, f: 1.2 }, { ...ici(0, -2.3), y: 10.0, f: 0.45 }] };
// Le feu du sommet : la corbeille et ses braises sont dans le fichier, les flammes sont au jeu. Il se voit du brouillard.
export const FEU = { 3: { ...ici(0, 0), y: 12.35, r: 0.5 } };
// La cloche : son pied, et de combien elle peut se balancer sans toucher le bras. Elle ne bouge pas dans le fichier.
export const CLOCHE = { ...ici(2.95, -1.55), y: 7.35 };
export const ETAPES = {
  2: { pose: etapes(4), noms: ["la souche de pierre", "la chambre de guet et son balcon", "le toit pointu", "la cloche, la porte et la bannière"] },
  3: { pose: etapes(7), noms: ["les bras de bois neuf", "le balcon devient galerie", "l'étage de pierre", "les quatre piles", "la corbeille du feu", "le chapeau de la lanterne", "les lanternes et la poulie"] },
};
export const TROU = { 2: { ou: [9.4, 10.17, 21.35], r: 1.26, de: [9.9, 7.9, 21.2], tombe: [0.2, -1], bois: 1 }, 3: { ou: [9.78, 9.67, 20.75], r: 1.2, de: [10.2, 7.9, 20.8], tombe: [0.2, -1], bois: 1 } };
export const REPARER = { 2: [lieu(1.6, -3.3, 0)], 3: [lieu(1.6, -3.9, 0)] };
