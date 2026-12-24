/* Climbing, one counter per grade (L2). The counts are kept as the words the session stores (extras.grades, « 6A ×4, 6B ×3 »): the
   draft, the form and the journal read the same thing. The total and the best grade keep their own fields, with their old meaning. */
import { GRADE_LADDER, type ClimbingDraft, type SessionDraft } from "../core/session";
import type { TrainingLog } from "../core/types";

export type Counts = Record<string, number>;

export function countsOf(text: unknown): Counts {
  const counts: Counts = {};
  for (const [, grade, n] of String(text ?? "").matchAll(/([^\s,×]+) ×(\d{1,3})/g)) counts[grade!] = Number(n);
  return counts;
}

const ladderOf = (system: string) => GRADE_LADDER[system] ?? [];
const place = (system: string, grade: string) => ladderOf(system).findIndex((g) => g.toLowerCase() === grade.trim().toLowerCase());

/** From the easiest to the hardest; a grade counted down to zero is no longer said. */
export function gradesText(counts: Counts, system: string): string {
  return ladderOf(system).filter((g) => counts[g]! > 0).map((g) => `${g} ×${counts[g]}`).join(", ");
}

const keptOf = (counts: Counts, system: string) => ladderOf(system).filter((g) => counts[g]! > 0);
const sumOf = (counts: Counts, system: string) => keptOf(counts, system).reduce((sum, g) => sum + counts[g]!, 0);

/** Successes noted without their grade (a live session, an older form): in the total, never thrown away in silence. */
export const ungraded = (draft: SessionDraft): number =>
  Math.max(0, (Number(draft.climbing.successes) || 0) - sumOf(countsOf(draft.extras?.grades), draft.climbing.system));

/** The total follows; a success added by hand is also an attempt. */
function totalled(draft: SessionDraft, total: number, best: string): SessionDraft {
  const { attempts } = draft.climbing;
  return { ...draft, climbing: { ...draft.climbing, successes: total ? String(total) : "", best, attempts: attempts && Number(attempts) < total ? String(total) : attempts } };
}
export const countUngraded = (draft: SessionDraft, n: number): SessionDraft =>
  totalled(draft, sumOf(countsOf(draft.extras?.grades), draft.climbing.system) + Math.max(0, n), draft.climbing.best);

/** One grade counted: the total, the best grade and the words follow. */
export function countGrade(draft: SessionDraft, grade: string, n: number): SessionDraft {
  const { system, best } = draft.climbing;
  const before = countsOf(draft.extras?.grades), counts = { ...before, [grade]: n };
  // A best grade written without a counter stays, until a harder one is counted.
  const written = best && best !== keptOf(before, system).at(-1) ? best : "";
  const counted = keptOf(counts, system).at(-1) ?? "";
  return { ...totalled(draft, sumOf(counts, system) + ungraded(draft), written && place(system, written) >= place(system, counted || written) ? written : counted || written), extras: { ...draft.extras, grades: gradesText(counts, system) } };
}

/** Another discipline or grade system: what was counted in the first one means nothing in the second. */
export function changeWall(draft: SessionDraft, patch: Partial<ClimbingDraft>): SessionDraft {
  const climbing = { ...draft.climbing, ...patch };
  if (climbing.system === draft.climbing.system) return { ...draft, climbing };
  return { ...draft, climbing: { ...climbing, successes: ungraded(draft) ? String(ungraded(draft)) : "", best: "" }, extras: { ...draft.extras, grades: "" } };
}

const START: Record<string, string[]> = { "Fontainebleau bloc": ["5", "6A", "6B"], "Français voie": ["5c", "6a", "6b"], "V-scale bloc": ["V1", "V2", "V3"] };
/** The grades offered: those of the last session in this system, otherwise three around its best, otherwise a common start. */
export function gradesOffered(logs: TrainingLog[], system: string): string[] {
  const last = logs.find((l) => l.details?.extras?.grade_system === system);
  const done = Object.keys(countsOf(last?.details?.extras?.grades)).filter((g) => place(system, g) >= 0);
  if (done.length) return done;
  const best = place(system, String(last?.details?.extras?.max_done ?? ""));
  if (best < 0) return START[system] ?? [];
  const from = Math.max(0, Math.min(best - 1, ladderOf(system).length - 3));
  return ladderOf(system).slice(from, from + 3);
}
