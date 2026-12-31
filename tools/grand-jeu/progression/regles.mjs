/* LE GRAND JEU, la progression : ce qui change par rapport à ../economie/regles.mjs, et rien d'autre. Branchée nulle part.
   Pur : ni page, ni réseau, ni horloge, ni hasard. Le pourquoi de chaque nombre est dans docs/human-design-iii/grand-jeu/progression.md. */
import { BATIMENTS as HUIT, PLUS_TARD } from "../economie/regles.mjs";

/* ---------------------------------------------------------------- bâtir */
/** Un jour où l'on a bougé donne deux étapes de chantier : dix par semaine au plus, cinq jours payés comme les pièces. Elles ne se perdent jamais.
    Deux petites plutôt qu'une grosse : à une séance par semaine, on n'attend plus un mois de quoi payer la suivante. */
export const PAR_JOUR = 2;
export const ETAPES = [1, 8, 14]; // en combien d'étapes se paie un niveau 1, 2 ou 3
export const ETAPES_PETIT = 4;
export const PHASES = ["les fondations", "les murs", "le toit"]; // ce que montre un chantier de plusieurs étapes, un tiers chacune

/** Les trois petits bâtiments : un seul niveau. Ils font vivre le village ; ils ne changent ni les pièces, ni les attaques. */
export const PETITS = Object.freeze({ four: { prix: [320] }, moulin: { prix: [420] }, scene: { prix: [520] } });
/** Les huit grands : le niveau 1 garde son prix ; les niveaux 2 et 3 coûtent 30 % de plus, à la dizaine (accord de Théo, 29/12/2026), pour que tout bâtir demande plus d'un an. */
export const HAUSSE = 1.3;
export const BATIMENTS = Object.freeze({ ...Object.fromEntries(Object.entries(HUIT).map(([id, b]) => [id, { prix: b.prix.map((x, i) => (i ? Math.round((x * HAUSSE) / 10) * 10 : x)) }])), ...PETITS });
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
/** Après tant de jours sans une étape, le jeu propose le chantier avant les réparations, et « Tout réparer » garde de quoi payer cette étape. */
export const CHANTIER_DABORD = 7;
/** Un premier niveau monte d'un coup : il prend les deux étapes du jour. */
export const compte = (id, niveau) => (etapesDe(id, niveau) === 1 ? PAR_JOUR : 1);
export const phase = (id, niveau, k) => { const n = etapesDe(id, niveau); return n === 1 ? null : PHASES[Math.floor(((k - 1) * PHASES.length) / n)]; };
/** Le prix de la k-ième étape (à partir de 1). Les parts sont rondes ; la dernière prend le reste. */
export function prixEtape(id, niveau, k) {
  const prix = BATIMENTS[id].prix[niveau - 1], n = etapesDe(id, niveau), part = Math.round(prix / n / 10) * 10;
  return k < n ? part : prix - part * (n - 1);
}

/* ---------------------------------------------------------------- les vagues de monstres : le calcul est dans vagues.mjs */
/** Une vague par semaine où l'on a bougé, jamais deux dans la même semaine du calendrier. La première vient après PREMIERE_ATTAQUE jours actifs (../economie). */
export const PREAVIS = 2; // jours entre l'annonce et l'arrivée
export const SOUFFLE = 4; // jours au moins entre une vague regardée et la suivante
export const ABSENCE = 7; // au-delà de ce nombre de jours sans bouger, la vague annoncée attend
export const REPIT = 2; // jours laissés au retour
/** La taille suit les niveaux finis du village, jamais le sport ni le niveau TITAN : trois monstres jusqu'à trois niveaux, quarante quand tout est bâti.
    courbe : sous 1, les vagues grossissent d'abord vite, puis de moins en moins. */
