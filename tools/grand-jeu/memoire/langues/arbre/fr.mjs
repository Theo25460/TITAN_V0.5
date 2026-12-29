/* Ce que l'arbre à souvenirs demande au français, et rien d'autre : pas les lettres, pas le bilan. en.mjs et de.mjs rendent le même paquet. */
import * as mots from "../../mots.mjs";
import * as bulles from "../../textes-bulles.mjs";
import { souvenirs } from "../fr-souvenirs.mjs";

export const fr = { code: "fr", mots, souvenirs, bulles };
