/* AUD-42: « Livre d'or des records » — for each current record, the dated chain of its improvements since the first time. Computed
   from the journal on the phone with the website's record rules, one snapshot per month (bounded cost: at most one record pass per
   month of history). Only a long history makes this book thick, and it cannot be rebuilt elsewhere. */
import { Insights } from "../core";
import type { TrainingLog } from "../core/types";
import { formatNumber, getLocale, t } from "../i18n";

export type RecordStep = { value: number | string; unit: string; date: string; logId: string };

export function recordHistory(logs: TrainingLog[], now = Date.now()): Map<string, RecordStep[]> {
  const pool = logs.filter((l) => l?.sport && l.date && (l.syncStatus === "confirmed" || !l.syncStatus)).slice().sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  const out = new Map<string, RecordStep[]>();
  if (!pool.length) return out;
  const first = new Date(pool[0].date);
  const cursor = new Date(first.getFullYear(), first.getMonth() + 1, 1);
  const ends: number[] = [];
  while (cursor.getTime() < now && ends.length < 240) {
    ends.push(cursor.getTime());
    cursor.setMonth(cursor.getMonth() + 1);
  }
  ends.push(now + 1);
  let i = 0;
  for (const end of ends) {
    while (i < pool.length && new Date(pool[i].date).getTime() < end) i++;
    for (const r of Insights.records(pool.slice(0, i), "all", end - 1)) {
      const steps = out.get(r.id) ?? [];
      const last = steps[steps.length - 1];
      if (!last || last.logId !== r.log.id) steps.push({ value: r.value, unit: r.unit, date: r.log.date, logId: r.log.id });
      out.set(r.id, steps);
    }
  }
  return out;
}

/* C2 — record names and their cautions come from the shared module (src/core/web/sport-insights.js records) in French. French keeps
   them unchanged; English and German rebuild them from the record's kind and id (distance, time over a distance, duration, load,
   repetitions, grade). An exercise name is the athlete's own word and stays as written. */
type RecordLike = { id: string; kind: string; label: string; context: string };
const kmOf = (id: string) => Number(id.split(":")[2]);

export function recordLabel(r: Pick<RecordLike, "id" | "kind" | "label">): string {
  if (getLocale() === "fr") return r.label;
  if (r.kind === "distance") return t("progress.records.labelDistance");
  if (r.kind === "time" && Number.isFinite(kmOf(r.id))) return t("progress.records.labelTime", { km: formatNumber(kmOf(r.id), 1) });
  if (r.kind === "duration") return t("progress.records.labelDuration");
  if (r.kind === "climbing") return t("progress.records.labelGrade");
  return r.label;
}

export function recordContext(r: RecordLike): string {
  if (getLocale() === "fr") return r.context;
  let m: RegExpExecArray | null;
  if (r.kind === "distance") return t("progress.records.noteDistanceText");
  if (r.kind === "time" && Number.isFinite(kmOf(r.id))) return `${t("progress.records.contextTime", { km: formatNumber(kmOf(r.id), 1) })} ${t("progress.records.noteTimeText")}`;
  if (r.kind === "duration") return t("progress.records.noteDurationText");
  if (r.id.startsWith("weight:") && (m = /réalisée sur (\d+) répétitions\.(?: Variante : (.*?)\.)? Ce n’est pas un 1RM estimé\.$/.exec(r.context)))
    return `${m[2] ? t("progress.records.contextWeightVariant", { reps: m[1], variant: m[2] }) : t("progress.records.contextWeight", { reps: m[1] })} ${t("progress.records.noteWeightText")}`;
  if (r.id.startsWith("reps:")) return t("progress.records.contextReps");
  if (r.kind === "climbing" && (m = /^(.*)\. Les systèmes de cotation restent séparés\.$/.exec(r.context))) return m[1] ? t("progress.records.contextGrade", { details: m[1] }) : t("progress.records.contextGradeAlone");
  return r.context;
}
