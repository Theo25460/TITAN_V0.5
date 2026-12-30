/* Une langue : ses nombres et ses dates, ses textes, et les tournures que chaque phrase demande. Les règles, elles, sont les mêmes pour tout le monde :
   la langue ne choisit jamais quelle lettre part ni quel jour devient un souvenir. On garde les identifiants, on écrit la phrase à l'affichage. Pur. */
import fr from "./fr.mjs";
import en from "./en/index.mjs";
import de from "./de/index.mjs";

export const LANGUES = Object.freeze({ fr, en, de });
/** @param {"fr"|"en"|"de"} [code] */
export function langue(code = "fr") {
  if (!Object.hasOwn(LANGUES, code)) throw new TypeError(`langue inconnue : ${code}`);
  return LANGUES[code];
}
