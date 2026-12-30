/* The "moment" after a session, same rules as the website (js/app/moment.js): what was done, the records it set. */
import { Format, Insights, Progress, Sports, Training, type RecordEntry } from ".";
import type { TrainingLog } from "./types";
import { getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

/** The website's names of the session measures (js/app/moment.js). The story card's shared rules recognise these French names, so
    `sessionStory` keeps them; the screens show them in the app language. */
export const METRIC_FR = {
  distance: "Distance", duration: "Durée", pace: "Allure", speed: "Vitesse", elevation: "Dénivelé", exercises: "Exercices", sets: "Séries",
  volume: "Volume", reps: "Répétitions", jumps: "Sauts", value: "Valeur", best: "Meilleure", successes: "Réussites", rpe: "Ressenti",
} as const;
export type MetricId = keyof typeof METRIC_FR;
// i18n-dynamic: "session.metric."
export const metricName = (id: MetricId): string => (getLocale() === "fr" ? METRIC_FR[id] : t(`session.metric.${id}` as MessageKey));

const idOf = (l: TrainingLog) => l.client_event_id || (l.details?.client_event_id as string | undefined) || l.id;

/** The session as its measures need it: small enough for a navigation parameter. */
export type Measured = Pick<TrainingLog, "sport" | "unit" | "val" | "details">;

/** The measured facts of a session, in the order the website shows them: what the screens, the story card and the result all read. `part`: the
    metres and the seconds of the part of its route that is shown; they take the place of the session's own, and an unknown time is not told. */
export function measuresOf(log: Measured, part: { m: number; s: number | null } | null = null): [MetricId, string][] {
  const d = log.details || {};
  const out: [MetricId, string][] = [];
  const minutes = part ? (part.s ?? 0) / 60 : Training.duration(log as TrainingLog);
  const val = !part ? Number(log.val) : log.unit === "km" ? part.m / 1000 : log.unit === "m" ? part.m : Number(log.val);
  if (log.unit === "km") {
    out.push(["distance", Format.distance(val)]);
    if (minutes) {
      out.push(["duration", Format.clock(minutes)]);
      out.push(Sports.paceMode(log.sport) === "pace" ? ["pace", Format.pace(val, minutes)] : ["speed", Format.speed(val, minutes)]);
    }
    const gpx = d.gpxStats as { ascent?: number } | undefined;
    const elev = Number(d.elevation || gpx?.ascent);
    if (elev > 0) out.push(["elevation", `+${Format.number(elev)} m`]);
  } else if (log.unit === "m") {
    out.push(["distance", `${Format.number(val)} m`]);
    if (minutes) {
      out.push(["duration", Format.clock(minutes)]);
      // A pace per 100 m is a swimmer's: a load carried over 200 m has none.
      const sec = Math.round((minutes * 60) / (val / 100));
      if (Insights.swims(log.sport)) out.push(["pace", `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")} /100 m`]);
    }
  } else if (Array.isArray(d.exercises) && d.exercises.length) {
    const ex = d.exercises as { setRows?: unknown[]; sets?: number; volume?: number; totalReps?: number }[];
    const sets = ex.reduce((n, e) => n + (e.setRows?.length || Number(e.sets) || 0), 0);
    const volume = ex.reduce((n, e) => n + (Number(e.volume) || 0), 0);
    const reps = ex.reduce((n, e) => n + (Number(e.totalReps) || 0), 0);
    out.push(["exercises", Format.number(ex.length)]);
    out.push(["sets", Format.number(sets)]);
    if (volume > 0) out.push(["volume", Format.weight(volume)]);
    else if (reps > 0) out.push(["reps", Format.number(reps)]);
    if (minutes) out.push(["duration", Format.duration(minutes)]);
  } else {
    const jumps = log.unit === "saut" && Number(log.val) > 0;
    if (jumps) out.push(["jumps", Format.number(Number(log.val))]);
    if (minutes) out.push(["duration", Format.duration(minutes)]);
    else if (!jumps && !part) out.push(["value", `${Format.number(Number(log.val))} ${log.unit || ""}`.trim()]);
    const x = (d.extras || {}) as { max_done?: string; successful_routes?: number; attempts?: number };
    if (x.max_done) out.push(["best", x.max_done]);
    if (x.successful_routes !== undefined && Number.isFinite(Number(x.successful_routes))) out.push(["successes", x.attempts ? `${x.successful_routes}/${x.attempts}` : String(x.successful_routes)]);
  }
  const rpe = Number((d.bio as { rpe?: number } | undefined)?.rpe);
  if (rpe >= 1 && rpe <= 10) out.push(["rpe", `${rpe}/10`]);
  return out.slice(0, 5);
}

/** The same with their names, in the app language (`french`: the website's own names). */
export const sessionMetrics = (log: Measured, { french = false, part = null }: { french?: boolean; part?: { m: number; s: number | null } | null } = {}): [string, string][] =>
  measuresOf(log, part).map(([id, value]) => [french ? METRIC_FR[id] : metricName(id), value]);

/** Records this very session set (or first reference marks for strength, climbing and timed efforts). */
export function sessionRecords(logs: TrainingLog[], log: TrainingLog, now = Date.now()): RecordEntry[] {
  const t = new Date(log.date).getTime();
  if (!Number.isFinite(t)) return [];
  // No end: a session logged afterwards never announces a mark already beaten since.
  return Progress.newRecords(logs, t, Infinity, now + 1000)
    .filter((r) => idOf(r.log) === idOf(log))
    .sort((a, b) => Number(a.kind === "duration") - Number(b.kind === "duration"))
    .slice(0, 3);
}

/** The record this session beat, or null: neither a first mark, nor a value written like the one before it. The result screen, the image,
    the friends' moment and the rating request all read this one. */
export const beatenRecord = (logs: TrainingLog[], log: TrainingLog, now = Date.now()): RecordEntry | null =>
  sessionRecords(logs, log, now).find((r) => !r.first && !!r.previous && recordText(r) !== recordText(r, r.previous.value)) ?? null;

/** A climbing grade is a word (« 6b+ »): it is written as it is, never read as a number. */
export const recordText = (r: RecordEntry, value: number | string = r.value) => (typeof value === "string" && !Number.isFinite(Number(value)) ? value : Format.recordValue(r.unit, Number(value)));
