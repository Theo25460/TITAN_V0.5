import { Insights } from "../core";
import type { RepereCondition } from "../core/index";
import { formatNumber, getLocale, t } from "../i18n";
import { nomRepere } from "./repereNoms";

/* C2 — record names come from the shared module (src/core/web/sport-insights.js records) in French. French keeps
   them unchanged; English and German rebuild them from the record's kind and id (distance, time over a distance, duration, load,
   repetitions, grade). An exercise name is the athlete's own word and stays as written. */
type RecordLike = { id: string; kind: string; label: string; sport?: string; mesure?: string; conditions?: RepereCondition[] };
/** « 10 km », « 1 500 m », « 8,42 km » for a loop done again (F6): a mark over a distance, in the unit of its sport. */
export const markDistance = (km: number, sport: string) => (Insights.swims(sport) ? `${formatNumber(Math.round(km * 1000))} m` : `${formatNumber(km, Math.abs(km * 10 - Math.round(km * 10)) < 1e-6 ? 1 : 2)} km`);
export const kmOf = (id: string) => Number(id.split(":")[2]);

export function recordLabel(r: RecordLike): string {
  if (getLocale() === "fr") return r.label;
  if (r.kind === "distance") return t("progress.records.labelDistance");
  if (r.kind === "time" && Number.isFinite(kmOf(r.id))) return t("progress.records.labelTime", { distance: markDistance(kmOf(r.id), r.sport ?? r.id.split(":")[1]!) });
  if (r.kind === "elevation") return t("progress.records.labelElevation");
  if (r.kind === "duration") return t("progress.records.labelDuration");
  if (r.kind === "climbing") return t("progress.records.labelGrade");
  if (r.kind === "mesure") return nomRepere(r, r.label);
  return r.label;
}
