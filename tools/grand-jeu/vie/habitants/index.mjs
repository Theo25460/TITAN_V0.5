/* Les onze habitants et le renard, mis en forme. Une action s'écrit en une ligne :
   [nom, genre, lieu ou suite de lieux, minutes, cycles, objet, ce qu'on voit, options].
   options : dit (une réplique, ou une par personne dans une rencontre), avec et autre (l'autre, et ses cycles), de et a (heures), meteo, saison, repas, tablee, veillee,
   seule (Isaure sans personne d'autre), monde (l'inverse), garde (la ronde de nuit), insomnie (une fenêtre s'allume), sortie (le renard, la nuit),
   dehors (on travaille sur le toit, pas dedans). Un lieu qui commence par @ se décide le jour même : @chez, @neuf, @abime, @trouvaille. */
import isaure from "./isaure.mjs";
import odile from "./odile.mjs";
import tomaz from "./tomaz.mjs";
import perrine from "./perrine.mjs";
import ilde from "./ilde.mjs";
import sacha from "./sacha.mjs";
import joren from "./joren.mjs";
import marthe from "./marthe.mjs";
import gil from "./gil.mjs";
import lison from "./lison.mjs";
import anselme from "./anselme.mjs";
import renard from "./renard.mjs";

/** Les heures où chaque genre d'action a du sens, sans précision contraire. */
const HEURES = { travail: [6.5, 18.6], repas: [0, 24], pause: [8, 22.8], manie: [6.5, 22.5], rencontre: [8, 19.5], meteo: [7, 20], saison: [8, 19], nuit: [20, 24], neuf: [8, 19], abime: [7, 20], trouvaille: [8, 20], renard: [8, 20.5], retour: [6, 23], salut: [6, 23], arrivee: [6, 23], accueil: [6, 23] };
export const GENRES = Object.keys(HEURES);
export const REPAS = { matin: [0, 10.5], midi: [11.4, 14.2], soir: [17.6, 21.2] };

export const NOMS = { isaure: "Isaure", odile: "Odile", tomaz: "Tomaz", perrine: "Perrine", ilde: "Ilde", sacha: "Sacha", joren: "Joren", marthe: "Marthe", gil: "Gil", lison: "Lison", anselme: "Anselme", renard: "Le renard" };
/** Une action qui nomme quelqu'un d'autre attend qu'il habite là. */
const nommes = (qui, texte) => Object.keys(NOMS).filter((q) => q !== qui && q !== "renard" && new RegExp(`(?<!\\p{L})${NOMS[q]}(?!\\p{L})`, "u").test(texte));

export const HABITANTS = Object.fromEntries([isaure, odile, tomaz, perrine, ilde, sacha, joren, marthe, gil, lison, anselme, renard].map((h) => [h.id, {
  ...h,
  actions: h.actions.map(([nom, genre, lieu, duree, cycles, objet, fait, o = {}]) => ({
    id: `${h.id}.${nom}`, qui: h.id, genre, lieux: [].concat(lieu), duree, cycles: cycles.split(" "), objet, fait, ...o,
    ...(genre === "renard" ? { avec: "renard", autre: ["assis", "fouiner"] } : o.avec ? { autre: (o.autre || cycles).split(" ") } : {}),
    si: nommes(h.id, [fait, ...[].concat(o.dit || [])].join(" ")), dit: [].concat(o.dit || []), de: o.de ?? (genre === "travail" ? Math.min(6.5, h.lever) : o.repas ? REPAS[o.repas][0] : HEURES[genre][0]), a: o.a ?? (o.repas ? REPAS[o.repas][1] : HEURES[genre][1]),
  })),
}]));
