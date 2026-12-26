/* The badges of the notebook: what the journal of the person already proves (the same steps as the website, js/app/aventure-carnet.js).
   Nothing is granted here; the badges of the beacons, of the quests and of the expeditions come from the server. */
import { Insights, Progress } from "../core";
import type { TrainingLog } from "../core/types";

export const SESSION_STEPS = [1, 10, 25, 50, 100, 200, 365, 500, 1000];
export const HOUR_STEPS = [10, 25, 50, 100, 250, 500, 1000];

export function journalSteps(logs: TrainingLog[], { target, pauses }: { target: number | null; pauses: string[] }) {
  const hours = logs.reduce((n, l) => n + (Progress.minutesOf(l).minutes || 0), 0) / 60;
  return {
    sessions: SESSION_STEPS.filter((n) => logs.length >= n),
    hours: HOUR_STEPS.filter((n) => hours >= n),
    held: target ? Progress.cadence(logs, { target, pauses }).lifetimeHeld : 0,
    records: Insights.records(logs, "all", Date.now()).filter((r) => r.kind !== "duration").length,
    next: SESSION_STEPS.find((n) => logs.length < n) ?? null,
  };
}
