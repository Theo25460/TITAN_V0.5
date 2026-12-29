/* Les mêmes phrases, en allemand. Un fichier par habitant, les textes au même rang que dans ../../voix/. Les conditions et les identifiants restent ceux du français.
   Un écran ne charge que sa langue : ce paquet se donne à phrase({ …, langue }). Pur. */
import { duree, finir, horloge, jourDe, moment, nombre } from "../outils.mjs";
import isaure from "./isaure.mjs";
import tomaz from "./tomaz.mjs";
import joren from "./joren.mjs";
import lison from "./lison.mjs";
import odile from "./odile.mjs";
import sacha from "./sacha.mjs";
import marthe from "./marthe.mjs";
import gil from "./gil.mjs";
import anselme from "./anselme.mjs";
import ruben from "./ruben.mjs";
import solene from "./solene.mjs";
import basile from "./basile.mjs";
import thais from "./thais.mjs";
import cyprien from "./cyprien.mjs";
import maia from "./maia.mjs";
import nine from "./nine.mjs";
import commun from "./commun.mjs";

const NOMS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
export default {
  code: "de", finir, textes: { isaure, tomaz, joren, lison, odile, sacha, marthe, gil, anselme, ruben, solene, basile, thais, cyprien, maia, nine, commun },
  valeurs(f) {
    const j = jourDe(f, NOMS), k = moment(f), { h, min } = horloge(f.debut ?? 0);
    return {
      quand: k === null ? null : ["heute", "gestern", `am ${j}`, "letzte Woche"][k], deQuand: k === null ? null : ["von heute", "von gestern", `vom ${j}`, "von letzter Woche"][k],
      km: f.km && nombre(f.enKm, 1, ",", "."), metres: f.metres && nombre(f.enMetres, 0, ",", "."), denivele: f.denivele && nombre(f.monte, 0, ",", "."),
      minutes: f.minutes, duree: f.duree && duree(f.enMinutes, "Minuten"), heure: f.heure && `${h}${min} Uhr`,
    };
  },
};
