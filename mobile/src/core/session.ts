/* Session form → server payload. Port of js/app/seance.js build() and titanSanitizeSessionDetails() from the website,
   so a session recorded on Android has exactly the same shape as one recorded on titan-app.fr: same units, same
   val/val1/val2/duration fields, same exercise rows, same bounds. The server recomputes effort and rewards. */
import { Fuseau, Insights, SessionMatch, SportContracts, Sports, Structure, Training, type GpxResult, type PlaceLookup, type SportForm } from "./index";
import type { Bloc, ExerciceSaisi, Mesures, PartieSaisie, Serie } from "./structureTypes";
import type { Exercise, SessionDetails, TrainingLog, TrainingPayload, ZoneSource } from "./types";
import { catalogSlug, entryMetricFields, metricFields, metricLabel, metricUnitLabel, metricValue, metricVisible, sanitizeMetrics } from "./sportMetrics";
import { formatNumber, getLocale, hasMessage, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { sanitizeLiveJournal, type LiveJournal } from "./liveJournal";

/** `done` and `rest` stay on this phone (L2): a set that was ticked, the rest chosen for an exercise. exerciseDraftPayload never sends them. */
export type SetDraft = { weight: string; reps: string; rir: string; seconds: string; done?: boolean; /** N2 : la cible de la série. Elle reste une cible tant que les cases sont vides. */ prevu?: Serie };
/** `ex`: the exercise of the library, or « mine:<id> »; `remplace`: the one it takes the place of, that day; `partie`: its part of a combined session (N2). */
export type ExerciseDraft = { name: string; variant: string; kind: "weighted" | "bodyweight" | "hold"; sets: SetDraft[]; rest?: number; ex?: string; remplace?: string; partie?: number };
/** N2 : une partie d'une séance combinée, comme elle se tape. `efforts` : ses répétitions prévues ; faites, chaque série porte `done`. */
export type PartieDraft = { sport: string; durH: string; durM: string; durS: string; distance: string; plan?: Mesures; efforts?: Bloc[] };
/** N2 : ce qu'un modèle ou plusieurs sports ajoutent au brouillon. `origine` : le modèle. L'épreuve choisie est le sport du brouillon. */
export type StructureDraft = { origine?: string; titre?: string; plan?: Mesures; efforts?: Bloc[]; parties?: PartieDraft[] };
export type ClimbingDraft = { discipline: "Bloc" | "Voie"; location: "Salle" | "Extérieur"; system: string; belay: string; attempts: string; successes: string; best: string };

type AnalysedGpx = Extract<GpxResult, { ok: true }>;
/** B2 C2-10: `fileKm` is the distance read in the file (or measured by TITAN's GPS recording) when it was imported, kept apart from the
    Distance field the athlete may correct; `kind` and `routeType` say what the file is (recorded track, track without times, planned
    route), as the parser read it. Display only: none of them is sent with the session (gpxStats lists its own fields). Drafts stored
    before them simply lack them. */
type DraftGpx = Pick<AnalysedGpx, "movingMinutes" | "elapsedMinutes" | "ascent" | "descent" | "points"> & Partial<Pick<AnalysedGpx, "timing" | "start" | "kind" | "routeType" | "longGaps">> & {
  fileKm?: number | null;
  /** Mission R9. `filled`: what the file wrote in the form, the only values another file may replace. `kept`: a typed value was kept. */
  format?: "gpx" | "tcx" | "fit"; meters?: number; ignoredPoints?: number; filledAltitudes?: number; skippedSets?: number; damaged?: boolean; truncated?: boolean; kept?: boolean; filled?: Record<string, string>;
};
/** One session read in a watch file (src/lib/activityFile.ts). `sport` is empty when the file does not say it. */
export type FilePart = AnalysedGpx & { format?: "gpx" | "tcx" | "fit"; sport?: string; meters?: number; pool?: string; exercises?: ExerciseDraft[]; seriesSautees?: number; damaged?: boolean; truncated?: boolean; /** N3: only when it was asked for, null for a session without positions. */ trace?: import("../lib/gpsTrack").EncodedTrack | null; /** F27: the minutes ahead of UTC the file or the watch wrote. */ decalage?: number | null };
/** F27: where the session took place, how that is known, and the instant its day and hour were read from (to the minute). */
export type DraftZone = { name: string; source: ZoneSource; ms: number };

export type SessionDraft = {
  sport: string;
  when: "now" | "yesterday" | "other";
  date: string; // YYYY-MM-DD (local, or on the clock of `zone`)
  time: string; // HH:MM (local, or on the clock of `zone`)
  /** F27: only for a day read in a file, or the one of a session that is corrected. Absent: this device's zone. */
  zone?: DraftZone | null;
  distance: string;
  meters: string;
  value: string;
  durH: string;
  durM: string;
  durS: string;
  elevation: string;
  pool: string;
  exercises: ExerciseDraft[];
  climbing: ClimbingDraft;
  rpe: number | null;
  note: string;
  extras?: Record<string, unknown>;
  gpx?: DraftGpx | null;
  gpxDurationEdited?: boolean;
  gpsRouteId?: string;
  /** N3: the athlete keeps the trace of the file; it waits beside the draft (lib/fileTrace.ts). */
  keepTrace?: boolean;
  /** V1.7.7: what TITAN's own GPS recording measured (the engine's digest, the structured session and the goal when there were
      any). Travels to `details.gps` with the session; holds totals only, never a position. */
  gps?: Record<string, unknown> | null;
  /** Queue key of a session the server refused, that this draft corrects (« Corriger et renvoyer », V1.6.1). Kept with the draft. */
  replaces?: string;
  /** TITAN LIVE journal of the session, settled by the server after saving (cosmetic world progression only). */
  live?: LiveJournal | null;
  /** V1.6.2: journal entries the athlete said are OTHER efforts (« Ce sont deux séances »); saved with the session. */
  distinctFrom?: string[];
  /** N2 : le modèle ouvert, ou les parties d'une séance combinée. Absent : la séance d'avant, à l'identique. */
  structure?: StructureDraft;
  /** F18 : la séance commune que cette séance fait (details.together), et sa forme, telle qu'on l'a choisie. */
  ensemble?: string;
  ensembleDit?: string;
};

export const GRADE_SYSTEMS = { Bloc: ["Fontainebleau bloc", "V-scale bloc"], Voie: ["Français voie"] } as const;
export const BELAYS = ["Tête", "Moulinette", "Auto-assurage"] as const;
/** AUD-29: grades offered as chips (one tap instead of typing « 6a+ »), each accepted by the grade check below. */
export const GRADE_LADDER: Record<string, string[]> = {
  "Fontainebleau bloc": ["3", "4", "4+", "5", "5+", "6A", "6A+", "6B", "6B+", "6C", "6C+", "7A", "7A+", "7B", "7B+", "7C", "7C+", "8A"],
  "V-scale bloc": ["VB", "V0", "V1", "V2", "V3", "V4", "V5", "V6", "V7", "V8", "V9", "V10", "V11", "V12"],
  "Français voie": ["4b", "4c", "5a", "5b", "5c", "6a", "6a+", "6b", "6b+", "6c", "6c+", "7a", "7a+", "7b", "7b+", "7c", "7c+", "8a", "8a+", "8b"],
};
/** The words of a perceived effort from 1 to 10 (display only: the session stores the number). */
// i18n-dynamic: "session.rpe."
export const rpeText = (n: number): string | undefined => (Number.isInteger(n) && n >= 1 && n <= 10 ? t(`session.rpe.${n}` as MessageKey) : undefined);
export const COMMON_EXERCISES = ["Développé couché", "Squat", "Soulevé de terre", "Développé militaire", "Rowing barre", "Tractions", "Dips", "Fentes", "Presse à cuisses", "Hip thrust", "Tirage vertical", "Tirage horizontal", "Curl biceps", "Extension triceps", "Élévations latérales", "Leg curl", "Leg extension", "Mollets", "Pompes", "Gainage"];
export const COMMON_MOVES = ["Pompes", "Tractions", "Dips", "Squats", "Fentes", "Gainage (planche)", "Planche latérale", "Burpees", "Relevés de jambes", "Muscle-up", "Pistol squat", "L-sit", "Front lever", "Handstand"];

/* C2 — the suggested exercise names, the climbing grade systems, belays, disciplines and places are STORED values (sent to the
   server; exercise names also key the records through exerciseKey). The canonical French value is always the one stored; only its
   display follows the language, from a table indexed by the French value. A name typed freely is never translated. */
// i18n-dynamic: "session.exercise."
// i18n-dynamic: "session.climb."
function storedLabel(prefix: string, value: string): string {
  if (getLocale() === "fr" || !value) return value;
  const key = `${prefix}${catalogSlug(value)}`;
  return hasMessage(key) ? t(key as MessageKey) : value;
}
/** A suggested exercise or move, as shown on its chip (the French name is what the session keeps). */
export const exerciseLabel = (name: string) => storedLabel("session.exercise.", name);
/** C2-P2-6 / REPO-C2-08 (E3): the name typed in the exercise field, back to its stored value. A suggestion shown in the app language
    is kept under its canonical French name (records and history stay keyed on it); any other text is kept as typed. */
export function exerciseFromInput(text: string): string {
  if (getLocale() === "fr") return text;
  const typed = text.trim().toLowerCase();
  if (!typed) return text;
  for (const name of [...COMMON_EXERCISES, ...COMMON_MOVES]) if (exerciseLabel(name).toLowerCase() === typed) return name;
  return text;
}
/** Bloc, Voie, Salle, Extérieur, a grade system or a belay, as shown (the French value is what the session keeps). */
export const climbLabel = (value: string) => storedLabel("session.climb.", value);

const pad = (n: number) => String(n).padStart(2, "0");
export const localDateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function freshDraft(sport: string, now = new Date()): SessionDraft {
  const form = Sports.formOf(sport);
  return {
    sport,
    when: "now",
    date: localDateKey(now),
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    distance: "",
    meters: "",
    value: "",
    durH: "",
    durM: "",
    durS: "",
    elevation: "",
    pool: SportContracts.defaultPool(sport),
    exercises: form === "strength" || form === "bodyweight" ? [emptyExercise(form === "bodyweight" ? "bodyweight" : "weighted")] : [],
    climbing: { discipline: "Bloc", location: "Salle", system: "Fontainebleau bloc", belay: "", attempts: "", successes: "", best: "" },
    rpe: null,
    note: "",
  };
}

export const emptySet = (): SetDraft => ({ weight: "", reps: "", rir: "", seconds: "" });
export const emptyExercise = (kind: ExerciseDraft["kind"] = "weighted"): ExerciseDraft => ({ name: "", variant: "", kind, sets: [emptySet()] });

/** French decimal input: "12,5" → 12.5; blank → null. */
export function num(v: unknown): number | null {
  if (v === null || v === undefined || String(v).trim() === "") return null;
  const n = Number(String(v).replace(",", ".").trim());
  return Number.isFinite(n) ? n : null;
}

export function draftDuration(d: Pick<SessionDraft, "durH" | "durM" | "durS">): number | null {
  const total = (num(d.durH) || 0) * 60 + (num(d.durM) || 0) + (num(d.durS) || 0) / 60;
  return total > 0 ? Math.round(total * 100) / 100 : null;
}

export function durationFields(minutes: number | null | undefined) {
  const seconds = Math.round((minutes ?? 0) * 60);
  if (seconds <= 0) return { durH: "", durM: "", durS: "" };
  return { durH: String(Math.floor(seconds / 3600) || ""), durM: String(Math.floor((seconds % 3600) / 60)), durS: String(seconds % 60 || "") };
}

function hasDerivedDuration(draft: SessionDraft) {
  if (!draft.gpx || draft.gpxDurationEdited) return false;
  // Older drafts could have used elapsed time when moving time was unavailable.
  const minutes = draft.gpx.timing ? draft.gpx.movingMinutes : draft.gpx.movingMinutes || draft.gpx.elapsedMinutes;
  const previous = durationFields(minutes);
  return draft.durH === previous.durH && draft.durM === previous.durM && draft.durS === previous.durS;
}

/** The day and the hour of an instant, on the clock of the place where it happened. */
export function dated(ms: number, zone: string, source: ZoneSource): Pick<SessionDraft, "when" | "date" | "time" | "zone"> {
  const { date, heure } = Fuseau.horloge(ms, zone);
  return { when: "other", date, time: heure, zone: { name: zone, source, ms: Math.floor(ms / 60000) * 60000 } };
}
/** The zone that travels with the session: only for a day that carries one. */
export const zoneOf = (d: Pick<SessionDraft, "when" | "zone">): DraftZone | null => (d.when === "other" && d.zone && Fuseau.valide(d.zone.name) ? d.zone : null);
/** The same, when it is not the one of this device. */
export const awayZone = (d: Pick<SessionDraft, "when" | "zone">): DraftZone | null => { const z = zoneOf(d); return z && z.name !== Fuseau.appareil() ? z : null; };

const readBy = (start: string | null | undefined, now: Date) => { const ms = start ? Date.parse(start) : NaN; return ms <= now.getTime() ? ms : null; };

const written = (v: unknown) => v !== undefined && v !== null && String(v).trim() !== "";
const sameValue = (a: unknown, b: unknown) => { const [x, y] = [num(a), num(b)]; return x !== null && y !== null ? x === y : String(a ?? "") === String(b ?? ""); };
/** What an earlier file wrote. A draft stored before R9 only tells its distance and its climb. */
const filledBy = (gpx: SessionDraft["gpx"]): Record<string, string> => gpx?.filled ?? (gpx ? { distance: String(gpx.fileKm ?? ""), elevation: String(gpx.ascent ?? "") } : {});

/** Copy only measured values. A file fills what is empty and what an earlier file wrote; a typed value always stays, and `gpx.kept`
    says so. Same rule as the website (js/app/seance.js, applyGpx). `fields`: the other measures of the file this sport can keep.
    `lookup`: the table of places, when the file needs it (src/lib/activityFile.ts, placeTable). */
export function applyGpxImport(draft: SessionDraft, result: FilePart, now = new Date(), fields: Record<string, string> = {}, lookup: PlaceLookup | null = null): SessionDraft {
  const { movingMinutes, elapsedMinutes, ascent, descent, points, timing, start, kind, routeType, longGaps } = result;
  const fileKm = Number.isFinite(result.distanceKm) ? result.distanceKm : null;
  const form = Sports.formOf(draft.sport);
  const before = filledBy(draft.gpx);
  const filled: Record<string, string> = {};
  let kept = false;
  const pick = (id: string, current: unknown, value: string) => {
    if (written(current) && !sameValue(current, before[id])) {
      if (value && !sameValue(current, value)) kept = true;
      return current;
    }
    if (value) filled[id] = value;
    return value;
  };
  const next: SessionDraft = { ...draft, gpsRouteId: undefined, gps: undefined, keepTrace: undefined };
  if (hasDerivedDuration(draft) || draftDuration(draft) === null) {
    if ((movingMinutes ?? 0) > 0 || hasDerivedDuration(draft)) Object.assign(next, durationFields(movingMinutes), { gpxDurationEdited: false });
  } else if ((movingMinutes ?? 0) > 0 && Math.abs(draftDuration(draft)! - movingMinutes!) >= 1) kept = true;
  if (form === "distance") {
    next.distance = String(pick("distance", draft.distance, fileKm ? String(fileKm).replace(".", ",") : ""));
    next.elevation = String(pick("elevation", draft.elevation, ascent !== null ? String(ascent) : ""));
  } else if (form === "swim") {
    next.meters = String(pick("meters", draft.meters, String(result.meters || Math.round((fileKm ?? 0) * 1000) || "")));
    if (result.pool && (draft.pool === SportContracts.defaultPool(draft.sport) || draft.pool === before.pool)) next.pool = filled.pool = result.pool;
  } else if ((form === "strength" || form === "bodyweight") && result.exercises?.length) {
    const typed = draft.exercises.some((e) => e.sets.some((s) => [s.weight, s.reps, s.seconds].some(written)));
    if (typed && !before.exercises) kept = true;
    else {
      next.exercises = result.exercises.map((e) => ({ ...e, sets: e.sets.map((s) => ({ ...s })) }));
      filled.exercises = "1";
    }
  }
  const extras = { ...(draft.extras ?? {}) };
  for (const [id, value] of Object.entries(before)) if (id.startsWith("extras.") && !(id.slice(7) in fields) && sameValue(extras[id.slice(7)], value)) delete extras[id.slice(7)];
  for (const [id, value] of Object.entries(fields)) extras[id] = pick(`extras.${id}`, extras[id], value);
  if (Object.keys(extras).length || draft.extras) next.extras = extras;
  const measured = readBy(start, now), previous = readBy(draft.gpx?.start, now), device = Fuseau.appareil();
  const read = previous === null ? null : Fuseau.horloge(previous, zoneOf(draft)?.name ?? device);
  const datedByFile = read && draft.when === "other" && draft.date === read.date && draft.time === read.heure;
  if (measured !== null && (draft.when === "now" || datedByFile)) {
    const { zone, source } = Fuseau.choisir({ ms: measured, decalage: result.decalage, depart: Fuseau.depart(result), chercher: lookup, appareil: device });
    Object.assign(next, dated(measured, zone, source));
  } else if (measured === null && datedByFile) Object.assign(next, { when: "now", zone: null });
  next.gpx = {
    movingMinutes, elapsedMinutes, ascent, descent, points, timing, start, kind, routeType, longGaps, fileKm, filled,
    ...(result.format ? { format: result.format } : {}), ...(result.meters ? { meters: result.meters } : {}), ...(result.ignoredPoints ? { ignoredPoints: result.ignoredPoints } : {}),
    ...(result.filledAltitudes ? { filledAltitudes: result.filledAltitudes } : {}), ...(result.seriesSautees ? { skippedSets: result.seriesSautees } : {}), ...(result.damaged ? { damaged: true } : {}), ...(result.truncated ? { truncated: true } : {}), ...(kept ? { kept } : {}),
  };
  return next;
}

/** The day read in the file stays when the file is taken away, on the clock of this phone when its place was only known by the file. */
const removedDay = (d: SessionDraft): Partial<SessionDraft> => { const z = zoneOf(d); return z && z.source !== "chosen" ? { ...dated(z.ms, Fuseau.appareil(), "device"), zone: null } : {}; };

export function removeGpxImport(draft: SessionDraft): SessionDraft {
  return { ...draft, ...(hasDerivedDuration(draft) ? durationFields(null) : {}), ...removedDay(draft), gpx: null, gpsRouteId: undefined, gps: undefined, keepTrace: undefined };
}

export function performedAt(d: SessionDraft, now = new Date()): Date | null {
  // « Maintenant » is saved right after the effort: the session starts its duration earlier (same rule as the website).
  if (d.when === "now") {
    const minutes = draftDuration(d);
    return minutes && minutes <= 1440 ? new Date(now.getTime() - Math.round(minutes * 60000)) : now;
  }
  if (d.when === "yesterday") {
    const y = new Date(now);
    y.setDate(y.getDate() - 1);
    const [hh, mm] = (d.time || "18:00").split(":").map(Number);
    y.setHours(Number.isFinite(hh) ? hh : 18, Number.isFinite(mm) ? mm : 0, 0, 0);
    return y;
  }
  const zone = zoneOf(d);
  if (zone) {
    // The instant of the file stays exact, even in the hour that happens twice in October, until the day or the hour is changed.
    const read = Fuseau.horloge(zone.ms, zone.name);
    const ms = read.date === d.date && read.heure === (d.time || "12:00") ? zone.ms : Fuseau.instant(d.date, d.time, zone.name);
    return ms === null ? null : new Date(ms);
  }
  const at = new Date(`${d.date}T${d.time || "12:00"}:00`);
  return Number.isNaN(at.getTime()) ? null : at;
}

export function exerciseDraftPayload(exercises: ExerciseDraft[]): Exercise[] {
  return exercises
    .filter((e) => e.name.trim())
    .map((e) => {
      const kind = e.kind || "weighted";
      const rows = e.sets
        .map((s) => ({ weight: num(s.weight) || 0, reps: num(s.reps), rir: num(s.rir), seconds: num(s.seconds) }))
        .filter((s) => (kind === "hold" ? (s.seconds || 0) > 0 : (s.reps || 0) > 0));
      return {
        name: e.name.trim(),
        variant: e.variant.trim(),
        kind,
        setRows: rows.map((r) => (kind === "hold" ? { weight: r.weight, seconds: r.seconds || 0, rir: null } : { weight: r.weight, reps: r.reps || 0, rir: r.rir })),
      };
    })
    .filter((e) => e.setRows.length);
}

export function exerciseDrafts(exercises: Exercise[] = []): ExerciseDraft[] {
  return exercises.map((e) => ({ name: e.name, variant: e.variant || "", kind: e.kind || "weighted", sets: (e.setRows || []).map((s) => ({ weight: String(s.weight ?? 0), reps: String(s.reps ?? ""), rir: s.rir == null ? "" : String(s.rir), seconds: String(s.seconds ?? "") })) }));
}

/** How an exercise name is compared across sessions: case, accents and spacing do not matter. */
export const exerciseKey = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

export type LastPerformance = { date: string; sets: SetDraft[]; summary: string };

/** AUD-16: the most recent time this exercise was done in the journal (newest first), as reusable set rows and a one-line summary.
    Read from the local journal only: nothing is sent and nothing is estimated. */
export function lastPerformance(logs: TrainingLog[], name: string): LastPerformance | null {
  const key = exerciseKey(name);
  if (!key) return null;
  for (const log of logs) {
    const ex = (log.details?.exercises || []).find((e) => exerciseKey(e.name || "") === key && (e.setRows || []).length);
    if (!ex) continue;
    const sets = exerciseDrafts([ex])[0].sets;
    const rows = ex.setRows || [];
    const n = rows.length;
    let summary: string;
    if (ex.kind === "hold") summary = `${n} × ${Math.max(...rows.map((r) => r.seconds || 0))} s`;
    else {
      const top = rows.reduce((best, r) => ((r.weight || 0) > (best.weight || 0) || ((r.weight || 0) === (best.weight || 0) && (r.reps || 0) > (best.reps || 0)) ? r : best), rows[0]);
      const weight = getLocale() === "fr" ? String(top.weight).replace(".", ",") : formatNumber(Number(top.weight), 2);
      const load = top.weight ? `${weight} kg × ${top.reps || 0}` : t("session.last.reps", { reps: top.reps || 0 });
      summary = t("session.last.sets", { count: n, load });
    }
    return { date: log.date, sets, summary };
  }
  return null;
}

export function exerciseDraftError(exercises: ExerciseDraft[]): string | null {
  for (const e of exercises) for (const s of e.sets) {
    const values = e.kind === "hold" ? [[s.seconds, 1, 3600, true], [s.weight, 0, 1000, false]] : [[s.reps, 1, 500, true], [s.weight, 0, 1000, false], [s.rir, 0, 10, false]];
    for (const [raw, min, max, integer] of values) {
      if (raw === "") continue;
      const n = num(raw);
      if (n === null || n < Number(min) || n > Number(max) || (integer && !Number.isInteger(n))) return e.kind === "hold" ? t("session.error.holdRange") : t("session.error.setRange");
    }
  }
  return null;
}

/** « Vérifie « label » (min à max unit). »: the bounds of a catalogue number field, in the app language. */
export function metricCheck(field: { id: string; label: string; type: string; min?: number; max?: number; unit?: string }): string {
  const label = metricLabel(field);
  if (field.type !== "number") return t("session.error.metric", { label });
  const n = (v: number) => (getLocale() === "fr" ? String(v) : formatNumber(v, 2));
  const range = { label, min: n(field.min ?? 0), max: n(field.max ?? 1000000) };
  return field.unit ? t("session.error.metricRangeUnit", { ...range, unit: metricUnitLabel(field.unit) }) : t("session.error.metricRange", range);
}

export type BuildResult = { details: SessionDetails; errors: { message: string; field: string | null }[]; unit: string; val: number; at: Date | null; form: SportForm; /** N2 : le sport d'une séance combinée, quand ce n'est pas celui du brouillon. */ sport?: string };

/* ---------- N2 : la structure d'une séance ---------- */
export const saisi = (e: ExerciseDraft): ExerciceSaisi => ({ name: e.name, variant: e.variant, kind: e.kind, ex: e.ex, repos: e.rest, remplace: e.remplace, partie: e.partie, sets: e.sets });
/** La distance d'une partie se tape en mètres pour la nage, en kilomètres ailleurs. */
export const enMetres = (sport: string) => sport !== Structure.TRANSITION && Sports.formOf(sport) === "swim";
/** Seuls les sports de distance et de nage ont une distance. */
export const aUneDistance = (sport: string) => sport !== Structure.TRANSITION && ["distance", "swim"].includes(Sports.formOf(sport));
export const aDesExercices = (sport: string) => sport !== Structure.TRANSITION && ["strength", "bodyweight"].includes(Sports.formOf(sport));
export function partieSaisie(p: PartieDraft): PartieSaisie {
  const min = draftDuration(p), d = aUneDistance(p.sport) ? num(p.distance) : null;
  return { sport: p.sport, plan: p.plan, done: { ...(min ? { min } : {}), ...(d ? (enMetres(p.sport) ? { m: d } : { km: d }) : {}) }, efforts: p.efforts };
}
/** Le sport de la ligne du journal : celui de la saisie, sauf pour plusieurs sports, où leurs parties le disent. Ses mesures sont celles que
    l'écran propose et que la séance garde. */
export const sportEcrit = (d: SessionDraft) => (d.structure?.parties ? Structure.composer(d.structure.parties.map(partieSaisie), d.sport).sport : "") || d.sport;
/** Les exercices dans l'ordre de leurs parties : on a pu en ajouter à la première après la deuxième, ou remonter un sport. */
const enOrdre = (exercises: ExerciseDraft[]) => [...exercises].sort((a, b) => (a.partie ?? 0) - (b.partie ?? 0));
/** Rien d'écrit, ou un nombre qui n'est pas négatif. */
const lisible = (v: string) => !String(v ?? "").trim() || (num(v) ?? -1) >= 0;

const distincte = (ids: string[], now: Date) => ({ distinct_from: [...new Set(ids.map(String))].slice(0, 4), decided_at: now.toISOString() });

/** Une séance combinée : chaque partie dit sa durée, l'ensemble fait une seule ligne du journal (Structure.composer). */
function buildCombined(d: SessionDraft, parties: PartieDraft[], base: BuildResult, now: Date): BuildResult {
  const { errors, details } = base, lues = parties.map(partieSaisie), faits = enOrdre(d.exercises), exercises = exerciseDraftPayload(faits);
  const fail = (message: string, field: string) => errors.push({ message, field });
  lues.forEach((p, k) => {
    const tapee = parties[k]!, { min = null, km = null, m = null } = p.done ?? {};
    if (![tapee.durH, tapee.durM, tapee.durS].every(lisible)) fail(t("modeles.nombre"), `parties.${k}`);
    else if (min === null && p.sport !== Structure.TRANSITION) fail(t("modeles.dureeSport"), `parties.${k}`);
    if (aUneDistance(p.sport) && !lisible(tapee.distance)) return fail(t("modeles.nombre"), `parties.${k}.distance`);
    for (const issue of Training.measureIssues({ sport: p.sport, km, meters: m, minutes: min })) fail(issue.message, issue.field === "duration" ? `parties.${k}` : `parties.${k}.distance`);
  });
  for (const issue of Training.measureIssues({ exercises })) fail(issue.message, "exercises");
  const ligne = Structure.composer(lues, d.sport), sport = ligne.sport || d.sport;
  if (!errors.length && !(ligne.minutes > 0)) fail(t("modeles.dureeSport"), "parties.0");
  if (ligne.minutes > 1440) fail(t("session.error.maxDuration"), "parties.0");
  details.val1 = ligne.val;
  details.val2 = details.duration = ligne.minutes;
  if (exercises.length) details.exercises = exercises;
  const elev = num(d.elevation);
  if (elev !== null) details.elevation = Math.min(12000, Math.max(0, elev));
  // Tout ce que l'écran montre est gardé : les mesures du sport, à côté de celles que les parties disent.
  const extras: Record<string, unknown> = { ...ligne.extras };
  for (const f of entryMetricFields(sport, true, d.extras ?? {})) {
    const v = d.extras?.[f.id];
    if (v !== undefined && v !== null && v !== "" && metricVisible(f, d.extras || {})) extras[f.id] = v;
  }
  if (ligne.unit === "min") {
    if (Sports.unitOf(sport) !== "min") details.unitOverride = "min";
    if (Sports.formOf(sport) === "distance") extras.distance_unknown = true;
  }
  details.extras = extras;
  const structure = Structure.deSaisie({ sport, exercices: faits.map(saisi), parties: lues, origine: d.structure?.origine });
  if (structure) details.structure = structure;
  if (d.distinctFrom?.length) details.match = distincte(d.distinctFrom, now);
  if (d.ensemble) details.together = d.ensemble;
  return { ...base, details, errors, unit: ligne.unit, val: ligne.val, form: Sports.formOf(sport), sport };
}

/** Same validation and same payload as the website form. */
export function buildSession(d: SessionDraft, now = new Date()): BuildResult {
  const sport = d.sport;
  const form = Sports.formOf(sport);
  const errors: BuildResult["errors"] = [];
  const fail = (message: string, field: string | null = null) => errors.push({ message, field });
  const dur = draftDuration(d);
  const at = performedAt(d, now);
  const data: SessionDetails = { note: d.note.trim(), tags: [], extras: {}, bio: d.rpe ? { rpe: d.rpe } : {} };
  const exerciseError = exerciseDraftError(d.exercises);
  if (exerciseError) fail(exerciseError, "exercises");
  for (const field of metricFields(sportEcrit(d), true)) {
    const value = d.extras?.[field.id];
    if (value !== undefined && value !== null && value !== "" && metricVisible(field, d.extras || {}) && metricValue(field, value) === undefined) fail(metricCheck(field), `extras.${field.id}`);
  }
  if (!at) fail(t("session.error.date"), "date");
  else if (at.getTime() > now.getTime() + 60000) fail(t("session.error.future"), d.when === "other" ? "date" : "time");
  else {
    data.performedAt = at.toISOString();
    const zone = zoneOf(d);
    if (zone) Object.assign(data, { timezone: zone.name, zoneSource: zone.source }, awayZone(d) ? { deviceZone: Fuseau.appareil() } : {});
  }
  const parties = d.structure?.parties;
  if (parties) return buildCombined(d, parties, { details: data, errors, unit: "min", val: 0, at, form }, now);
  if (dur !== null) {
    if (dur > 1440) fail(t("session.error.maxDuration"), "duration");
    data.val2 = Math.round(dur * 100) / 100;
    data.duration = data.val2;
  }
  let unit = Sports.unitOf(sport);
  if (form === "distance") {
    const km = num(d.distance);
    if (km === null && dur !== null) {
      // Same contract as the website (V11-11): an unknown distance is not 0 km; the session is recorded by its duration alone.
      data.unitOverride = "min";
      data.val1 = dur;
      (data.extras as Record<string, unknown>).distance_unknown = true;
    } else {
      if (!(km !== null && km > 0)) fail(t("session.error.distance"), "distance");
      // Shared bounds (js/training-store.js), aligned on the server trigger: 1000 km, duration beyond 300 km, plausible speed.
      else for (const issue of Training.measureIssues({ sport, km, minutes: dur })) fail(issue.message, issue.field);
      data.val1 = km ?? undefined;
    }
    const elev = num(d.elevation);
    if (elev !== null) data.elevation = Math.min(12000, Math.max(0, elev));
    if (d.gpx) {
      const { movingMinutes, elapsedMinutes, ascent, descent, points } = d.gpx;
      // Same rule as the website: a file without any time is a route, not a session; a timed file that cannot tell the moving time
      // leaves the duration to be typed, and a typed duration is kept as declared.
      const measured = movingMinutes !== null && movingMinutes > 0;
      if (!measured && (d.gpx.kind === "route" || (!d.gpx.kind && d.gpx.timing === "missing"))) fail(t("session.error.gpxDuration"), "duration");
      else if (!measured && dur === null) fail(t("session.error.gpxDurationNeeded"), "duration");
      data.hasGpx = true;
      data.gpxStats = { movingMinutes, elapsedMinutes, ascent, descent, points };
      if (dur !== null && (!measured || Math.abs(dur - movingMinutes) >= 1 / 60)) data.gpxStats.durationSource = "declared";
      // V1.6.2: the same file imported again is recognised as such (shared with the website, src/core/web/session-match.js).
      const analysed = d.gpx as DraftGpx & { distanceKm?: number | null };
      const fingerprint = SessionMatch.gpxFingerprint({ start: analysed.start ?? null, distanceKm: analysed.fileKm ?? analysed.distanceKm ?? num(d.distance), points, format: d.gpx.format });
      if (fingerprint) data.gpxFingerprint = fingerprint;
      const gps = gpsDetails(d.gps);
      if (gps) data.gps = gps;
    }
  } else if (form === "swim") {
    const m = num(d.meters);
    if (!(m !== null && m > 0)) fail(t("session.error.meters"), "meters");
    else for (const issue of Training.measureIssues({ meters: m })) fail(issue.message, issue.field);
    data.val1 = m ?? undefined;
    (data.extras as Record<string, unknown>).pool = d.pool;
  } else if (form === "strength") {
    data.exercises = exerciseDraftPayload(d.exercises);
    for (const issue of Training.measureIssues({ exercises: data.exercises })) fail(issue.message, "exercises");
    if (!data.exercises.length && dur === null) fail(t("session.error.strength"), "exercises");
    if (!data.exercises.length && dur !== null) {
      data.unitOverride = "min";
      data.val1 = dur;
    }
    if (data.exercises.length && data.exercises.every((e) => e.kind === "hold") && d.structure) {
      // N2, la même règle que le site : ni kilos ni répétitions à compter, la durée dit la séance.
      if (dur === null) fail(t("session.error.duration"), "duration");
      data.val1 = dur ?? undefined;
      data.unitOverride = "min";
    } else if (data.exercises.length && data.exercises.every((e) => e.kind === "hold")) {
      data.val1 = Math.round(data.exercises.reduce((sum, e) => sum + e.setRows.reduce((n, s) => n + (s.seconds || 0), 0), 0) / 60 * 100) / 100;
      data.unitOverride = "min";
    }
  } else if (form === "bodyweight") {
    data.exercises = exerciseDraftPayload(d.exercises);
    const reps = data.exercises.filter((e) => e.kind !== "hold").reduce((n, e) => n + e.setRows.reduce((a, r) => a + (r.reps || 0), 0), 0);
    if (reps > 0) {
      data.val1 = reps;
      data.unitOverride = "reps";
    } else if (dur !== null) {
      data.val1 = dur;
      data.unitOverride = "min";
    } else {
      const seconds = data.exercises.reduce((n, e) => n + e.setRows.reduce((sum, s) => sum + (s.seconds || 0), 0), 0);
      if (seconds > 0) { data.val1 = Math.round(seconds / 60 * 100) / 100; data.unitOverride = "min"; }
      else fail(t("session.error.bodyweight"), "exercises");
    }
  } else if (form === "climbing") {
    const c = d.climbing;
    if (dur === null) fail(t("session.error.duration"), "duration");
    data.unitOverride = "min";
    data.val1 = dur ?? undefined;
    const extras: Record<string, unknown> = { climbing_discipline: c.discipline, location: c.location, grade_system: c.system };
    if (c.discipline === "Voie" && c.belay) extras.belay = c.belay;
    const attempts = num(c.attempts);
    const successes = num(c.successes);
    if (attempts !== null) extras.attempts = Math.round(attempts);
    if (successes !== null) extras.successful_routes = Math.round(successes);
    if (successes !== null && attempts !== null && successes > attempts) fail(t("session.error.successes"), "climbing.successes");
    if (c.best.trim()) {
      // The same grade reader as records and the website: a « V5 » typed under Fontainebleau would never count as a record.
      if (!Insights.grade(c.best.trim(), c.system)) fail(t("session.error.grade", { grade: c.best.trim(), system: climbLabel(c.system) }), "climbing.best");
      else extras.max_done = c.best.trim();
    }
    data.extras = extras;
  } else {
    if (!["min", "h"].includes(unit)) {
      const v = num(d.value);
      if (!(v !== null && v > 0) && dur === null) fail(t("session.error.value"), "value");
      if (v !== null && v > 0) data.val1 = v;
      else {
        data.unitOverride = "min";
        data.val1 = dur ?? undefined;
      }
    } else {
      if (dur === null) fail(t("session.error.duration"), "duration");
      data.val1 = dur ?? undefined;
      if (unit === "h" && dur) data.unitOverride = "min";
    }
  }
  const extras: Record<string, unknown> = { ...(d.extras || {}), ...data.extras };
  // Only this build says the distance is unknown: a session redone from one recorded without distance may have one now.
  if ((data.extras as Record<string, unknown>).distance_unknown !== true) delete extras.distance_unknown;
  data.extras = extras;
  if (d.gpx?.start && form !== "distance") {
    // A pool or a strength session read in a file: the time is the watch's, and the same file is recognised the next time.
    data.hasGpx = true;
    const fingerprint = SessionMatch.gpxFingerprint({ start: d.gpx.start, distanceKm: d.gpx.fileKm, points: d.gpx.points, format: d.gpx.format });
    if (fingerprint) data.gpxFingerprint = fingerprint;
  }
  const live = sanitizeLiveJournal(d.live);
  if (live) data.live = live;
  // N2 : ce qui était prévu, à côté de ce qui est fait. Rien quand la séance n'a pas de cible : elle se lit déjà toute seule.
  const structure = Structure.deSaisie({ sport, exercices: d.exercises.map(saisi), plan: d.structure?.plan, efforts: d.structure?.efforts, origine: d.structure?.origine });
  if (structure) data.structure = structure;
  if (d.distinctFrom?.length) data.match = distincte(d.distinctFrom, now);
  if (d.ensemble) data.together = d.ensemble;
  unit = data.unitOverride || unit;
  let val = Number(data.val1) || 0;
  if (!val && data.exercises?.length) {
    const vol = data.exercises.reduce((n, e) => n + e.setRows.reduce((a, r) => a + (r.weight || 0) * (r.reps || 0), 0), 0);
    val = vol > 0 ? vol : data.exercises.reduce((n, e) => n + e.setRows.length, 0);
    if (!(vol > 0)) unit = "reps";
  }
  return { details: data, errors, unit, val, at, form };
}

/* ---------- Port of titanSanitizeSessionDetails (js/titan_features.js) ---------- */
// Website limits: 180 characters, 600 with TITAN+ (titan_features.js NOTE_LIMIT_STD / NOTE_LIMIT_ELITE).
export const noteLimit = (plus = false) => (plus ? 600 : 180);
const toNumber = (value: unknown, fallback = 0) => {
  const n = parseFloat(String(value ?? "").replace(",", "."));
  return Number.isFinite(n) ? n : fallback;
};
const optionalInt = (value: unknown, max: number) => {
  if (value === null || value === undefined || value === "" || !Number.isFinite(parseInt(String(value), 10))) return null;
  return Math.max(0, Math.min(parseInt(String(value), 10), max));
};

export function sanitizeExercises(exercises: unknown): Exercise[] {
  if (!Array.isArray(exercises)) return [];
  return exercises
    .slice(0, 80)
    .map((ex: Exercise) => {
      const kind = ["weighted", "bodyweight", "hold"].includes(String(ex?.kind)) ? (ex.kind as Exercise["kind"]) : "weighted";
      const setRows = Array.isArray(ex?.setRows)
        ? ex.setRows.slice(0, 30).map((set) => {
            const seconds = optionalInt(set?.seconds, 3600);
            const row: { weight: number; reps?: number; rir: number | null; seconds?: number } = {
              weight: Math.max(0, Math.min(toNumber(set?.weight, 0), 1000)),
              reps: seconds ? 1 : Math.max(1, Math.min(parseInt(String(set?.reps || 0), 10) || 1, 500)),
              rir: optionalInt(set?.rir, 10),
            };
            if (seconds) row.seconds = seconds;
            if (kind === "hold") { delete row.reps; row.rir = null; }
            return row;
          })
        : [];
      const sets = setRows.length || Math.max(0, Math.min(parseInt(String(ex?.sets || 0), 10) || 0, 100));
      const totalReps = kind === "hold" ? 0 : setRows.length ? setRows.reduce((sum, s) => sum + (s.reps || 0), 0) : Math.max(0, Math.min(parseInt(String(ex?.totalReps || 0), 10) || 0, 50000));
      const volume = kind === "hold" ? 0 : setRows.length ? setRows.reduce((sum, s) => sum + s.weight * (s.reps || 0), 0) : Math.max(0, Math.min(toNumber(ex?.volume, 0), 10000000));
      const clean: Exercise = {
        name: String(ex?.name || "").replace(/\s+/g, " ").trim().slice(0, 80),
        variant: String(ex?.variant || "").replace(/\s+/g, " ").trim().slice(0, 60),
        kind,
        weight: setRows.length ? Math.max(...setRows.map((s) => s.weight)) : Math.max(0, Math.min(toNumber(ex?.weight, 0), 1000)),
        sets,
        reps: setRows.length ? setRows[0].reps : Math.max(0, Math.min(parseInt(String(ex?.reps || 0), 10) || 0, 500)),
        rir: optionalInt((ex as { rir?: unknown })?.rir, 10),
        totalReps,
        volume,
        setRows,
        notes: String(ex?.notes || "").replace(/\s+/g, " ").trim().slice(0, 180),
      } as Exercise;
      if (kind === "hold") clean.holdSeconds = setRows.reduce((sum, s) => sum + (s.seconds || 0), 0);
      return clean;
    })
    .filter((ex) => ex.name && (ex.sets || 0) > 0 && (ex.kind === "hold" ? (ex.holdSeconds || 0) > 0 : (ex.reps || 0) > 0));
}

const GRADES_TEXT = 160;
function sanitizeExtras(extras: unknown, sport: string, plus = false): Record<string, unknown> {
  const raw = (extras && typeof extras === "object" ? extras : {}) as Record<string, unknown>;
  const clean: Record<string, unknown> = sanitizeMetrics(sport, raw, plus);
  if (Sports.formOf(sport) === "climbing") {
    const selections: Record<string, string[]> = { climbing_discipline: ["Bloc", "Voie"], belay: [...BELAYS], location: ["Salle", "Extérieur"], grade_system: ["Français voie", "Fontainebleau bloc", "V-scale bloc"] };
    for (const [key, options] of Object.entries(selections)) if (options.includes(String(raw[key]))) clean[key] = raw[key];
    for (const key of ["attempts", "successful_routes"]) {
      const n = parseInt(String(raw[key]), 10);
      if (Number.isFinite(n)) clean[key] = Math.max(0, Math.min(n, 500));
    }
    for (const key of ["max_done", "max_tried"]) {
      const grade = String(raw[key] || "").trim().slice(0, 6);
      if (/^(V(B|\d{1,2})|[1-9][abc]?\+?)$/i.test(grade)) clean[key] = grade;
    }
    // L2: how many of each grade, in words (« 6A ×4, 6B ×3 »), as the website writes it. The total and the best keep their own fields.
    const grades = String(raw.grades || "").replace(/\s+/g, " ").trim().slice(0, GRADES_TEXT);
    if (grades) clean.grades = grades;
  }
  if (Sports.formOf(sport) === "swim" && ["25", "50", "open"].includes(String(raw.pool))) clean.pool = String(raw.pool);
  // A session recorded by its duration alone says so (same as the website's sanitizer, js/titan_features.js): its distance is unknown, not 0 km.
  if (raw.distance_unknown === true) clean.distance_unknown = true;
  return clean;
}

const GPS_STEP_KINDS = ["warmup", "work", "recover", "cooldown", "free"];
/** `details.gps` (V1.7.7), bounded: the engine's digest of a recording made by TITAN, plus the laps of a structured session and the
    goal when there were any. Whole numbers inside known limits, at most 60 laps, no free text and no position: under 3 kB at the very
    most, 400 bytes for an ordinary outing. Null when the value is not a digest. */
export function gpsDetails(raw: unknown): Record<string, unknown> | null {
  if (!raw || typeof raw !== "object") return null;
  const g = raw as Record<string, unknown>;
  if (g.v !== 1 || typeof g.rules !== "string" || typeof g.family !== "string") return null;
  const int = (v: unknown, max: number) => Math.max(0, Math.min(max, Math.round(Number(v) || 0)));
  const climb = (v: unknown) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : int(v, 30000));
  const out: Record<string, unknown> = {
    v: 1, rules: g.rules.slice(0, 24), family: g.family.slice(0, 8), autoPause: g.autoPause !== false,
    elapsedS: int(g.elapsedS, 172800), movingS: int(g.movingS, 172800), stoppedS: int(g.stoppedS, 172800), pausedS: int(g.pausedS, 172800), missingS: int(g.missingS, 172800),
    distanceM: int(g.distanceM, 1000000), gapDistanceM: int(g.gapDistanceM, 1000000), ascentM: climb(g.ascentM), descentM: climb(g.descentM),
    altitude: g.altitude === "gnss" ? "gnss" : "unreliable", points: int(g.points, 20000), rejected: int(g.rejected, 1000000),
  };
  const plan = g.plan as { total?: unknown; done?: unknown; laps?: unknown } | null | undefined;
  if (plan && typeof plan === "object" && Array.isArray(plan.laps)) {
    const laps = plan.laps.slice(0, 60).flatMap((l) => {
      const lap = l as { k?: unknown; s?: unknown; m?: unknown; x?: unknown };
      return lap && GPS_STEP_KINDS.includes(String(lap.k)) ? [{ k: String(lap.k), s: int(lap.s, 86400), m: int(lap.m, 1000000), ...(lap.x ? { x: 1 } : {}) }] : [];
    });
    const total = int(plan.total, 60);
    if (total > 0) out.plan = { total, done: Math.min(total, laps.length), laps };
  }
  const goal = g.goal as { kind?: unknown; km?: unknown; minutes?: unknown; at?: unknown; reached?: unknown } | null | undefined;
  if (goal && typeof goal === "object") {
    if (goal.kind === "distance" && Number(goal.km) > 0) out.goal = { kind: "distance", km: Math.min(1000, Math.round(Number(goal.km) * 10) / 10), reached: goal.reached === true };
    else if (goal.kind === "time" && Number(goal.minutes) > 0) out.goal = { kind: "time", minutes: int(goal.minutes, 1440), reached: goal.reached === true };
    else if (goal.kind === "return" && Number.isFinite(Number(goal.at))) out.goal = { kind: "return", at: Math.round(Number(goal.at)), reached: goal.reached === true };
  }
  return out;
}

