/* Tout ce que dit le village, en anglais et en allemand. Le français reste dans progression/, economie/ et village/jeu/.
   progression : les mêmes fonctions que progression/phrases.mjs, et celles d'economie/phrases.mjs encore employées. surprises : les petites choses. jeu : les phrases de la scène.
   Un écran charge plutôt la sienne : ./en/index.mjs ou ./de/index.mjs. */
import { en } from "./en/index.mjs";
import { de } from "./de/index.mjs";
export const LANGUES = Object.freeze({ en, de });
