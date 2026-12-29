/* Les voix du village. Un nouvel habitant : son fichier, puis son nom dans cette liste. Rien d'autre ne change.
   Sans fichier à lui, il parle déjà : voix/commun.mjs. */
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

export const COMMUN = commun;
export const VOIX = Object.fromEntries([isaure, tomaz, joren, lison, odile, sacha, marthe, gil, anselme, ruben, solene, basile, thais, cyprien, maia, nine].map((v) => [v.id, v]));
