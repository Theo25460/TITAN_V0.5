/* Les deux langues ensemble, pour les essais et la page de lecture. Un écran charge plutôt la sienne : ./en/index.mjs ou ./de/index.mjs. */
import en from "./en/index.mjs";
import de from "./de/index.mjs";

export const LANGUES = Object.freeze({ en, de });
