/* Créer un objectif (L4 : PLA-08, PLA-11) : les propositions, le nom proposé, les périodes et ce qui est refusé. Les mêmes choix que le site
   (js/app/objectifs.js). Ce qui compte pour un objectif reste dans core/web/insights.js. */
import { Format, Insights, Sports } from "../core";
import type { Goal, TrainingLog } from "../core/types";
import { formatDate, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { valeur } from "./objectifPhrases";
import { connu, dateDe } from "./prevoir";
import { deNom } from "./progresPhrases";
import { shortSport } from "./repeat";

const JOUR = 86400000;
export const MESURES = ["distance", "minutes", "days", "sessions"] as const;
export type Saisie = { metric: Goal["metric"]; target: number; sport: string; start_date: string; end_date: string; title: string };
export type Modele = Saisie & { days: number };

/** « 100 km de course en décembre », « 12 jours de sport ». */
export function nomPropose({ metric, target, sport, start_date, end_date }: Omit<Saisie, "title">): string {
  // i18n-dynamic: "objectifs.noms."
  const nom = t(`objectifs.noms.${metric}` as MessageKey, { valeur: valeur(metric, target || 0), de: connu(sport) ? deNom(shortSport(sport)) : t("objectifs.noms.sport") });
  const a = dateDe(start_date), b = dateDe(end_date);
  const plein = a.getDate() === 1 && a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() && new Date(b.getFullYear(), b.getMonth() + 1, 0).getDate() === b.getDate();
  return (plein ? t("objectifs.noms.mois", { nom, mois: formatDate(a, { month: "long" }) }) : nom).replace(/\s/g, " ");
}

const PAR_MOIS: Record<string, number> = { running: 100, trail: 80, cycling: 300, gravel: 250, mountain_bike: 150, walking: 60, hiking: 60, swimming: 12, open_water_swimming: 12, para_swimming: 12, finswimming: 12 };
/** Une distance s'additionne dans un sport compté en kilomètres, et dans une nage : ses mètres sont convertis. */
export const compteUneDistance = (sport: string) => ["distance", "swim"].includes(Sports.formOf(sport)) && (Sports.unitOf(sport) === "km" || Insights.swims(sport));
/** Quatre propositions, la première dans le sport le plus pratiqué. */
export function modeles({ logs = [], favoris = [], now = new Date() }: { logs?: TrainingLog[]; favoris?: string[]; now?: Date }): Modele[] {
  const compte = new Map<string, number>();
  for (const l of logs) if (connu(l.sport)) compte.set(l.sport, (compte.get(l.sport) ?? 0) + 1);
  const sien = [...compte].sort((a, b) => b[1] - a[1])[0]?.[0] ?? favoris.find(connu) ?? "";
  const liste: { metric: Goal["metric"]; target: number; days: number; sport: string }[] = !sien ? [] : [compteUneDistance(sien) ? { metric: "distance", target: PAR_MOIS[sien] ?? 50, days: 30, sport: sien } : { metric: "sessions", target: 12, days: 28, sport: sien }];
  liste.push({ metric: "days", target: 12, days: 28, sport: "" }, { metric: "minutes", target: 600, days: 30, sport: "" }, { metric: "sessions", target: 8, days: 28, sport: "" });
  return liste.map((m) => { const v = { ...m, start_date: Format.dateKey(now), end_date: Format.dateKey(Format.addDays(now, m.days - 1)) }; return { ...v, title: nomPropose(v) }; });
}

export const PERIODES = ["semaine", "mois4", "mois", "trimestre"] as const;
export type Periode = (typeof PERIODES)[number];
/** Les dates d'une période : à partir d'aujourd'hui, ou le mois entier. */
export function datesDe(id: Periode, now = new Date()): { start_date: string; end_date: string } {
  if (id === "mois") return { start_date: Format.dateKey(new Date(now.getFullYear(), now.getMonth(), 1)), end_date: Format.dateKey(new Date(now.getFullYear(), now.getMonth() + 1, 0)) };
  return { start_date: Format.dateKey(now), end_date: Format.dateKey(Format.addDays(now, { semaine: 7, mois4: 28, trimestre: 90 }[id] - 1)) };
}
export const periodeDe = (v: { start_date: string; end_date: string }, now = new Date()): Periode | "" => PERIODES.find((id) => { const d = datesDe(id, now); return d.start_date === v.start_date && d.end_date === v.end_date; }) ?? "";

/** Le premier refus, et le champ qu'il concerne. */
export function verifier(v: Saisie): { champ: keyof Saisie; phrase: string } | null {
  // i18n-dynamic: "objectifs.erreurs."
  const non = (champ: keyof Saisie, cle: string) => ({ champ, phrase: t(`objectifs.erreurs.${cle}` as MessageKey) }), jourValide = (k: string) => /^\d{4}-\d{2}-\d{2}$/.test(k);
  if (!(v.target > 0)) return non("target", "cible");
  if (v.target > 1000000) return non("target", "cibleHaute");
  if ((v.metric === "sessions" || v.metric === "days") && v.target !== Math.trunc(v.target)) return non("target", "entier");
  if (v.metric === "distance" && v.sport && !compteUneDistance(v.sport)) return { champ: "sport", phrase: t("progress.goals.errDistance") };
  if (!jourValide(v.start_date)) return non("start_date", "debut");
  if (!jourValide(v.end_date)) return non("end_date", "fin");
  if (v.end_date < v.start_date) return non("end_date", "ordre");
  if ((dateDe(v.end_date).getTime() - dateDe(v.start_date).getTime()) / JOUR > 730) return non("end_date", "longue");
  return v.title.trim() ? null : non("title", "nom");
}
