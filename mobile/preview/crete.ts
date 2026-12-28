/* Preview only: « La crête du plan » (F20). #Goals?objectif=crete&semaines=3.4.4.2&faites=3.2 : a preparation with one coach, the planned
   sessions of each week, then the ones linked to the journal; the last number of `faites` is the week of today. `parti=1`: the coach stopped
   the follow, its follow-up stays readable. Everyone here is invented. */
import { Format, WeekPlan } from "../src/core";
import type { Goal, TrainingLog } from "../src/core/types";
import { previewState } from "./state";

const p = previewState.params, nombres = (v?: string) => String(v ?? "").split(".").filter(Boolean).map(Number);
export const CRETE = previewState.route === "Goals" && p.objectif === "crete";
const prevues = nombres(p.semaines || "3.4.4.2.4.5.5.2.5.5.3.2"), faites = nombres(p.faites || "3.4.3.2.4.5.2"), parti = p.parti === "1", ME = "owner-a";
const debut = () => WeekPlan.addDays(WeekPlan.weekOf(Format.dateKey(new Date())), -7 * (faites.length - 1));
const JOURS = [1, 3, 5, 6, 0, 2, 4], KM = [7, 9, 8, 12, 6, 5, 5], MINUTES = [42, 50, 46, 70, 35, 30, 30];

const seances = () => prevues.flatMap((n, s) => {
  const jours = (s === faites.length - 1 && (faites[s] ?? 0) < n ? [0, 1, 2, 3, 4, 5, 6] : JOURS).slice(0, n);
  return jours.map((j, i) => ({ id: `c${s}-${i}`, i, jour: WeekPlan.addDays(debut(), 7 * s + j), faite: i < (faites[s] ?? 0) }));
});
export const journalCrete = (): TrainingLog[] => seances().filter((x) => x.faite).map((x) => ({ id: `j${x.id}`, client_event_id: `j${x.id}`, user_id: ME, sport: "running", category: "cardio", val: KM[x.i]!, unit: "km", xp: 400, date: `${x.jour}T17:00:00.000Z`, details: { duration: MINUTES[x.i]! }, revision: 1, syncStatus: "confirmed", created_at: `${x.jour}T17:30:00.000Z` }) as TrainingLog).reverse();
export const objectifCrete = (): Goal => ({ id: "crete", user_id: ME, title: "Semi-marathon", metric: "distance", target: 380, sport: "running", start_date: debut(), end_date: WeekPlan.addDays(debut(), prevues.length * 7 - 1), archived_at: null, revision: 1 }) as Goal;
export const drapeauxCrete = CRETE ? { "screens.crete_plan": true, ...(parti ? { "screens.coach_followup": true } : {}) } : {};
export function reponseCrete(name: string, args: { p_action?: string }): unknown {
  if (name === "titan_feature_flags_v1") return { flags: { "screens.live": true, ...drapeauxCrete } };
  if (args.p_action === "snapshot" || args.p_action === "athlete") return { owner: ME, links: [{ id: "lea", athlete_id: ME, coach_id: "coach-lea", coach_name: "Léa", paused: false, state: parti ? "revoked" : "active" }] };
  if (args.p_action === "assignments" || args.p_action === "list") { const rows = seances().map((x) => ({ id: x.id, planned_date: x.jour, moved_date: null, status: x.faite ? "completed" : "accepted", session_id: x.faite ? `j${x.id}` : null })); return { total: rows.length, rows }; }
  return null;
}