export function sanitizeDetails(details: SessionDetails, sport: string, now = Date.now(), plus = false): SessionDetails {
  const out: SessionDetails = { ...details };
  out.val1 = Math.max(0, Math.min(toNumber(details.val1, 0), 1000000));
  out.val2 = Math.max(0, Math.min(toNumber(details.val2, 0), 2880));
  out.elevation = Math.max(0, Math.min(toNumber(details.elevation, 0), 12000));
  out.exercises = sanitizeExercises(details.exercises);
  const at = new Date(details.performedAt || "");
  out.performedAt = Number.isFinite(at.getTime()) && at.getTime() <= now + 60000 ? at.toISOString() : "";
  out.note = String(details.note || "").replace(/\s+/g, " ").trim().slice(0, noteLimit(plus));
  out.tags = [];
  out.extras = sanitizeExtras(details.extras, sport, plus);
  if ("live" in details) {
    const live = sanitizeLiveJournal(details.live);
    if (live && live.sport === sport) out.live = live;
    else delete out.live;
  }
  if (details.gpxStats) {
    const clamp = (v: unknown, max: number) => {
      const value = num(v);
      return value === null ? null : Math.max(0, Math.min(value, max));
    };
    out.gpxStats = {
      movingMinutes: clamp(details.gpxStats.movingMinutes, 1440),
      elapsedMinutes: clamp(details.gpxStats.elapsedMinutes, 1440),
      ascent: clamp(details.gpxStats.ascent, 12000),
      descent: clamp(details.gpxStats.descent, 12000),
      points: Math.min(parseInt(String(details.gpxStats.points || 0), 10) || 0, plus ? 900 : 320),
      ...(details.gpxStats.durationSource === "declared" ? { durationSource: "declared" as const } : {}),
    };
  }
  if ("structure" in details) {
    const structure = Structure.nettoyer(details.structure);
    if (structure) out.structure = structure;
    else delete out.structure;
  }
  if ("gps" in details) {
    const gps = gpsDetails(details.gps);
    if (gps) out.gps = gps;
    else delete out.gps;
  }
  return out;
}

