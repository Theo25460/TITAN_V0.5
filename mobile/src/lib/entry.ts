/* The form of a session (L2): what the last session of the sport suggests, what « Refaire » fills, what another sport keeps. */
import { SportContracts, Sports } from "../core";
import { freshDraft, GRADE_SYSTEMS, type SessionDraft } from "../core/session";
import { entryMetricFields } from "../core/sportMetrics";
import type { TrainingLog } from "../core/types";
import { getLocale } from "../i18n";

/** A stored number, as this person types it. */
export const typed = (v: unknown) => (getLocale() === "en" ? String(v) : String(v).replace(".", ","));

/** Pre-fill from an earlier session (duplicate), like the website's "Refaire cette séance". */
export function prefillFrom(log: TrainingLog, base: SessionDraft): SessionDraft {
  const d = { ...base };
  const det = log.details || {};
  if (log.unit === "km") d.distance = typed(log.val);
  if (log.unit === "m" && Sports.formOf(log.sport) === "swim") d.meters = typed(log.val);
  if (!["min", "h", "km", "m"].includes(log.unit) && log.unit === Sports.unitOf(log.sport) && Sports.formOf(log.sport) === "practice") d.value = typed(log.val);
  const dur = Number(det.duration || det.val2) || 0;
  if (dur > 0) {
    d.durH = dur >= 60 ? String(Math.floor(dur / 60)) : "";
    d.durM = String(Math.floor(dur % 60));
    const sec = Math.round((dur - Math.floor(dur)) * 60);
    d.durS = sec ? String(sec) : "";
  }
  if (det.elevation) d.elevation = String(det.elevation);
  if (det.bio?.rpe) d.rpe = Number(det.bio.rpe);
  if (Array.isArray(det.exercises) && det.exercises.length)
    d.exercises = det.exercises.map((e) => ({
      name: e.name,
      variant: e.variant || "",
      kind: e.kind || "weighted",
      sets: (e.setRows?.length ? e.setRows : [{ weight: e.weight || 0, reps: e.reps || 0, rir: null }]).map((s) => ({ weight: s.weight ? typed(s.weight) : "", reps: s.reps ? String(s.reps) : "", rir: s.rir === null || s.rir === undefined ? "" : String(s.rir), seconds: s.seconds ? String(s.seconds) : "" })),
    }));
  const x = (det.extras || {}) as Record<string, unknown>;
  d.extras = { ...x };
  if (x.pool) d.pool = String(x.pool);
  if (x.climbing_discipline) d.climbing = { ...wallOf(log, d), attempts: x.attempts == null ? "" : String(x.attempts), successes: x.successful_routes == null ? "" : String(x.successful_routes), best: String(x.max_done || "") };
  return d;
}

/** What is judged and not measured (pain, control, quality…): the list shared with the website. */
const { SELF_RATED } = SportContracts as unknown as { SELF_RATED: ReadonlySet<string> };
/** « Refaire »: the measures of that day, never how it felt (the effort, the reps kept in reserve, the other self-ratings). That is said
    again, about today. A correction keeps everything (prefillFrom). */
export function redoFrom(log: TrainingLog, base: SessionDraft): SessionDraft {
  const d = prefillFrom(log, base), extras = Object.fromEntries(Object.entries(d.extras || {}).filter(([k]) => !SELF_RATED.has(k)));
  return { ...d, extras, rpe: null, exercises: d.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s, rir: "" })) })) };
}

/** Where and how it was climbed last time: choices, not results. */
function wallOf(log: TrainingLog, d: SessionDraft): SessionDraft["climbing"] {
  const x = (log.details?.extras || {}) as Record<string, unknown>;
  return { ...d.climbing, discipline: x.climbing_discipline === "Voie" ? "Voie" : "Bloc", location: x.location === "Extérieur" ? "Extérieur" : "Salle", system: String(x.grade_system || d.climbing.system), belay: String(x.belay || "") };
}

