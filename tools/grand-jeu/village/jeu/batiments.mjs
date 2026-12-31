// Les bâtiments du village, dans l'ordre où l'on en parle. En ajouter un : ses formes donnees/<fichier>-0.glb à -3.glb, son modèle (places, étapes, trou) et sa fiche fiche-<nom>.mjs, puis une ligne ici. Rien d'autre dans le jeu ne nomme un bâtiment.
// Une fiche : max (le plus haut niveau dessiné), modele (le module de la finition visuelle : SITE, LIEUX, TROU, FUMEE, pieces) ou site (sa place dans village.json), fichier (le nom de ses formes, si ce n'est pas le sien)
//   vit : la bête qui y habite (une classe avec ouvrir et avance) ; abords(moule) : des pièces en plus autour, comme pieces() du modèle
//   nom, le, de, e (féminin ou pluriel), est (« sont »), toit_ (ce qui se troue, si ce n'est pas un toit), apporte et fini : une phrase par niveau ; haut : la hauteur de l'étiquette ; devant : ce que la caméra regarde ; degage : les arbres et les herbes à enlever [x, z, rayon]
//   reserve : ce qui attend devant (reserve.mjs) ; chantier : d (sa durée en secondes), base (la pose après le déblai), vue, tour (son rayon), haut (sa hauteur, par niveau), mur, fete (x, z, largeur)
//   balai (où il s'appuie), clos (ce qu'il faut contourner), sans (une pièce à ne pas poser)
//   photo : la vue de sa vignette, si le cadrage automatique ne va pas
//   voile : { niveau : [x0, z0, x1, z1, zoom] }, l'endroit de derrière qu'il cache ; quand on le regarde de près (zoom : jusqu'où, 0,56 sinon), son haut s'efface (lieu.mjs, voiler) ; voileBas : à partir de quelle hauteur, 1,10 m sinon
//   trou : le toit abîmé et sa réparation (toits.mjs) ; fumees ({ x, z, y absolu ou h au-dessus du sol, force }), lampes ([x, y, z, force] ou { x, z, h, f }) : par niveau ; gestes : { nom : { qui, lieu, des (à partir de quel niveau), f(o) } } (ouvrages.mjs). etage : le nom, dans etages, de l'endroit où l'on monte pour ce geste : { bas : [x, z], haut : [x, z, y], d } (vie.mjs, monter)
//   faisceau (la tour) : d'où part chaque lumière, par niveau
import forge from "./fiche-forge.mjs"; import ecurie from "./fiche-ecurie.mjs"; import remparts from "./fiche-remparts.mjs"; import renard from "./fiche-renard.mjs"; import infirmerie from "./fiche-infirmerie.mjs"; import marche from "./fiche-marche.mjs"; import auberge from "./fiche-auberge.mjs"; import tour from "./fiche-tour.mjs"; import four from "./fiche-four.mjs"; import moulin from "./fiche-moulin.mjs"; import scene from "./fiche-scene.mjs";
const puits = {
  max: 1, nom: "Le puits", le: "le puits", de: "du puits", e: "", apporte: ["Le village aura de l’eau. C’est offert."], fini: ["Le puits est réparé. Le village a de l’eau."], travaux: "Les habitants réparent le puits.", haut: 2.0, devant: { dz: -2.0, zoom: 0.22 },
  reserve: { L: 1.5, pierres: { x: 8.9, z: 2.55, n: 4 }, murs: [[6.40, 4.47, 0.20], [7.46, 4.99, -1.12]], etabli: { x: 4.3, z: 4.5, n: 2 }, toit: { bois: [6.6, 2.0, 5.2] } },
  chantier: { d: 9, base: 0.2, vue: { x: 6.4, z: 6.4, zoom: 0.37 }, tour: 1.4, haut: [1.2], mur: 0.80, pas: 1.0, fond: 0.06, fete: [6.6, 2.1, 5.0] },
  // les règles ne cassent jamais le puits (vague.mjs, village) ; ses dégâts sont prêts si elles changent
  trou: { 1: { ou: [6.6, 2.7, 5.4], r: 0.6 }, L: 1.5, chevre: { x: 9.0, z: 2.6, quoi: "bois", n: 3 }, sol: [[6.3, 1.8, 0.10], [7.4, 1.3, -0.30], [5.7, 0.9, 0.40]], attend: [7.6, 0.4], vue: { x: 6.6, z: 5.2, zoom: 0.34 }, haut: 0.4 }, photo: [0, 1.25, 0, 6.4, 12, 34, -0.5],
};
export const FICHES = { puits, auberge, tour, remparts, forge, ecurie, renard, infirmerie, marche, four, moulin, scene };
// ce qui change avec le niveau que l'on bâtit : reserve et chantier disent la règle, puis l'exception, { …, 2: { … } }
export const plan = (f, quoi, niveau) => ({ ...f[quoi], ...f[quoi][niveau] });
for (const [n, f] of Object.entries(FICHES)) { f.max ??= 3; f.fichier ??= n; f.est ??= "est"; f.travaux ??= `Les habitants construisent ${f.le}.`; f.fumees ??= f.modele?.FUMEE; }
// le trou d'un niveau : là où il est (la forme), et de quoi le réparer (la fiche)
export function trouDe(n, niveau) { const f = FICHES[n], t = f.modele?.TROU, q = t && (t.ou ? t : t[niveau]); return f.trou && { bois: true, chevre: f.reserve.chevre, ...q, ...f.trou, ...f.trou[niveau] }; }
