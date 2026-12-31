// L'écurie, sur la grange de l'entrée : ce que le jeu doit savoir pour la brancher. Monde du village, en mètres ; h part du sol, y est absolu.
import { P, repere, atelier, etapes, TON } from "./places.mjs";
export { allumer } from "./places.mjs";
export const SITE = { x: 8.2, z: -19.5, t: 0.1, base: 0.95 };
const { ici, lieu } = repere(SITE);
// La lanterne de la grande porte (niveau 3), un peu devant son verre : pour une place libre de soir.poser, [x, y, z, f].
export const LAMPE = { 3: [{ ...ici(-2.14, -2.85), y: 2.8, f: 0.8 }] };
// Des gestes que tout le monde connaît déjà : balayer la cour, verser l'eau, hisser le foin, étriller la selle.
export const LIEUX = { balayer: lieu(1.9, -3.05, P), abreuver: lieu(2.75, -3.42, P), hisser: lieu(-1.0, -4.05, 0), cirer: lieu(0.92, -4.1, -P / 2), brosser: lieu(2.0, -3.68, 0), brosser_ane: lieu(2.0, -3.68, 0) };
// Où se tiennent les bêtes : le geste, la place, le cap. L'âne de Joren est là dès le niveau 1 (stalle 1), le cheval arrive au niveau 2 (stalle 2). « brosse » et le « brosser » ou « brosser_ane » de Joren partent au même instant.
const bete = (qui, geste, niveau, x, z, cap) => ({ qui, geste, niveau, ...lieu(x, z, cap) });
export const BETES = {
  porte_ane: bete("ane", "porte", 1, 1.45, -1.12, P), abreuvoir_ane: bete("ane", "manger", 1, 3.05, -2.76, P), pansage_ane: bete("ane", "brosse", 1, 1.9, -2.98, P / 2), pre_ane: bete("ane", "brouter", 1, 5.4, -3.9, P + 0.7), refus: bete("ane", "refuse", 1, 1.95, -3.1, 0),
  porte_cheval: bete("cheval", "porte", 2, 2.85, -0.95, P), abreuvoir_cheval: bete("cheval", "manger", 2, 3.05, -2.58, P), pansage_cheval: bete("cheval", "brosse", 2, 1.9, -2.955, P / 2), pre_cheval: bete("cheval", "brouter", 2, 5.4, -3.9, P + 0.7),
};
export const GESTE = { balayer: "balayer", abreuver: "pencher", hisser: "tirer", cirer: "ouvrage" };
export const CONTACT = {
  balayer: { t: [], ou: [0, 0.02, 0.62], outil: "balai", change: "les brins de paille partent un à un vers la barrière" },
  abreuver: { t: [1.5], ou: [-0.1, 0.4, 0.42], outil: "seau", change: "le seau se vide, l'eau de l'auge remue" },
  hisser: { t: [0.95], ou: [0, 1.15, 0.37], outil: null, change: "à partir du niveau 2 : la botte (piece « botte ») monte de 0,4 m par tirée, jusqu'à la porte à foin", niveaux: [2, 3] },
  cirer: { t: [0.45, 1.55], ou: [0, 1.13, 0.4], outil: "chiffon", change: "rien ne se voit : on passe à la seconde selle" },
};
export const FEU = {}, FUMEE = {};
export const ETAPES = {
  1: { pose: etapes(1, 1), noms: ["deux stalles, un enclos, une meule"] },
  2: { pose: etapes(4), noms: ["la charpente", "les murs de planches", "les bardeaux", "la poulie et la grande porte"] },
  3: { pose: etapes(7), noms: ["la remise", "le chariot", "les bardeaux des stalles", "le pigeonnier", "la girouette", "l'auge de pierre et le pavé", "le portique"] },
};
export const TROU = { 1: { ou: [10.23, 3.55, -20.31], r: 1.15, de: [10.1, 3.2, -21.6], tombe: [0, -1], bois: 1 }, 2: { ou: [8.02, 4.67, -20.59], r: 1.2, de: [8.6, 3.6, -21.6], tombe: [0.6, -1], bois: 1 }, 3: { ou: [8.02, 4.67, -20.59], r: 1.2, de: [8.6, 3.6, -21.6], tombe: [0.6, -1], bois: 1 } };
const rep = [lieu(-0.6, -3.1, 0), lieu(0.6, -3.0, -0.3), lieu(-2.0, -3.9, 0.4)]; export const REPARER = { 1: [lieu(2.0, -2.9, 0), lieu(1.0, -2.8, 0.4)], 2: rep, 3: rep };
export function pieces(f) {
  const { L, met, tige, uni, bloc } = atelier(f, SITE.t), { FER, SOMBRE, BOIS, VIEUX, NEUF, CUIR, EAU } = TON, PAILLE = [1.24, 1.02, 0.52];
  const seau = (plein) => { f.tour([[0.02, 0], [0.115, 0], [0.150, 0.285], [0.138, 0.285], [0.12, plein ? 0.22 : 0.04], [0.02, plein ? 0.22 : 0.04]], [BOIS, BOIS, BOIS, VIEUX, plein ? EAU : VIEUX, plein ? EAU : VIEUX], { n: 10, mat: "bois" }); f.tour([[0.142, 0.17], [0.147, 0.185], [0.144, 0.2]], SOMBRE, { n: 10 }); };
  met("seau", ici(2.2, -3.75), () => seau(1)); met("seau", ici(0.75, -2.5), () => seau(0));
  // la selle, à cheval sur la lisse de l'enclos, son tapis bleu dessous
  const selle = { ...ici(0.4, -4.04), cap: SITE.t + P / 2 + 0.05 };
  met("selle", selle, () => {
    f.faces([[-0.24, 0.02, 0.05], [0.24, 0.02, 0.05], [0.26, -0.34, 0.17], [-0.26, -0.34, 0.17], [-0.24, 0.02, -0.05], [0.24, 0.02, -0.05], [0.26, -0.34, -0.17], [-0.26, -0.34, -0.17]], [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4]], () => [0, 0], "toile", [0.34, 0.52, 0.78]);
    f.boule([0, 0.07, 0], [0.19, 0.055, 0.12], CUIR, { n: 9, m: 5 }); f.boule([-0.17, 0.13, 0], [0.045, 0.075, 0.11], CUIR, { n: 7, m: 4 }); f.boule([0.17, 0.14, 0], [0.035, 0.07, 0.05], CUIR, { n: 6, m: 4 });
    for (const s of [-1, 1]) { f.barre([0.02, 0.05, s * 0.10], [0.02, -0.26, s * 0.20], 0.17, 0.02, CUIR, uni(CUIR)); tige([0.03, -0.22, s * 0.215], [0.03, -0.42, s * 0.225], 0.008, SOMBRE, 0.008, 4); bloc(0.03, -0.43, s * 0.225, 0.10, 0.018, 0.05, FER); }
  }, { h: 1.0 });
  // la brouette de fumier et de paille, et sa fourche plantée dedans
  met("brouette", { ...ici(-0.35, -3.55), cap: SITE.t + 0.55 }, () => {
    f.barre([-0.27, 0.42, 0], [0.27, 0.42, 0], 0.62, 0.03, VIEUX); for (const s of [-1, 1]) { f.barre([s * 0.28, 0.53, -0.32], [s * 0.28, 0.53, 0.32], 0.03, 0.22, BOIS); f.barre([s * 0.22, 0.40, 0.42], [s * 0.30, 0.52, -0.95], 0.05, 0.05, BOIS); f.barre([s * 0.25, 0.40, -0.26], [s * 0.26, -0.03, -0.32], 0.05, 0.05, VIEUX); }
    f.barre([-0.27, 0.53, 0.32], [0.27, 0.53, 0.32], 0.03, 0.22, BOIS); tige([-0.035, 0.2, 0.50], [0.035, 0.2, 0.50], 0.20, VIEUX, 0.20, 10); f.boule([0, 0.60, -0.02], [0.25, 0.15, 0.28], PAILLE, { n: 8, m: 5, mat: "chaume" });
    tige([0.05, 0.66, 0.05], [0.28, 1.72, -0.30], 0.015, BOIS, 0.017, 5);
  });
  // le balai et la fourche, appuyés au poteau des stalles
  met("balai", { ...ici(2.2, -2.08), cap: SITE.t }, () => { const G = [0.50, 0.40, 0.28]; tige([0.02, 0.34, -0.10], [0, 1.50, 0.17], 0.020, VIEUX, 0.017, 6); for (let k = -4; k <= 4; k++) tige([0.03 * k, 0.0, -0.17 - 0.02 * (k % 2)], [0.012 * k, 0.40, -0.085], 0.020, G, 0.013, 4); for (const y of [0.33, 0.39]) f.barre([-0.062, y, -0.096 + 0.2 * (y - 0.33)], [0.062, y, -0.096 + 0.2 * (y - 0.33)], 0.055, 0.018, SOMBRE); });   // un balai de brindilles, posé sur ses brins, le manche contre le poteau
  met("fourche", { ...ici(3.95, -0.75), cap: SITE.t }, () => { tige([0, 0.35, -0.12], [0, 1.7, 0.30], 0.015, BOIS, 0.017, 5); for (const x of [-0.09, 0, 0.09]) tige([x * 0.4, 0.38, -0.11], [x, 0.0, -0.24], 0.009, FER, 0.005, 4); });
  for (let k = 0; k < 8; k++) met("brins", { ...ici(1.2 + 0.28 * k, -3.45 - 0.16 * (k % 3)), cap: k * 1.3 }, () => { for (let j = 0; j < 4; j++) f.barre([-0.09 + 0.02 * j, 0.012 + 0.004 * j, 0.05 * j - 0.08], [0.09, 0.016, 0.04 * j - 0.04 * (j % 2)], 0.014, 0.006, NEUF, uni(PAILLE)); });
  return L;
}