/** Final payload, identical to window.logActivity on the website. */
export function toPayload(build: BuildResult, chosen: string, clientEventId: string, timezone: string, plus = false, now = Date.now()): TrainingPayload {
  const sport = build.sport ?? chosen;
  const details = sanitizeDetails(build.details, sport, now, plus);
  const weighted = (details.exercises || []).reduce((n, e) => n + (Number(e.volume) || 0), 0);
  const reps = (details.exercises || []).reduce((n, e) => n + (Number(e.totalReps) || 0), 0);
  const value = Number(details.val1) || (weighted > 0 ? weighted : reps);
  if (!Number.isFinite(value) || value <= 0) throw new Error(t("session.error.positive"));
  details.client_event_id = clientEventId;
  details.schemaVersion = 2;
  // F27: a session read in a file comes with the zone of its place. Any other one is written here, now, in this device's.
  if (!details.zoneSource || !details.timezone) details.timezone = timezone;
  if (build.details.unitOverride) details.unitOverride = build.details.unitOverride;
  if (!details.unitOverride && details.exercises?.length && !details.exercises.some((e) => Number(e.volume) > 0)) details.unitOverride = "reps";
  const conf = Sports.conf(sport);
  const date = details.performedAt || new Date(now).toISOString();
  return { sport, category: conf?.cat || "training", val: value, unit: details.unitOverride || conf?.unit || "", date, details };
}
