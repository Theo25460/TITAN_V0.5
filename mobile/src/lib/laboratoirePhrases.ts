/* Les mots du laboratoire dans l'application : les règles des phrases sont communes avec le site (js/core/laboratoire-mots.js), les textes
   viennent du catalogue en trois langues et les formats de l'application. */
import { Format, Sports } from "../core";
import { creerMots, type Hote } from "../core/laboratoire";
import { metricOptionLabel } from "../core/sportMetrics";
import type { Muscle } from "../core/structureTypes";
import { formatDate, getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { nomMuscle } from "./bibliotheque";
import { ecrireValeur, minuscule } from "./progresPhrases";
import { unSeulPoint } from "./recordPhrases";

// i18n-dynamic: "laboratoire."
/** « Std. » finit déjà par un point : la phrase allemande n'en ajoute pas un second. Le site écrit {n} ; ici, {count} choisit en plus le singulier ou le pluriel. */
export const T: Hote["T"] = (cle, v) => unSeulPoint(t(`laboratoire.${cle}` as MessageKey, v ? { ...(v as Record<string, string | number>), ...(typeof v.n === "number" ? { count: v.n } : {}) } : undefined));

export const hote: Hote = {
  T, existe: (cle) => hasMessage(`laboratoire.${cle}`, "fr"),
  get aucune() { return t("laboratoire.aucuneMesure"); },
  nombre: (v, d = 0) => Format.number(v, d), duree: (min) => Format.duration(min), valeur: ecrireValeur,
  // En allemand, un nom garde sa majuscule au milieu d'une phrase.
  minuscule: (nom) => (getLocale() === "de" ? nom : minuscule(nom)),
  // « Du 1er au 31 décembre » : le jour peut être seul.
  jour: (d, forme) => { const dit = formatDate(d, forme); return getLocale() === "fr" ? dit.replace(/^1(?=\s|$)/, "1er") : dit; },
  accents: metricOptionLabel, muscle: (m) => nomMuscle(m as Muscle), sport: (id) => Sports.label(id),
};
export const Mots = creerMots(hote);
