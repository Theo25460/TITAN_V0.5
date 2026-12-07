/* The "moment" after a session, same rules as the website (js/app/moment.js): what was done, the records it set. */
import { Format, Insights, Progress, Sports, Training, type RecordEntry } from ".";
import type { TrainingLog } from "./types";
import { getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

/** The website's names of the session measures (js/app/moment.js). The story card's shared rules recognise these French names, so
    `sessionStory` keeps them; the screens show them in the app language. */
export const METRIC_FR = {
  distance: "Distance", duration: "Durée", pace: "Allure", speed: "Vitesse", elevation: "Dénivelé", exercises: "Exercices", sets: "Séries",
  volume: "Volume", reps: "Répétitions", value: "Valeur", best: "Meilleure", successes: "Réussites", rpe: "Ressenti",
} as const;
export type MetricId = keyof typeof METRIC_FR;
// i18n-dynamic: "session.metric."
export const metricName = (id: MetricId): string => (getLocale() === "fr" ? METRIC_FR[id] : t(`session.metric.${id}` as MessageKey));

const idOf = (l: TrainingLog) => l.client_event_id || (l.details?.client_event_id as string | undefined) || l.id;

/** Up to five measured facts of the session, in the order the website shows them. Labels are display text in the app language (`french`: the website's own names). */
export function sessionMetrics(log: TrainingLog, { french = false }: { french?: boolean } = {}): [string, string][] {
  const L = (id: MetricId) => (french ? METRIC_FR[id] : metricName(id));
  const d = log.details || {};
  const out: [string, string][] = [];
  const minutes = Training.duration(log);
  if (log.unit === "km") {
    out.push([L("distance"), Format.distance(Number(log.val))]);
    if (minutes) {
      out.push([L("duration"), Format.clock(minutes)]);
      out.push(Sports.paceMode(log.sport) === "pace" ? [L("pace"), Format.pace(Number(log.val), minutes)] : [L("speed"), Format.speed(Number(log.val), minutes)]);
    }
    const gpx = d.gpxStats as { ascent?: number } | undefined;
    const elev = Number(d.elevation || gpx?.ascent);
    if (elev > 0) out.push([L("elevation"), `+${Format.number(elev)} m`]);
  } else if (log.unit === "m") {
    out.push([L("distance"), `${Format.number(Number(log.val))} m`]);
    if (minutes) {
      out.push([L("duration"), Format.clock(minutes)]);
      const sec = Math.round((minutes * 60) / (Number(log.val) / 100));
      out.push([L("pace"), `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} /100 m`]);
    }
  } else if (Array.isArray(d.exercises) && d.exercises.length) {
    const ex = d.exercises as { setRows?: unknown[]; sets?: number; volume?: number; totalReps?: number }[];
    const sets = ex.reduce((n, e) => n + (e.setRows?.length || Number(e.sets) || 0), 0);
    const volume = ex.reduce((n, e) => n + (Number(e.volume) || 0), 0);
    const reps = ex.reduce((n, e) => n + (Number(e.totalReps) || 0), 0);
    out.push([L("exercises"), Format.number(ex.length)]);
    out.push([L("sets"), Format.number(sets)]);
    if (volume > 0) out.push([L("volume"), Format.weight(volume)]);
    else if (reps > 0) out.push([L("reps"), Format.number(reps)]);
    if (minutes) out.push([L("duration"), Format.duration(minutes)]);
  } else {
    if (minutes) out.push([L("duration"), Format.duration(minutes)]);
    else out.push([L("value"), `${Format.number(Number(log.val))} ${log.unit || ""}`.trim()]);
    const x = (d.extras || {}) as { max_done?: string; successful_routes?: number; attempts?: number };
    if (x.max_done) out.push([L("best"), x.max_done]);
    if (x.successful_routes !== undefined && Number.isFinite(Number(x.successful_routes))) out.push([L("successes"), x.attempts ? `${x.successful_routes}/${x.attempts}` : String(x.successful_routes)]);
  }
  const rpe = Number((d.bio as { rpe?: number } | undefined)?.rpe);
  if (rpe >= 1 && rpe <= 10) out.push([L("rpe"), `${rpe}/10`]);
  return out.slice(0, 5);
}

/** Records this very session set (or first reference marks for strength, climbing and timed efforts). */
export function sessionRecords(logs: TrainingLog[], log: TrainingLog, now = Date.now()): RecordEntry[] {
  const t = new Date(log.date).getTime();
  if (!Number.isFinite(t)) return [];
  return Progress.newRecords(logs, t, t + 1, now + 1000)
    .filter((r) => idOf(r.log) === idOf(log))
    .sort((a, b) => Number(a.kind === "duration") - Number(b.kind === "duration"))
    .slice(0, 3);
}

export const recordText = (r: RecordEntry, value: number | string = r.value) => Format.recordValue(r.unit, Number(value));

/** Sessions that hold one of the athlete's current records (one pass of the website's record rules). */
export function recordHolders(logs: TrainingLog[], now = Date.now()): Set<string> {
  const ids = new Set<string>();
  for (const r of Insights.records(Progress.activeLogs(logs, now), "all", now)) if (r.kind !== "duration") ids.add(r.log.id);
  return ids;
}
