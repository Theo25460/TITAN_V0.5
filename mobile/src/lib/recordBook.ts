import { formatNumber, getLocale, t } from "../i18n";

/* C2 — record names come from the shared module (src/core/web/sport-insights.js records) in French. French keeps
   them unchanged; English and German rebuild them from the record's kind and id (distance, time over a distance, duration, load,
   repetitions, grade). An exercise name is the athlete's own word and stays as written. */
type RecordLike = { id: string; kind: string; label: string };
const kmOf = (id: string) => Number(id.split(":")[2]);

export function recordLabel(r: RecordLike): string {
  if (getLocale() === "fr") return r.label;
  if (r.kind === "distance") return t("progress.records.labelDistance");
  if (r.kind === "time" && Number.isFinite(kmOf(r.id))) return t("progress.records.labelTime", { km: formatNumber(kmOf(r.id), 1) });
  if (r.kind === "duration") return t("progress.records.labelDuration");
  if (r.kind === "climbing") return t("progress.records.labelGrade");
  return r.label;
}
