/* The end of a live session (L2): what the phone measured becomes the usual session draft, and what it could not measure is asked for on
   the same screen. Same fields, same rules and same journal as before: only the detour by the form is gone. */
import { Sports, type GpsAnalysis } from "../core";
import { LiveEngine, LiveVoies, type LiveState } from "../core/live";
import { GRADE_LADDER, type SessionDraft } from "../core/session";
import type { TrainingLog } from "../core/types";
import { blankDraft, lastDraft, typed } from "./entry";
import { draftFromRecording } from "./gpsDraft";
import type { Recording } from "./gpsRecorder";
import { countGrade, countsOf } from "./grades";

/** What the athlete adds at the end. */
export type DirectEnd = { rpe: number | null; distance: string; meters: string; value: string };
export type Missing = "distance" | "meters" | "value";

/** The GPS measured something: without a distance or an effort time, its totals say nothing and the stopwatch counts. */
export const measured = (a: GpsAnalysis | null | undefined) => !!a && a.distanceKm > 0 && a.effortS > 0;

/** What the phone could not measure for this sport. */
export function missingOf(sport: string, a: GpsAnalysis | null): Missing[] {
  const form = Sports.formOf(sport);
  if (form === "distance") return measured(a) ? [] : ["distance"];
  if (form === "swim") return ["meters"];
  return form === "practice" && !["min", "h"].includes(Sports.unitOf(sport)) ? ["value"] : [];
}

/** Filled with the last time where the session cannot be kept without it; the rest stays a grey suggestion. */
export function firstEnd(sport: string, a: GpsAnalysis | null, last: TrainingLog | null): DirectEnd {
  const before = lastDraft(last);
  const missing = missingOf(sport, a);
  return { rpe: null, distance: missing.includes("distance") ? before?.distance ?? "" : "", meters: missing.includes("meters") ? before?.meters ?? "" : "", value: "" };
}

/** Seconds of effort of a session that is paused or over: the GPS's own reading when it measured, the stopwatch otherwise. */
export function effortSeconds(rec: Recording | null, a: GpsAnalysis | null, live: LiveState | null): number {
  if (measured(a)) return a!.effortS;
  if (live) return Math.floor(LiveEngine.activeMs(live, Date.now()) / 1000);
  return rec ? Math.floor(rec.activeMs / 1000) : 0;
}

export function directDraft({ sport, last, rec, analysis, live, end }: { sport: string; last: TrainingLog | null; rec: Recording | null; analysis: GpsAnalysis | null; live: LiveState | null; end: DirectEnd }): SessionDraft {
  const own = live ? LiveEngine.toDraft({ ...live, ended: { ...((live.ended as object | null) ?? { at: live.lastSeenAt }), rpe: end.rpe } } as LiveState) : null;
  let draft: SessionDraft;
  if (rec && measured(analysis)) draft = draftFromRecording(rec, analysis!);
  else {
    const minutes = own?.durationMin ?? Math.max(1, Math.round(rec ? rec.activeMs / 60000 : 0));
    draft = { ...blankDraft(sport, last), durH: minutes >= 60 ? String(Math.floor(minutes / 60)) : "", durM: String(minutes % 60), distance: end.distance.trim(), meters: end.meters.trim(), value: end.value.trim() };
  }
  draft = { ...draft, rpe: end.rpe ?? draft.rpe };
  if (!live || !own) return draft;
  const kind = LiveVoies.resolve(sport).voie === "corps" ? "bodyweight" : "weighted";
  draft = {
    ...draft,
    extras: { ...(draft.extras ?? {}), ...own.extras },
    exercises: own.exercises?.length
      ? own.exercises.map((e) => ({ name: e.name, variant: "", kind, sets: e.setRows.map((r) => ({ weight: r.load != null ? typed(r.load) : "", reps: r.reps != null ? String(r.reps) : "", rir: r.rir != null ? String(r.rir) : "", seconds: "" })) }))
      : draft.exercises,
    live: LiveEngine.journal(live),
  };
  return Sports.formOf(sport) === "climbing" ? climbed(draft, live) : draft;
}

/** The attempts noted between two climbs: how many, how many reached the top, and the grades that exist in the system of this wall. */
function climbed(draft: SessionDraft, live: LiveState): SessionDraft {
  const attempts = live.beats.filter((b) => b.kind === "attempt");
  if (!attempts.length) return draft;
  const sent = attempts.filter((b) => b.data.result === "send" || b.data.result === "flash");
  let next = draft;
  for (const b of sent) {
    const grade = GRADE_LADDER[draft.climbing.system]?.find((g) => g.toLowerCase() === String(b.data.grade ?? "").trim().toLowerCase());
    if (grade) next = countGrade(next, grade, (countsOf(next.extras?.grades)[grade] ?? 0) + 1);
  }
  return { ...next, climbing: { ...next.climbing, attempts: String(attempts.length), successes: String(sent.length) } };
}
