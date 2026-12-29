/* LA MÉMOIRE DU VILLAGE : tous les nombres, au même endroit. Pur : ni page, ni réseau, ni horloge, ni hasard. Voir README.md. */
import { REGLES } from "../partage/partie.mjs";
export const REGLES_DU_VILLAGE = REGLES;
/** Gardé avec chaque souvenir et chaque lettre. À augmenter quand une règle ou un texte change de sens. */
export const VERSION = 1;

/* ---------------------------------------------------------------- les souvenirs */
export const PAR_MOIS = 6; // six par mois au plus
export const ESPACE = { grand: 0, moyen: 4, petit: 9 }; // jours au moins depuis le souvenir d'avant, selon l'importance
export const MOYENS = 3; // plus de grands souvenirs que cela dans le mois : les moyens attendent
export const VAGUES_ECART = 120; // jours au moins avant qu'un grand monstre de plus soit racontée
export const RECORD_ECART = 60; // jours au moins entre deux « plus longues » du même genre
export const GARDER = [12, 22]; // un mois sans rien de marquant garde quand même un jour : à partir du 12 s’il n’y a rien, du 22 s’il n’y en a qu’un

/* ---------------------------------------------------------------- les lettres */
export const CADENCE = {
  debut: 10, // jours après l'ouverture : la première semaine a déjà ses mots d'arrivée. La première lettre est toujours un accueil : la situation « debut »
  repos: 3, // lettres déjà reçues avant qu'une autre parle de repos : au début, cela ressemblerait à un reproche
  installe: 3, // jours au village avant d'écrire
  ecart: 17, // jours au moins entre deux
  ecartOrdinaire: 28, // quand rien ne vient d'arriver : ce qui dure peut attendre
  ecartSport: 21, // le même fait, quand il parle de sport et que la lettre d'avant parlait du village
  ecartVillage: 28, // après une lettre sur le village, avant une autre sur le village : le sport de la personne passe d'abord
  ensuite: 7, mois: 31, // après un an, chaque écart s'allonge d'une semaine, sans dépasser un mois : il reste de quoi lire la troisième année
  attendre: 1, // une lettre ne part jamais le jour même de ce qu'elle raconte ; certaines attendent plus : voir « attendre » dans lettres/
  parMois: 2,
  auteur: 3, // la même personne n'écrit pas dans les trois lettres suivantes
  situation: 150, // jours avant de reparler de la même chose
  recette: 90, // jours entre deux recettes
  relire: 1460, // quatre ans avant de relire la même
  reponse: 60, // jours pendant lesquels une lettre qui répond à une autre peut arriver
};
/* ---------------------------------------------------------------- les souvenirs longs, dits quand on touche un habitant */
export const LONGS_ECART = 7; // une par semaine au plus, pour tout le village
export const CHOIX_ATTENDRE = 14; // jours avant qu'un habitant reparle de la réponse qu'on lui a donnée
/* ---------------------------------------------------------------- l'arbre */
export const LANTERNES = 12;
/* ---------------------------------------------------------------- le temps de construction */
export const TEMPS = { semaines: 8, historique: 4, vides: 2, irregulier: 0.6, visites: [1.1, 1.8], loin: 26 };
