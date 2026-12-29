/* LA MÉMOIRE DU VILLAGE : tous les nombres, au même endroit. Pur : ni page, ni réseau, ni horloge, ni hasard. Voir README.md. */
export { REGLES as REGLES_DU_VILLAGE } from "../partage/partie.mjs";
/** Gardé avec chaque souvenir et chaque lettre. À augmenter quand une règle ou un texte change de sens. */
export const VERSION = 1;

/* ---------------------------------------------------------------- les souvenirs */
export const PAR_MOIS = 6; // six par mois au plus
export const ESPACE = { grand: 0, moyen: 4, petit: 9 }; // jours au moins depuis le souvenir d'avant, selon l'importance
export const MOYENS = 3; // plus de grands souvenirs que cela dans le mois : les moyens attendent
export const RECORD_ECART = 60; // jours au moins entre deux « plus longues » du même genre

/* ---------------------------------------------------------------- les lettres */
export const LETTRES = {
  debut: 10, // jours après l'ouverture : la première semaine a déjà ses mots d'arrivée
  installe: 3, // jours au village avant d'écrire
  ecart: 14, ecartOrdinaire: 21, // jours au moins entre deux ; le second quand rien ne presse
  parMois: 2,
  auteur: 3, // la même personne n'écrit pas dans les trois lettres suivantes
  situation: 150, // jours avant de reparler de la même chose
  recette: 90, // jours entre deux recettes
  relire: 1460, // quatre ans avant de relire la même
};
/* ---------------------------------------------------------------- les souvenirs longs, dits quand on touche un habitant */
export const LONGS_ECART = 7; // une par semaine au plus, pour tout le village
/* ---------------------------------------------------------------- l'arbre */
export const LANTERNES = 12;
/* ---------------------------------------------------------------- le temps de construction */
export const TEMPS = { semaines: 8, historique: 4, vides: 2, irregulier: 0.6, loin: 26 };
