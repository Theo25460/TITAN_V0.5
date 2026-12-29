/* LE GRAND JEU, la progression : ce qui change par rapport à ../economie/regles.mjs, et rien d'autre. Branchée nulle part.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Le pourquoi de chaque nombre est dans docs/human-design-iii/grand-jeu/progression.md. */
import { BATIMENTS as HUIT } from "../economie/regles.mjs";

/* ---------------------------------------------------------------- bâtir */
/** Un jour où l'on a bougé donne une étape de chantier : cinq par semaine au plus, comme les pièces. Elle ne se perd jamais. */
export const ETAPES = [1, 4, 7]; // en combien d'étapes se paie un niveau 1, 2 ou 3
export const ETAPES_PETIT = 2;

/** Les trois petits bâtiments : un seul niveau. Ils font vivre le village ; ils ne changent ni les pièces, ni les attaques. */
export const PETITS = Object.freeze({ four: { prix: [320] }, moulin: { prix: [420] }, scene: { prix: [520] } });
/** Les prix des huit grands ne bougent pas. */
export const BATIMENTS = Object.freeze({ ...Object.fromEntries(Object.entries(HUIT).map(([id, b]) => [id, { prix: b.prix }])), ...PETITS });
export const NIVEAUX_TOTAL = Object.values(BATIMENTS).reduce((t, b) => t + b.prix.length, 0);
export const PRIX_TOTAL = Object.values(BATIMENTS).flatMap((b) => b.prix).reduce((a, b) => a + b, 0);

/** Ce qui ouvre le premier niveau d'un bâtiment : rien (il attend depuis le début), un habitant qui arrive, ou un autre bâtiment. */
export const OUVRE = Object.freeze({
  tour: null, remparts: null, auberge: null,
  ecurie: { habitant: "tomaz" }, renard: { batiment: "ecurie" }, forge: { habitant: "thais" }, infirmerie: { habitant: "solene" }, marche: { habitant: "cyprien" },
  four: { habitant: "basile" }, moulin: { batiment: "four" }, scene: { habitant: "maia" },
});
/** Le nombre de niveaux finis avant d'ouvrir un niveau 1, 2 ou 3. */
export const NIVEAUX_AVANT = [0, 2, 8];

export const niveaux = (batiments) => Object.keys(BATIMENTS).reduce((t, id) => t + (batiments[id] || 0), 0);
export const etapesDe = (id, niveau) => (Object.hasOwn(PETITS, id) ? ETAPES_PETIT : ETAPES[niveau - 1]);
/** Le prix de la k-ième étape (à partir de 1). Les parts sont rondes ; la dernière prend le reste. */
export function prixEtape(id, niveau, k) {
  const prix = BATIMENTS[id].prix[niveau - 1], n = etapesDe(id, niveau), part = Math.round(prix / n / 10) * 10;
  return k < n ? part : prix - part * (n - 1);
}

/* ---------------------------------------------------------------- les Effacés */
export const BOUGER = 3; // jours où l'on a bougé, au moins, entre deux (deux dans l'économie) : qui bouge moins en voit moins
export const ECART = 10; // jours au moins entre deux
export const FENETRE = 30, PAR_FENETRE = 2; // deux au plus en trente jours
export const ABSENCE = 7; // au-delà de ce nombre de jours sans bouger, l'Effacé annoncé attend
export const REPIT = 2; // jours laissés au retour
/** Réparer une clôture, un niveau 1, 2 ou 3. Deux fois moins d'attaques qu'avant : chacune compte davantage, et la part des gains reste la même. */
export const REPARER = [80, 110, 190, 250];
/** La première attaque qui abîme : une seule chose, à ce prix au plus, quel que soit le bâtiment. Laissée aux habitants, elle est remise à neuf sans rien à payer plus tard. */
export const PREMIERE = 80;

/* ---------------------------------------------------------------- les habitants */
/** Quand chacun arrive. jours : jours où l'on a bougé. semaine : la énième semaine où l'on a bougé. Les deux : la première des deux conditions remplie. avec : arrive le même jour. */
export const ARRIVEES = Object.freeze([
  ["isaure", { jours: 0 }], ["joren", { jours: 0, avec: "isaure" }], ["marthe", { jours: 2 }], ["lison", { jours: 3 }], ["tomaz", { jours: 6, semaine: 3 }],
  ["ruben", { semaine: 4 }], ["nine", { semaine: 4, avec: "ruben" }], ["thais", { semaine: 6 }], ["odile", { semaine: 11 }], ["solene", { semaine: 15 }], ["cyprien", { semaine: 19 }],
  ["sacha", { semaine: 24 }], ["basile", { semaine: 29 }], ["gil", { semaine: 34 }], ["maia", { semaine: 39 }], ["anselme", { semaine: 44 }],
].map(([id, quand]) => ({ id, ...quand })));

/* ---------------------------------------------------------------- les moments de vie */
export const MOMENTS_PAR_HABITANT = 6;
export const MOMENT_DEBUT = 9; // jours après l'ouverture : la première semaine a déjà ses arrivées
export const MOMENT_ECART = [7, 8]; // jours au moins entre deux, la première année puis ensuite : les 96 tiennent ainsi deux ans entiers
export const MOMENT_REPOS = 21; // jours au moins entre deux moments de la même personne, tant que quelqu'un d'autre peut passer
