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

/** « 72 km, encore 28 en 8 jours ». L'unité ne s'écrit qu'une fois. `seul` : sans ce qui est fait. */
export function reste(e: EtatObjectif, { seul = false }: { seul?: boolean } = {}): string {
  const jours = t("objectifs.joursApres", { count: e.jours }), dernier = e.jours <= 1;
  if (seul) return t(dernier ? "objectifs.resteSeulDernier" : "objectifs.resteSeul", { reste: valeur(e.mesure, e.reste), jours });
  const court = e.mesure === "distance" ? Format.number(e.reste, e.reste < 10 ? 1 : 0) : e.mesure === "minutes" ? Format.duration(e.reste) : Format.number(e.reste);
  return t(dernier ? "objectifs.resteDernier" : "objectifs.reste", { fait: valeur(e.mesure, e.valeur), reste: court, jours });
}

/** « Encore 28 km en 8 jours : 3 séances comme d'habitude. » */
export const resteConcret = (e: EtatObjectif): string => (e.seances ? t("objectifs.concret", { reste: reste(e, { seul: true }), seances: t("objectifs.seances", { count: e.seances }) }) : `${reste(e, { seul: true })}.`);
