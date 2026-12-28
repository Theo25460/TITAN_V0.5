// La nuit de la fin : ce que l'on voit une fois le compte fait, une image après l'autre, au toucher. Quarante secondes.
// Une fonction pure : l'état de l'Atlas et la liste des habitants du village entrent, des phrases sortent. Ni horloge, ni hasard, ni réseau.
//   nuit(etat, ["odile", "tomaz"]) → [{ id: "dort", textes: ["…"] }, …]
// Chaque personne a la sienne, et aucune n'est incomplète : là où rien n'a été fait, il y a une phrase, jamais un blanc ni un reproche.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Atlas = require("../../../js/core/atlas-moteur.js"), P = require("./atlas-cime.js");

/** Les douze Effacés, et ce qu'ils font ce soir-là une fois apaisés. L'ordre est celui où on les montre. */
export const APAISES = {
  cloche: ["aurores:balise.clocher", "Une cloche sonne dans la neige. Une fois, pour voir."],
  marteau: ["obsidienne:balise.enclume", "Au carrefour, un marteau lui répond."],
  homard: ["marees:balise.jetee", "Trois petits coups, sur la jetée. Le homard est réveillé."],
  heron: ["aube:ouvrage.barque", "Le héron traverse le lac. Il sait où se poser."],
  ombres: ["aurores:balise.plaine", "Des ombres longues montrent l’heure à tout le monde. Il est tard."],
  braises: ["obsidienne:balise.combe", "Des braises sortent sur le pas des portes, pour regarder."],
  nuee: ["marees:balise.tourelle", "Cent douze oiseaux se taisent en même temps. C’est rare."],
  metier: ["aube:balise.atelier", "Une étoffe passe de toit en toit. Elle a toutes ses couleurs."],
  cerf: ["aurores:balise.chute", "Le cerf de glace ouvre un chemin jusqu’ici, au cas où."],
  belier: ["obsidienne:balise.bergerie", "Cent brebis se couchent. Le bélier attend la dernière, puis se couche."],
  barque: ["marees:balise.mouillage", "Une barque bleue fait le tour du port, pour le plaisir."],
  chemin: ["aube:balise.montee", "Le vieux chemin s’allonge un peu. Il arrive presque ici."],
};
/** Les foyers qu'il préparait sans les allumer. */
export const FOYERS = {
  marees: { fait: "marees:scene.foyer", allume: "allumer", oui: "Derrière le phare, son feu brûle.", non: "Derrière le phare, son bois attend, rangé par taille." },
  obsidienne: { fait: "obsidienne:scene.seul", allume: "nourrir", oui: "Dans l’île aux genêts, on dirait une fenêtre.", non: "Dans l’île aux genêts, un peu de rouge tient sous la cendre." },
  aurores: { fait: "aurores:scene.cercleneige", allume: "allumer", oui: "Dans la neige, le septième feu brûle. Les six autres regardent.", non: "Dans la neige, une chaise vide regarde sept tas de bois." },
};
export const GARDIENS = {
  firmin: { fait: "aube:epreuve.porte", reste: "Firmin dort déjà. Il a pris le mur.", part: "Firmin pose la main sur sa pierre. « Osmin veille tard, ces temps-ci ? » Il descend." },
  armande: { fait: "marees:epreuve.passe", reste: "Armande a mis ses pieds près du feu. Ses bottes fument.", part: "Armande regarde la lune. « La mer descend. J’y vais. »" },
  basile: { fait: "obsidienne:epreuve.gueule", reste: "Basile remet une bûche. Il hésite, et il s’assoit.", part: "Basile montre comment couvrir le feu. Puis il va couvrir le sien." },
  hermine: { fait: "aurores:epreuve.pente", reste: "Hermine s’est assise dos à la pente.", part: "Hermine descend la première. « On m’a gardé une assiette. »" },
};
/** Ce que chaque habitant a monté. Une seule raison d'être là : le village l'a vu s'allumer. */
export const MONTENT = {
  odile: "Odile a une lettre pour « La Cime, tout en haut ». Elle la portait depuis des années.",
  tomaz: "Tomaz a monté une poutre. Il la pose, la regarde, la tourne d’un quart.",
  perrine: "Perrine a de la menthe plein les poches. Elle en met dans toutes les tasses.",
  ilde: "Ilde déplie une couverture. Dans la bordure, il y a ton fil.",
  sacha: "Sacha a pendu une lanterne à chaque virage. De travers, toutes.",
  joren: "Joren a monté deux seaux. Il en reste un et demi.",
  marthe: "Marthe a un pot de terre sous le bras. « Rien ne pousse, ici ? On va voir. »",
  gil: "Gil est monté avec une rame. « On ne sait jamais. »",
  lison: "Lison a couru avec un pain sous son manteau. Il est encore chaud.",
  anselme: "Anselme est parti la veille. Il arrive avec les autres, et demande où s’asseoir.",
};
export const AUTRES = {
  dort: ["Il dort, assis, son sac sur le dos.", "Personne n’ose le lui enlever."],
  couleurs: "Les couleurs montent. Elles prennent le chemin qui tourne.",
  gris: "Plus bas, une forme grise s’est arrêtée. Elle regarde le feu.",
  grises: "Plus bas, des formes grises se sont arrêtées. Elles regardent le feu.",
  personne: "Vu d’ici, le village tient dans la main. Une fenêtre est allumée.",
  isaure: ["Isaure met une couverture sur Aurel. Il est assis sur la douzième chaise.", "« Il ronfle », dit-elle. Elle a l’air contente."],
  loinIsaure: ["Aurel cherche le village des yeux. « Elle a toujours ce feu ? »", "Toujours. Il est juste là, un peu à gauche."],
  sac: ["Tu poses ton sac, toi aussi."],
};