/** An empty form. The pool, the wall and the grade system are those of the last time; every result is still to be written. */
export function blankDraft(sport: string, last?: TrainingLog | null): SessionDraft {
  const d = freshDraft(sport);
  const x = (last?.details?.extras || {}) as Record<string, unknown>;
  if (x.pool) d.pool = String(x.pool);
  if (last && x.climbing_discipline) d.climbing = wallOf(last, d);
  else if (sport === "climbing_route") d.climbing = { ...d.climbing, discipline: "Voie", system: GRADE_SYSTEMS.Voie[0] };
  return d;
}

/** The last time, in the shape of the form: it is shown in grey, and never becomes a value by itself. */
export const lastDraft = (last: TrainingLog | null | undefined): SessionDraft | null => (last ? prefillFrom(last, freshDraft(last.sport)) : null);

/** The last session of this sport was measured by TITAN, live. */
export const wasLive = (last: TrainingLog | null | undefined) => !!(last?.details?.live || last?.details?.gps);

const filled = (v: unknown) => v !== undefined && v !== null && v !== "";
/** The measures added by hand last time (their ids): they are open from the start. */
export function usedLastTime(last: TrainingLog | null | undefined, plus = false): string[] {
  if (!last) return [];
  const det = last.details || {};
  const extras = (det.extras || {}) as Record<string, unknown>;
  const minutes = Number(det.duration || det.val2) || 0;
  return [
    ...(Number(det.elevation) > 0 ? ["elevation"] : []), ...(det.note ? ["note"] : []), ...(minutes ? ["duration"] : []), ...(filled(extras.attempts) ? ["attempts"] : []),
    ...entryMetricFields(last.sport, plus, extras).filter((f) => filled(extras[f.id])).map((f) => f.id),
  ];
}

/** « Changer » : another sport, with everything typed that still means the same thing. A recording of the GPS stays with its sport. */
export function changeSport(from: SessionDraft, sport: string, last?: TrainingLog | null): SessionDraft {
  const next = blankDraft(sport, last);
  if (from.gpsRouteId) return next;
  const { when, date, time, zone, durH, durM, durS, rpe, note } = from;
  Object.assign(next, { when, date, time, durH, durM, durS, rpe, note }, zone ? { zone } : {});
  const [before, after] = [Sports.formOf(from.sport), Sports.formOf(sport)];
  if (after === "distance" && before === after) Object.assign(next, { distance: from.distance, gpx: from.gpx, gpxDurationEdited: from.gpxDurationEdited, ...(Sports.hasElevation(sport) ? { elevation: from.elevation } : {}) });
  if (after !== "distance" && before !== "distance" && from.gpx) Object.assign(next, { gpx: from.gpx, gpxDurationEdited: from.gpxDurationEdited });
  if (after === "swim" && before === after) Object.assign(next, { meters: from.meters, ...(from.pool !== SportContracts.defaultPool(from.sport) ? { pool: from.pool } : {}) });
  if ((after === "strength" || after === "bodyweight") && from.exercises.some((e) => e.name.trim())) next.exercises = from.exercises;
  // N2: what was planned follows when it still means the same thing.
  if (from.structure && !from.structure.parties && (before === after || next.exercises === from.exercises)) next.structure = from.structure;
  // F18: the same session keeps its shape from one sport to the other: only durations, they mean the same everywhere.
  if (from.ensemble) Object.assign(next, { ensemble: from.ensemble, ensembleDit: from.ensembleDit, ...(from.structure?.parties ? {} : { structure: from.structure }) });
  if (after === "climbing" && before === after) Object.assign(next, { climbing: from.climbing, extras: { grades: from.extras?.grades } });
  const known = new Set(entryMetricFields(sport, true).map((f) => f.id));
  next.extras = { ...next.extras, ...Object.fromEntries(Object.entries(from.extras ?? {}).filter(([id, v]) => known.has(id) && filled(v))) };
  return next;
}
