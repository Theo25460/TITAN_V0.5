/* Ce que Records écrit à partir du module commun : le nom d'une marque, sa valeur, son gain, et depuis quand (PRO-25, PRO-26). */
import { Format } from "../core";
import type { RecordEntry } from "../core/index";
import { Reponses, type RecordLu } from "../core/reponses";
import type { TrainingLog } from "../core/types";
import { formatDate, formatNumber, t } from "../i18n";
import { capital } from "./direct";
import { ecrireValeur, jourMois, premier } from "./progresPhrases";

type Marque = Pick<RecordLu, "kind" | "unite">;
const UN_JOUR = 86_400_000;
/** Un temps garde ses secondes, même rond : « 25:00 » parmi des « 24:42 ». */
function chrono(minutes: number): string {
  const s = Math.round(minutes * 60), h = Math.floor(s / 3600), deux = (n: number) => String(n).padStart(2, "0");
  return h ? `${h}:${deux(Math.floor((s % 3600) / 60))}:${deux(s % 60)}` : `${Math.floor(s / 60)}:${deux(s % 60)}`;
}
/** « le 13 nov. » finit déjà par un point : la phrase n'en ajoute pas un second. */
const unSeulPoint = (s: string) => s.replace(/\.\.(?=\s|$)/g, ".");

export function nomMarque(r: Pick<RecordLu, "kind" | "km" | "nom">): string {
  if (r.kind === "time" && r.km) return `${formatNumber(r.km, 1)} km`;
  if (r.kind === "distance") return t("progres.marque.distance");
  if (r.kind === "duration") return t("progres.marque.duree");
  return r.kind === "climbing" ? t("progres.marque.cotation") : r.nom;
}

export function ecrireMarque(r: Marque, valeur: number | string): string {
  if (typeof valeur === "string") return valeur;
  if (r.kind === "time") return chrono(valeur);
  if (r.unite === "rép.") return ecrireValeur("reps", valeur);
  return r.unite === "min" ? Format.duration(valeur) : Format.recordValue(r.unite, valeur);
}

/** « −18 s », « −1 min 10 », « +1,6 km ». Le gain est toujours un progrès : le signe dit seulement dans quel sens la mesure va. */
export function ecrireGain(r: Marque, gain: number): string {
  if (r.kind !== "time") return `+${ecrireMarque(r, gain)}`;
  const s = Math.round(gain * 60), min = Math.floor(s / 60), reste = s % 60;
  return `−${min ? `${min} min${reste ? ` ${String(reste).padStart(2, "0")}` : ""}` : `${s} s`}`;
}

/** Un mois suffit pour une date ancienne ; tout près, il faut le jour. */
const proche = (d: Date, maintenant: Date) => maintenant.getTime() - d.getTime() < 45 * UN_JOUR;
const mois = (d: Date, maintenant: Date) => formatDate(d, { month: "long", ...(d.getFullYear() === maintenant.getFullYear() ? {} : { year: "numeric" }) });
const jourAnnee = (d: Date, maintenant: Date) => (d.getFullYear() === maintenant.getFullYear() ? jourMois(d) : premier(formatDate(d, { day: "numeric", month: "short", year: "numeric" })));

const depuis = (gain: string, d: Date, maintenant: Date) => (proche(d, maintenant) ? t("progres.marque.depuisJour", { gain, jour: jourMois(d) }) : t("progres.marque.depuis", { gain, moment: mois(d, maintenant) }));
const avant = (valeur: string, d: Date, maintenant: Date) => (proche(d, maintenant) ? t("progres.marque.avantJour", { valeur, jour: jourMois(d) }) : t("progres.marque.avant", { valeur, moment: mois(d, maintenant) }));

/** Ce qu'un record a gagné sur la marque d'avant ; vide pour une première marque. */
export const gainDit = (r: Pick<RecordLu, "kind" | "unite" | "avant" | "gain">, maintenant: Date): string => (!r.avant ? "" : r.gain ? depuis(ecrireGain(r, r.gain), r.avant.date, maintenant) : t("progres.contre", { valeur: ecrireMarque(r, r.avant.valeur) }));

/** La date d'un record et ce qu'il a gagné : « 14 oct., −18 s depuis juin ». */
export function quandEtGain(r: RecordLu, maintenant: Date, jour = jourAnnee): string {
  if (!r.date) return "";
  const date = jour(r.date, maintenant);
  return r.avant ? `${date}, ${gainDit(r, maintenant)}` : capital(t("progres.marque.premier", { jour: date }));
}

/** Les mots du dernier record : quand, puis ce qu'il a battu. */
export function dernierRecord(r: RecordLu, maintenant: Date): { quand: string; phrase: string } {
  const date = r.date!, ecart = Math.round((Format.startOfDay(maintenant).getTime() - Format.startOfDay(date).getTime()) / UN_JOUR);
  const quand = ecart <= 0 ? t("progres.marque.nouveauAujourdhui") : ecart < 7 ? t("progres.marque.nouveau", { jour: formatDate(date, { weekday: "long" }) }) : t("progres.marque.dernier", { jour: jourAnnee(date, maintenant) });
  const nom = nomMarque(r);
  return { quand, phrase: unSeulPoint(`${r.gain ? t("progres.marque.gagne", { nom, gain: ecrireGain(r, r.gain) }) : t("progres.marque.sansGain", { nom })} ${avant(ecrireMarque(r, r.avant!.valeur), r.avant!.date, maintenant)}`) };
}

/** Ce qui distingue deux marques proches, sans la règle : les répétitions et la variante d'une charge, l'échelle d'une cotation. */
export function precision(r: Pick<RecordLu, "kind" | "contexte" | "unite">): string {
  const charge = /réalisée sur (\d+) répétitions\.(?: Variante : (.*?)\.)?/.exec(r.contexte);
  if (charge) return [ecrireValeur("reps", Number(charge[1])), charge[2] ? t("progres.marque.variante", { nom: charge[2] }) : ""].filter(Boolean).join(", ");
  return r.kind === "climbing" ? /^(.*)\. Les systèmes de cotation restent séparés\.$/.exec(r.contexte)?.[1]?.replace(/ · /g, ", ") ?? "" : "";
}

/** Le même record, tel que la carte à partager le lit. */
export const pourPartage = (r: RecordLu): RecordEntry => ({ id: r.id, kind: r.kind, sport: r.sport, label: r.nom, value: r.valeur!, unit: r.unite, log: r.log!, context: r.contexte }) as RecordEntry;

/** La séance où une marque est tombée : l'égaler plus tard n'en fait pas un nouveau record. */
const prise = (r: RecordLu) => r.suite.at(-1)?.log ?? r.log;
/** Les séances qui portent un record actuel, hors durée. */
export function seancesRecord(logs: TrainingLog[]): Set<string> {
  const ids = new Set<string>();
  for (const { sport } of Reponses.sports(logs)) for (const r of Reponses.records(logs, { sport }).liste) if (r.valeur !== null && r.kind !== "duration") ids.add(prise(r)!.id);
  return ids;
}
/** Les records tombés pendant cette séance, trois au plus ; une première distance ou une première durée n'en est pas un. */
export const recordsSeance = (logs: TrainingLog[], log: TrainingLog): RecordLu[] => Reponses.records(logs, { sport: log.sport }).liste
  .filter((r) => r.valeur !== null && prise(r)!.id === log.id && (r.avant || !["distance", "duration"].includes(r.kind)))
  .sort((a, b) => Number(a.kind === "duration") - Number(b.kind === "duration")).slice(0, 3);