/** Combien d'habitants et d'Effacés tiennent dans une image. Les autres se lisent en touchant les gens, au sommet. */
export const PAR_IMAGE = 3;
/** Quelques-uns, bien répartis : le premier, celui du milieu, le dernier. Toujours les mêmes pour la même personne. */
export const quelques = (l, n = PAR_IMAGE) => (l.length <= n ? l : Array.from({ length: n }, (_, i) => l[Math.round((i * (l.length - 1)) / (n - 1))]));

export function nuit(etat, habitants = []) {
  const vrai = (j) => Atlas.vrai(P, etat, j), calmes = Object.values(APAISES).filter(([j]) => vrai(j)).map(([, t]) => t), manque = Object.keys(APAISES).length - calmes.length;
  const enbas = quelques(calmes, manque ? PAR_IMAGE - 1 : PAR_IMAGE).concat(manque > 1 ? AUTRES.grises : manque ? AUTRES.gris : []);
  const feux = Object.values(FOYERS).filter((f) => vrai(f.fait)).map((f) => (vrai(`${f.fait}=${f.allume}`) ? f.oui : f.non)), gens = quelques(Object.keys(MONTENT).filter((id) => habitants.includes(id)));
  const garde = (id) => GARDIENS[id][vrai(`${GARDIENS[id].fait}=reconnu`) ? "reste" : "part"];
  return [
    { id: "dort", textes: AUTRES.dort },
    { id: "couleurs", textes: [AUTRES.couleurs] },
    ...(feux.length ? [{ id: "feux", textes: feux }] : []),
    { id: "enbas", textes: enbas },
    { id: "village", textes: gens.length ? gens.map((id) => MONTENT[id]) : [AUTRES.personne] },
    { id: "gardiens", textes: [garde("firmin"), garde("armande")] },
    { id: "gardiens2", textes: [garde("basile"), garde("hermine")] },
    { id: "famille", textes: vrai("aube:scene.lettres=donner") ? AUTRES.isaure : AUTRES.loinIsaure },
    { id: "sac", textes: AUTRES.sac },
  ];
}