export const OMBRES = Object.freeze({ debut: 3, fin: 40, des: 3, courbe: 0.6 });
export const VARIE = 0.25; // une vague ordinaire fait jusqu'à un quart de plus ou de moins
export const GRANDE_TOUTES = 4, GRANDE_FORCE = 2.3; // une fois sur quatre, un grand monstre : la vague pèse 2,3 fois plus
export const GRANDE_DES = 8; // le premier à la huitième vague : la forge a eu le temps d'être rebâtie
/** À l'écran, les monstres viennent par petits groupes : cinq au plus. Le suivant entre quand il n'en reste qu'un du précédent ; le grand vient seul, à la fin. Le résultat n'en dépend pas. */
export const GROUPE_MAX = 5, GROUPE_RESTE = 1;
/** Ce que le village arrête sans piège : le feu de la place, la tour et le rempart selon leur niveau. Finis, ils arrêtent à eux seuls les quarante monstres d'une vague ordinaire. */
export const FEU = 3, TOUR = [0, 4, 12, 21], REMPART = [0, 3, 10, 16];
/** Les pièges : un usage. Ils ralentissent les monstres, donc la tour a plus de temps. part : ce que le feu et la tour arrêtent en plus.
    forge : le niveau de forge à partir duquel Thaïs le vend. Un piège par niveau laissait un grand monstre sur six ou sept, ou plus, impossible à arrêter au milieu du jeu. */
export const PIEGES = Object.freeze({ lanternes: { prix: 50, part: 0.4, forge: 1 }, clochettes: { prix: 85, part: 0.7, forge: 1 }, braises: { prix: 140, part: 1.1, forge: 2 } });
export const PIEGES_MAX = 3; // par vague
export const FORGE = [1, 1.1, 1.2, 1.3]; // la forge prépare de meilleurs pièges
export const GAGNEE = 10; // pièces pour une vague arrêtée
/** Réparer une clôture, un niveau 1, 2 ou 3. Un monstre qui passe abîme un bâtiment, puis un autre : plus de choses abîmées, donc chacune coûte moins. */
export const REPARER = [60, 90, 130, 220];
/** Ce qui se répare en premier, par la personne comme par les habitants. */
export const DABORD = ["tour", "remparts"];
/** Quand beaucoup est abîmé, les habitants réparent plus vite : par semaine où l'on a bougé, une chose pour trois abîmées, une au moins. */
export const EQUIPE = 3;
/** Les habitants réparent seuls, chaque semaine où l'on a bougé, quel que soit son niveau : une vague par semaine ne doit pas les dépasser. */
export const ENTRAIDE = [1, 1, 1, 1];
/** Finir pour de bon ce qu'ils ont réparé, avant le niveau suivant : le prix d'une réparation, une seule fois par bâtiment, quel que soit le nombre de vagues.
    Trois fois ce prix rendrait réparer aussi rapide que laisser faire, mais se reposer exprès ferait alors gagner jusqu'à cinq semaines. */
export const DETTE = 1 / PLUS_TARD;
/** La première vague qui abîme : une seule chose, à ce prix au plus. Laissée aux habitants, elle est remise à neuf sans rien à payer plus tard. */
export const PREMIERE = 80;
/** Le repos du village : le bouton « pause » et le bouton « blessure » font la même chose, et le village ne sait pas lequel. Ni vague, ni pièce ; les pièces déjà gagnées se dépensent.
    SANS_PIECES : les pièces reviennent le jour du retour, mais jamais moins de cinq jours après l'appui. Avec moins, se reposer entre deux séances ne coûtait rien et faisait gagner jusqu'à
    deux semaines sur soixante-quinze. Un vrai repos de cinq jours ou plus n'en voit rien.
    SUITE : jours au moins entre une vague qui avait reculé et la suivante.
    La vague attendue recule une fois : tant de jours au moins après le retour des pièces, davantage après un repos de plus de LONG jours. */
export const SANS_PIECES = 5, REPORT = 3, LONG = 14, REPORT_LONG = 7, SUITE = 5;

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
