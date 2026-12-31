import * as progression from "./progression.mjs";
import surprises from "./surprises.mjs";
import * as jeu from "./jeu.mjs";
import { dire, DE } from "../dire.mjs";
/** surprise(prise) : le texte d'une petite chose déjà choisie, telle que la rend surprises() de progression/surprises.mjs. */
export const en = { code: "en", progression, surprises, jeu, surprise: (prise) => dire(surprises, DE.en, prise) };
