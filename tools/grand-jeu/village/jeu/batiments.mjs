// Les bâtiments du village, dans l'ordre où l'on en parle. En ajouter un : ses formes donnees/<fichier>-0.glb à -3.glb, son modèle (places, étapes, trou) et sa fiche fiche-<nom>.mjs, puis une ligne ici. Rien d'autre dans le jeu ne nomme un bâtiment.
// Une fiche : max (le plus haut niveau dessiné), modele (le module de la finition visuelle : SITE, LIEUX, TROU, FUMEE, pieces) ou site (sa place dans village.json), fichier (le nom de ses formes, si ce n'est pas le sien)
//   vit : la bête qui y habite (une classe avec ouvrir et avance) ; abords(moule) : des pièces en plus autour, comme pieces() du modèle
//   nom, le, de, e (féminin ou pluriel), est (« sont »), toit_ (ce qui se troue, si ce n'est pas un toit), apporte et fini : une phrase par niveau ; haut : la hauteur de l'étiquette ; devant : ce que la caméra regarde ; degage : les arbres et les herbes à enlever [x, z, rayon]
//   reserve : ce qui attend devant (reserve.mjs) ; chantier : d (sa durée en secondes), base (la pose après le déblai), vue, tour (son rayon), haut (sa hauteur, par niveau), mur, fete (x, z, largeur)
//   balai (où il s'appuie), clos (ce qu'il faut contourner), sans (une pièce à ne pas poser)
//   photo : la vue de sa vignette, si le cadrage automatique ne va pas
//   voile : { niveau : [x0, z0, x1, z1] }, l'endroit de derrière qu'il cache ; quand on le regarde de près, son haut s'efface (lieu.mjs, voiler)
//   trou : le toit abîmé et sa réparation (toits.mjs) ; fumees ({ x, z, y absolu ou h au-dessus du sol, force }), lampes ([x, y, z, force] ou { x, z, h, f }) : par niveau ; gestes : { nom : { qui, lieu, des (à partir de quel niveau), f(o) } } (ouvrages.mjs)
import forge from "./fiche-forge.mjs"; import ecurie from "./fiche-ecurie.mjs"; import remparts from "./fiche-remparts.mjs"; import renard from "./fiche-renard.mjs"; import infirmerie from "./fiche-infirmerie.mjs"; import marche from "./fiche-marche.mjs";
const puits = {
  max: 1, nom: "Le puits", le: "le puits", de: "du puits", e: "", apporte: ["Le village aura de l’eau. C’est offert."], fini: ["Le puits est réparé. Le village a de l’eau."], travaux: "Les habitants réparent le puits.", haut: 2.0, devant: { dz: -2.0, zoom: 0.22 },
  reserve: { L: 1.5, pierres: { x: 8.9, z: 2.55, n: 4 }, murs: [[6.40, 4.47, 0.20], [7.46, 4.99, -1.12]], etabli: { x: 4.3, z: 4.5, n: 2 }, toit: { bois: [6.6, 2.0, 5.2] } },
  chantier: { d: 9, base: 0.2, vue: { x: 6.4, z: 6.4, zoom: 0.37 }, tour: 1.4, haut: [1.2], mur: 0.80, pas: 1.0, fond: 0.06, fete: [6.6, 2.1, 5.0] }, photo: [0, 1.25, 0, 6.4, 12, 34, -0.5],
};
const auberge = {
  max: 1, nom: "L’auberge", le: "l’auberge", de: "de l’auberge", e: "e", apporte: ["Un voyageur s’y arrête toutes les deux semaines et te propose une quête.", "Le voyageur te laisse choisir entre deux quêtes.", "Ses quêtes mènent à un lieu caché."], fini: ["L’auberge est ouverte. Un voyageur viendra bientôt.", "L’auberge a grandi.", "L’auberge est finie."], haut: 4.6, devant: { dz: -5.0, zoom: 0.62 },
  reserve: { L: 1.8, pierres: { x: -10.1, z: 2.9, n: 3 }, murs: [[-9.4, 6.22, 0]], etabli: { x: -7.4, z: 2.7, n: 3 }, chevre: { x: -4.75, z: 8.5, quoi: "paille", n: 3 }, toit: { bois: [-8.6, 3.5, 7.6], paille: [-6.9, 4.0, 8.6] } },
  chantier: { d: 13, base: 0.13, vue: { x: -9.2, z: 12.6, zoom: 0.72 }, tour: 4.6, haut: [3.4, 5, 6], mur: 0.86, fete: [-10.4, 1.3, 5.6] }, photo: [0, 2.3, 0, 16.5, 24, 42, 0.28],
  trou: { ou: [-6.15, 3.72, 7.75], r: 1.7, monte: [-3.3, 8.6], L: 1.8, sol: [[-4.35, 6.25, 0.12], [-5.35, 4.95, -0.35], [-3.75, 5.45, 0.42]], attend: [-3.45, 6.75], vue: { x: -6.0, z: 8.4, zoom: 0.42 }, haut: 0.55 },
  fumees: { 1: [{ dx: -2.35, y: 6.5, dz: 0.2, force: 0.8 }] },
};
const tour = {
  max: 1, nom: "La tour de guet", le: "la tour de guet", de: "de la tour", e: "e", apporte: ["Elle éclaire les ombres qui sortent du brouillard et les arrête.", "Sa lumière va plus loin et arrête plus d’ombres.", "Deux lumières arrêtent encore plus d’ombres."], fini: ["La tour est debout. Elle éclaire le lac.", "La tour voit plus loin.", "La tour est finie, avec ses deux lumières."], haut: 3.6, devant: { dz: -3.6, zoom: 0.55 }, devantAbime: { dx: -0.6, dz: -1.2, zoom: 0.66 },
  reserve: { L: 1.7, etabli: { x: 10.3, z: 18.7, n: 3 }, chevre: { x: 6.75, z: 20.4, quoi: "bois", n: 3 }, toit: { bois: [8.8, 5.2, 21.8] } },
  chantier: { d: 12, base: 0.1, vue: { x: 8.2, z: 24.2, zoom: 0.72, couche: { z: 22.4, zoom: 0.62 } }, tour: 2.6, haut: [6, 8, 10], mur: 1.0, fete: [8.7, 16.0, 5.2] }, photo: [0, 3.9, 0, 16.5, 12, 42, 0.35],
  trou: { ou: [10.3, 8.3, 22.4], r: 1.5, monte: [5.9, 19.6], bois: true, L: 1.7, sol: [[8.1, 18.7, 0.10], [10.2, 18.9, -0.30], [9.0, 17.6, 0.25]], attend: [5.45, 18.6], vue: { x: 8.6, z: 23.2, zoom: 0.60 }, de: [9.5, 8.65, 21.0], haut: 0.9 },
};
export const FICHES = { puits, auberge, tour, remparts, forge, ecurie, renard, infirmerie, marche };
for (const [n, f] of Object.entries(FICHES)) { f.max ??= 3; f.fichier ??= n; f.est ??= "est"; f.travaux ??= `Les habitants construisent ${f.le}.`; f.fumees ??= f.modele?.FUMEE; }
// le trou d'un niveau : là où il est (la forme), et de quoi le réparer (la fiche)
export function trouDe(n, niveau) { const f = FICHES[n], t = f.modele?.TROU, q = t && (t.ou ? t : t[niveau]); return f.trou && { bois: true, chevre: f.reserve.chevre, ...q, ...f.trou, ...f.trou[niveau] }; }
