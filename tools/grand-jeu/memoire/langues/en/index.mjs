/* L'anglais britannique : le même paquet que ../fr.mjs. */
import * as mots from "./mots.mjs";
import * as bilan from "./bilan.mjs";
import * as souvenirs from "./souvenirs.mjs";
import { LETTRES, MOTS } from "./lettres.mjs";
import * as longs from "./longs.mjs";

const { enLettres, grand } = mots;
function temps({ a, b, mois }) {
  const nom = (n) => `${mois ? "month" : "week"}${n > 1 ? "s" : ""}`;
  return a === b ? `About ${enLettres(a)} ${nom(a)} at your pace` : `${grand(enLettres(a))} to ${enLettres(b)} ${nom(b)} at your pace`;
}
const registre = {
  nine: "Nine arrives", depuis: (date) => `In the village since ${date}`,
  metier: { isaure: "scout, keeper of the fire", joren: "bringer of water and news", marthe: "gardener", lison: "baker", tomaz: "carpenter", thais: "blacksmith", odile: "messenger", solene: "healer", cyprien: "merchant", sacha: "invents games, hangs up lanterns", basile: "innkeeper", ruben: "lookout", nine: "seven years old", gil: "fisherman", maia: "musician", anselme: "writes down what the village would forget" },
  caractere: {
    isaure: "puts on another log as soon as you look at her", joren: "always arrives a little late", marthe: "tells the weeds off", lison: "has everyone taste everything", tomaz: "taps wood to listen to it", thais: "gives her hammers names", odile: "an apple in each pocket", solene: "smells everything before touching it",
    cyprien: "haggles even when it’s free", sacha: "everything crooked, on purpose", basile: "adds a chair, just in case", ruben: "sees very far, trips over what’s close", nine: "gives her pebbles names", gil: "lets almost everything go", maia: "looks for a note in everything", anselme: "looks for his glasses, on his forehead",
  },
};
const acces = {
  boite: "The letterbox, and what’s already in it", mot: "A word from each villager when they arrive", souvenirLong: "Villagers who remember further back", registre: "The villagers’ register", temps: "Building time", arbre: "The tree, its lanterns, and the date and name of each memory", premierePage: "The first page of the album, in full",
  lettre: "Letters from the villagers", bilan: "Isaure’s monthly letter", page: "The pages of the album", film: "The album film",
};
export default { code: "en", mots, bilan, souvenirs, temps, lettres: Object.fromEntries(Object.entries(LETTRES).map(([id, l]) => [id, typeof l === "string" ? { texte: l, choix: [] } : { texte: l[0], choix: Object.entries(l[1]).map(([c, [reponse, souvenir]]) => ({ id: c, reponse, souvenir })) }])), arrivee: MOTS, longs, registre, acces };
