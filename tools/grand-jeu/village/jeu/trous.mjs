// Une ligne par bâtiment qu'une ombre peut abîmer : le trou, ce qui en tombe, et de quoi le réparer. Rien d'autre dans le jeu ne nomme ces bâtiments (toits.mjs, reparation.mjs, vague.mjs lisent cette table).
// ou, r : le centre du trou sur le toit et son rayon ; monte : au sol, là où l'ombre s'arrête avant de monter au toit ; bois : planches et non bottes de paille
// L : largeur du tas ; chevre : le mât de levage, ce qu'il lève (paille ou bois) et combien de morceaux ; sol : où chaque morceau se couche (x, z, tourné), à l'écart des gens ; attend : où l'on attend son tour
// de : le bord du toit d'où ça glisse, quand il y a un plancher dessous ; haut : hauteur du crochet au-dessus du trou ; vue : d'où l'on regarde
export const TROUS = {
  auberge: { ou: [-6.15, 3.72, 7.75], r: 1.7, monte: [-3.3, 8.6], L: 1.8, chevre: { x: -4.75, z: 8.5, quoi: "paille", n: 3 }, sol: [[-4.35, 6.25, 0.12], [-5.35, 4.95, -0.35], [-3.75, 5.45, 0.42]], attend: [-3.45, 6.75], vue: { x: -6.0, z: 8.4, zoom: 0.42 }, haut: 0.55 },
  tour: { ou: [10.3, 8.3, 22.4], r: 1.5, monte: [5.9, 19.6], bois: true, L: 1.7, chevre: { x: 6.75, z: 20.4, quoi: "bois", n: 3 }, sol: [[8.1, 18.7, 0.10], [10.2, 18.9, -0.30], [9.0, 17.6, 0.25]], attend: [5.45, 18.6], vue: { x: 8.6, z: 23.2, zoom: 0.60 }, de: [9.5, 8.65, 21.0], haut: 0.9 },
};
