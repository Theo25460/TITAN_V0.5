/* Les mêmes phrases, en anglais. Un fichier par habitant, les textes au même rang que dans ../../voix/. Les conditions et les identifiants restent ceux du français.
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

const NOMS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
export default {
  code: "en", finir, textes: { isaure, tomaz, joren, lison, odile, sacha, marthe, gil, anselme, ruben, solene, basile, thais, cyprien, maia, nine, commun },
  valeurs(f) {
    const j = jourDe(f, NOMS), k = moment(f), { h, min } = horloge(f.debut ?? 0);
    return {
      quand: k === null ? null : ["today", "yesterday", `on ${j}`, "last week"][k], deQuand: k === null ? null : ["today’s", "yesterday’s", `${j}’s`, "last week’s"][k],
      km: f.km && nombre(f.enKm, 1, ".", ","), metres: f.metres && nombre(f.enMetres, 0, ".", ","), denivele: f.denivele && nombre(f.monte, 0, ".", ","),
      minutes: f.minutes, duree: f.duree && duree(f.enMinutes, "minutes"), heure: f.heure && `${h % 12 || 12}${min} ${h < 12 ? "am" : "pm"}`,
    };
  },
};
