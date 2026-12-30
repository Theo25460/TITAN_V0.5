/* Écrire un objectif (L4 : ACC-21, PLA-09) : ce qui est fait, ce qu'il reste, en combien de séances. Les nombres viennent du module commun
   (core/planning.ts) ; l'Accueil, le Planning et la page de l'objectif écrivent la même phrase, celle du site (js/app/objectif.js). */
import { Format } from "../core";
import type { EtatObjectif } from "../core/planning";
import type { Goal } from "../core/types";
import { t } from "../i18n";

/** « 72 km », « 3 h 20 », « 6 jours », « 8 séances ». Rien de fait est un vrai nombre ici : « 0 km », pas un tiret.
    `apres` : écrit après « sur », que l'allemand accorde (« 6 von 12 Tagen »). */
export function valeur(mesure: Goal["metric"], v: number, { apres = false }: { apres?: boolean } = {}): string {
  if (mesure === "distance") return v > 0 ? Format.distance(v) : `0 ${t("objectifs.unites.distance")}`;
  if (mesure === "minutes") return v > 0 ? Format.duration(v) : `0 ${t("objectifs.unites.minutes")}`;
  return t(mesure === "days" ? (apres ? "objectifs.joursApres" : "objectifs.jours") : "objectifs.seances", { count: v });
}

/** « Dernier jour », « Encore 3 jours ». */
const quand = (e: EtatObjectif) => (e.jours <= 1 ? t("objectifs.dernierJour") : t("objectifs.joursRestants", { count: e.jours }));
/** « 354 km parcourus », « 6 jours actifs ». Un kilomètre et demi reste au singulier. */
function fait(e: EtatObjectif): string {
  const v = valeur(e.mesure, e.valeur);
  if (e.mesure === "distance") return t("objectifs.faits.distance", { v, count: e.valeur > 0 && e.valeur < 1 ? 2 : Math.floor(e.valeur) });
  if (e.mesure === "minutes") return t("objectifs.faits.minutes", { v });
  return t(e.mesure === "days" ? "objectifs.faits.days" : "objectifs.faits.sessions", { count: e.valeur });
}
/** Le reste n'est plus raisonnable (core/web/accueil.js) : la phrase dit où on en est, sans calcul ni reproche. */
const bilan = (e: EtatObjectif) => e.tenable === false || e.jours <= 1;

/** « 72 km, encore 28 en 8 jours ». L'unité ne s'écrit qu'une fois. `seul` : sans ce qui est fait. */
export function reste(e: EtatObjectif, { seul = false }: { seul?: boolean } = {}): string {
  if (bilan(e)) return seul ? quand(e) : `${quand(e)}, ${fait(e)}`;
  const jours = t("objectifs.joursApres", { count: e.jours });
  if (seul) return t("objectifs.resteSeul", { reste: valeur(e.mesure, e.reste), jours });
  const court = e.mesure === "distance" ? Format.number(e.reste, e.reste < 10 ? 1 : 0) : e.mesure === "minutes" ? Format.duration(e.reste) : Format.number(e.reste);
  return t("objectifs.reste", { fait: valeur(e.mesure, e.valeur), reste: court, jours });
}

/** « Encore 28 km en 8 jours : 3 séances comme d'habitude. », ou « Dernier jour. » : la page écrit déjà en grand ce qui est fait. habitude : faux quand la page montre les vraies séances. */
export const resteConcret = (e: EtatObjectif, { habitude = true }: { habitude?: boolean } = {}): string => (bilan(e) ? `${quand(e)}.` : e.seances && habitude ? t("objectifs.concret", { reste: reste(e, { seul: true }), seances: t("objectifs.seances", { count: e.seances }) }) : `${reste(e, { seul: true })}.`);
