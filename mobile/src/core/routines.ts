/* The strength routines a person keeps on the website. */
import type { ExerciseDraft } from "./session";

/** A strength routine kept in the profile by the website (game_state.user.gymRoutines). The app reads it, it never writes it. */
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
