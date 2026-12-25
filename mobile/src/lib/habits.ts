/* Lot 8 « habitudes » — pure, local helpers behind the habit features (H1–H10). Nothing here is sent; nothing grants anything.
   They read the journal (and the player's own preferences) to make the habit visible, planned, easy to start and easy to resume. */
import { Progress, Training, WeekPlan, type Schedule } from "../core";
import { Prevision } from "../core/planning";
import type { TrainingLog } from "../core/types";

const DAY = 86_400_000;
const pad = (n: number) => String(n).padStart(2, "0");
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** H3: the hour at which the player usually trains (most frequent start hour over the last 60 sessions with a time), or null. */
export function usualHour(logs: TrainingLog[]): number | null {
  const hours = logs
    .filter((l) => l?.date && !/^\d{4}-\d{2}-\d{2}$/.test(l.date))
    .slice(0, 60)
    .map((l) => Training.shown(l).getHours())
    .filter((h) => h >= 5 && h <= 22);
  if (hours.length < 5) return null;
  const count = new Map<number, number>();
  for (const h of hours) count.set(h, (count.get(h) ?? 0) + 1);
  const [best, n] = [...count.entries()].sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  return n / hours.length >= 0.3 ? best : null;
}

/** H2: what the Planning says for a given day (« Course · 45 min »), or null: the usual week, what was planned once, moved or taken out. */
export function plannedFor(schedule: Schedule, day: Date, label: (sport: string) => string, now = new Date()): string | null {
  const jour = dayKey(day), today = dayKey(now), vue = WeekPlan.week(schedule, [], { week: jour, today, zone: null });
  const p = Prevision.semaine(vue, [], { today, zone: null }).jours[WeekPlan.dayIndex(jour)].prevues.find((x) => x.etat === "avenir" || x.etat === "aujourdhui");
  return p ? `${label(p.sport)}${p.minutes ? `, ${p.minutes} min` : ""}` : null;
}

/** H6: the gentle comeback dates — 5 and 10 days after the last session, at 18:00, only those still in the future. */
export function comebackDates(logs: TrainingLog[], now = new Date()): Date[] {
  const last = logs.reduce<number>((m, l) => Math.max(m, new Date(l.date).getTime() || 0), 0);
  if (!last) return [];
  const base = new Date(last);
  return [5, 10].map((n) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + n, 18, 0, 0)).filter((d) => d.getTime() > now.getTime());
}

/** H10: hours of effort this calendar year and the projection at the current pace to 31 December. */
export function yearProjection(logs: TrainingLog[], now = new Date()): { hours: number; projected: number; year: number } | null {
  const start = new Date(now.getFullYear(), 0, 1).getTime();
  const minutes = logs.filter((l) => Training.at(l).getTime() >= start && new Date(l.date).getTime() <= now.getTime()).reduce((n, l) => n + Progress.minutesOf(l).minutes, 0);
  if (minutes <= 0) return null;
  const elapsed = Math.max(14, (now.getTime() - start) / DAY);
  const total = (new Date(now.getFullYear() + 1, 0, 1).getTime() - start) / DAY;
  return { hours: Math.round(minutes / 60), projected: Math.round((minutes / elapsed) * total / 60), year: now.getFullYear() };
}
