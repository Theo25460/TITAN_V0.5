/* F6 : les mots du repère de chaque sport (js/core/repere.js), dans la langue de l'application : sa mesure, ses conditions, les champs qui
   manquent, et le nom d'un record qui en vient. Même logique que le site (js/app/progres.js). Aucun calcul ici. */
import { Format } from "../core";
import type { RepereCondition } from "../core/index";
import { climbLabel } from "../core/session";
import { metricFields, metricLabel, metricOptionLabel } from "../core/sportMetrics";
import { getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

// i18n-dynamic: "progres.repere."
export const R = (cle: string, v?: Record<string, string | number>) => t(`progres.repere.${cle}` as MessageKey, v);

/** Un mot qui continue la phrase perd sa majuscule ; un sigle et l'allemand la gardent. */
export const suite = (mot: string) => (getLocale() === "de" || /^[A-ZÀ-Ý]{2}/.test(mot) ? mot : mot.charAt(0).toLocaleLowerCase() + mot.slice(1));
/** Choisis dans une liste : ils continuent la phrase. Un circuit ou une échelle de cotation garde sa majuscule. */
const A_CHOIX = ["bow", "position", "jump_type", "throw_type", "focus", "event", "phase", "location", "climbing_discipline"];
const choisi = (champ: string, v: string) => (champ === "location" || champ === "climbing_discipline" ? climbLabel(v) : metricOptionLabel(v));

/** « 18 trous », « 8 à 8,4 km », « arc nu ». */
export function direCondition({ champ, valeur, de = 0, a = 0 }: RepereCondition): string {
  const n = Number(String(valeur ?? a).replace(",", "."));
  const ecrit = valeur === undefined ? (Format.number(de, 1) === Format.number(a, 1) ? Format.number(a, 1) : R("plage", { de: Format.number(de, 1), a: Format.number(a, 1) }))
    : typeof valeur === "number" || /^\d+([.,]\d+)?$/.test(valeur) ? Format.number(n, 2)
      : A_CHOIX.includes(champ) ? suite(choisi(champ, valeur)) : choisi(champ, valeur.trim());
  return hasMessage(`progres.repere.conditions.${champ}`) ? R(`conditions.${champ}`, { count: n, v: ecrit }) : ecrit;
}

/** Les champs qui manquent, sous le nom qu'ils ont dans le formulaire. */
export const nommerChamps = (ids: string[], sport: string): string =>
  ids.map((id) => (hasMessage(`progres.repere.champs.${id}`) ? R(`champs.${id}`) : suite(metricLabel(metricFields(sport, true).find((f) => f.id === id) ?? { id, label: id })))).join(", ");

/** « Moins de coups, 18 trous » : le nom d'un record. Le français est celui du module commun. */
export const nomRepere = (r: { mesure?: string; conditions?: RepereCondition[] }, francais: string): string =>
  getLocale() === "fr" || !r.mesure || !hasMessage(`progres.repere.noms.${r.mesure}`) ? francais : [R(`noms.${r.mesure}`), ...(r.conditions ?? []).map(direCondition)].join(", ");
