/* L'allemand : le même paquet que ../fr.mjs. */
import * as mots from "./mots.mjs";
import * as bilan from "./bilan.mjs";
import * as souvenirs from "./souvenirs.mjs";
import { LETTRES, MOTS } from "./lettres.mjs";
import * as longs from "./longs.mjs";

const { enLettres, grand } = mots;
/** « eine Woche », mais « ein Monat » ; après « etwa », « einen Monat ». */
function temps({ a, b, mois }) {
  const nom = (n) => (mois ? (n > 1 ? "Monate" : "Monat") : n > 1 ? "Wochen" : "Woche"), un = (n) => (mois && n === 1 ? "ein" : enLettres(n));
  return a === b ? `Etwa ${mois && a === 1 ? "einen" : enLettres(a)} ${nom(a)} bei deinem Tempo` : `${grand(un(a))} bis ${enLettres(b)} ${nom(b)} bei deinem Tempo`;
}
const registre = {
  nine: "Nine kommt an", depuis: (date) => `Im Dorf seit dem ${date}`,
  metier: { isaure: "Kundschafterin, hütet das Feuer", joren: "bringt Wasser und Neuigkeiten", marthe: "Gärtnerin", lison: "Bäckerin", tomaz: "Zimmermann", thais: "Schmiedin", odile: "Botin", solene: "Heilerin", cyprien: "Händler", sacha: "erfindet Spiele, hängt Laternen auf", basile: "Gastwirt", ruben: "Turmwächter", nine: "sieben Jahre alt", gil: "Fischer", maia: "Musikerin", anselme: "schreibt auf, was das Dorf vergessen würde" },
  caractere: {
    isaure: "legt Holz nach, sobald man sie ansieht", joren: "kommt immer ein wenig zu spät", marthe: "hält dem Unkraut Vorträge", lison: "lässt alle probieren", tomaz: "klopft ans Holz und horcht", thais: "gibt ihren Hämmern Namen", odile: "ein Apfel in jeder Tasche", solene: "riecht an allem, bevor sie es anfasst",
    cyprien: "feilscht sogar, wenn es geschenkt ist", sacha: "alles schief, mit Absicht", basile: "stellt einen Stuhl dazu, für alle Fälle", ruben: "sieht sehr weit, stolpert über das, was nah ist", nine: "gibt ihren Kieseln Namen", gil: "lässt fast alles wieder frei", maia: "sucht in jedem Ding einen Ton", anselme: "sucht seine Brille, auf seiner Stirn",
  },
};
const acces = {
  boite: "Der Briefkasten, und was schon darin liegt", mot: "Ein paar Worte von allen, die im Dorf ankommen", souvenirLong: "Dorfbewohner, die sich weiter zurückerinnern", registre: "Das Dorfregister", temps: "Die Bauzeit", arbre: "Der Baum, seine Laternen, Datum und Name jeder Erinnerung", premierePage: "Die erste Seite des Albums, vollständig",
  lettre: "Die Briefe der Dorfbewohner", bilan: "Isaures Monatsbrief", page: "Die Seiten des Albums", film: "Der Film zum Album",
};
export default { code: "de", mots, bilan, souvenirs, temps, lettres: Object.fromEntries(Object.entries(LETTRES).map(([id, l]) => [id, typeof l === "string" ? { texte: l, choix: [] } : { texte: l[0], choix: Object.entries(l[1]).map(([c, [reponse, souvenir]]) => ({ id: c, reponse, souvenir })) }])), arrivee: MOTS, longs, registre, acces };
