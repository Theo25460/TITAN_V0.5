/* V1.7.2 — Planifié et réalisé on Android: the week of the shared module (src/core/web/week-plan.js) read from the profile's
   typical week and the journal of this phone (confirmed sessions and sessions waiting to be sent), in the phone's time zone. */
import { useMemo } from "react";
import { Format, WeekPlan, WeekReview, type Schedule, type WeekPlanView, type WeekReviewView } from "../core";
import { useLogs, usePrefs } from "../data/hooks";
import { formatDate, getLocale } from "../i18n";

export const deviceZone = (): string | null => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null;
  } catch {
    return null;
  }
};
export const todayKey = (now = new Date()) => Format.dateKey(now);

/* C2 — days of the plan in the app language. French keeps the shared module's words (WeekPlan.DAY_NAMES, « lundi »); English and
   German take the phone's calendar names (« Monday », « Montag »). Index 0 is Monday, as in the module. */
const MONDAY = new Date(2024, 0, 1, 12);
/** « lundi » / « Monday » / « Montag » (index 0 = Monday). */
export function dayName(i: number): string {
  if (getLocale() === "fr") return WeekPlan.DAY_NAMES[i] ?? "";
  return formatDate(new Date(MONDAY.getFullYear(), 0, 1 + i, 12), { weekday: "long" });
}
/** « Lundi » / « Monday » / « Montag »: the name that starts a line or a chip. */
export const dayTitle = (i: number) => {
  const n = dayName(i);
  return n.charAt(0).toUpperCase() + n.slice(1);
};
/** A YYYY-MM-DD day in full (« lundi 23 novembre »), in the app language. */
export const dayLongOf = (k: string) => (k ? formatDate(new Date(`${k}T12:00:00`), { weekday: "long", day: "numeric", month: "long" }) : "");
/** A YYYY-MM-DD day, short (« lun. 23 nov. »), in the app language. */
export const dayShortOf = (k: string) => (k ? formatDate(new Date(`${k}T12:00:00`), { weekday: "short", day: "numeric", month: "short" }) : "");

/** The week containing `day` (a YYYY-MM-DD key; this week by default). */
export function useWeekPlan(day?: string, now = new Date()): WeekPlanView {
  const prefs = usePrefs();
  const { logs } = useLogs();
  const today = todayKey(now);
  return useMemo(
    () => WeekPlan.week((prefs.schedule ?? {}) as Schedule, logs, { week: day, today, zone: deviceZone(), pauses: prefs.cadencePauses }),
    [prefs.schedule, prefs.cadencePauses, logs, day, today],
  );
}

/** The sport of each day of the week once moves and replacements are applied (skipped occurrences leave the day free). */
export function effectiveSports(view: WeekPlanView): (string | null)[] {
  const out: (string | null)[] = [null, null, null, null, null, null, null];
  for (const o of view.occurrences) {
    if (o.status === "skipped") continue;
    const i = WeekPlan.dayIndex(o.effective.day);
    if (!out[i]) out[i] = o.effective.sport;
  }
  return out;
}

/** V1.7.3 — the bilan of the week containing `day` (src/core/web/week-review.js): the observation, the actions on the week after, the
    choice already made and the follow-up of the previous bilan. */
export function useWeekReview(day?: string, now = new Date()): WeekReviewView {
  const prefs = usePrefs();
  const { logs } = useLogs();
  const today = todayKey(now);
  return useMemo(
    () => WeekReview.review((prefs.schedule ?? {}) as Schedule, logs, { week: day, today, zone: deviceZone(), pauses: prefs.cadencePauses }),
    [prefs.schedule, prefs.cadencePauses, logs, day, today],
  );
}
