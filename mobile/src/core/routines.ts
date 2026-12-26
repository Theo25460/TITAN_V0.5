/* The strength routines of the account, shared with the website (js/app/seance.js): read, kept, renamed, removed. */
import { exerciseDraftPayload, type ExerciseDraft } from "./session";

/** 5 named routines, 20 with TITAN+: the numbers of the published offer. The server enforces them (titan_save_profile_state). */
export const ROUTINES_MAX = { free: 5, plus: 20 } as const;
export const ROUTINE_NAME_MAX = 60;

/** A strength routine kept in the profile (game_state.user.gymRoutines). */
export type Routine = { id: string; label: string; exercises: ExerciseDraft[] };
const text = (v: unknown) => (v === null || v === undefined || v === "" ? "" : String(v));
const KINDS: readonly string[] = ["weighted", "bodyweight", "hold"];

/** What the profile holds is data from the network: an entry without a name or an exercise is left out, never repaired. */
export function routinesOf(value: unknown): Routine[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((r: Record<string, unknown> | null) => {
    if (!r || typeof r.id !== "string" || typeof r.label !== "string" || !r.label.trim() || !Array.isArray(r.exercises)) return [];
    const exercises = (r.exercises as Record<string, unknown>[]).flatMap((e): ExerciseDraft[] => {
      if (!e || typeof e.name !== "string" || !e.name.trim()) return [];
      const rows = (Array.isArray(e.setRows) && e.setRows.length ? e.setRows : Array.from({ length: Math.min(12, Math.max(1, Number(e.sets) || 3)) }, () => ({ weight: e.weight, reps: e.reps }))) as Record<string, unknown>[];
      return [{ name: e.name, variant: text(e.variant), kind: (KINDS.includes(String(e.kind)) ? e.kind : "weighted") as ExerciseDraft["kind"], sets: rows.map((s) => ({ weight: text(s?.weight), reps: text(s?.reps), rir: "", seconds: text(s?.seconds) })) }];
    });
    return exercises.length ? [{ id: r.id, label: r.label.trim(), exercises }] : [];
  });
}

/** One change of the library. It is applied to the library the server holds, never to an older copy: another device may have written since. */
export type RoutineChange = { do: "keep"; id: string; label: string; exercises: ExerciseDraft[] } | { do: "rename"; id: string; label: string } | { do: "remove"; id: string };
type Row = { id?: unknown; label?: unknown } & Record<string, unknown>;
const nameOf = (v: unknown) => (typeof v === "string" ? v.trim().toLocaleLowerCase("fr") : "");
/** The stored list as it is, entries this version cannot read included: a change to one routine never rewrites the others. */
export const storedRoutines = (value: unknown): Row[] => (Array.isArray(value) ? (value as Row[]) : []);
export const sameName = (value: unknown, label: string, except?: string): Row | undefined => storedRoutines(value).find((r) => r && r.id !== except && nameOf(r.label) !== "" && nameOf(r.label) === nameOf(label));

/** What a filled form keeps: the exercises that have a set, exactly the shape the website writes. */
export const routineExercises = (exercises: ExerciseDraft[]) => exerciseDraftPayload(exercises).map(({ name, variant, kind, setRows }) => ({ name, variant, kind, setRows }));

/** The list after the change. The same name (whatever its capitals) is replaced, as on the website; a routine just kept comes first. */
export function changeRoutines(value: unknown, change: RoutineChange): Row[] {
  const rows = storedRoutines(value);
  if (change.do === "remove") return rows.filter((r) => r?.id !== change.id);
  const label = change.label.trim().slice(0, ROUTINE_NAME_MAX);
  if (change.do === "rename") return rows.map((r) => (r?.id === change.id ? { ...r, label } : r));
  // The same change sent twice (its first answer was lost) finds its own id: never two copies.
  const known = rows.find((r) => r?.id === change.id) ?? sameName(rows, label);
  return [{ id: known && typeof known.id === "string" ? known.id : change.id, label, exercises: routineExercises(change.exercises) }, ...rows.filter((r) => r !== known)];
}
