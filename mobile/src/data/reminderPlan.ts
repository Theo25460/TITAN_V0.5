/* What the reminders of habit need to know (AUD-18, AUD-32, AUD-47): the active days, the goal, the week, the planning. One reading for the
   two who plan them: ReminderSync, each time one of these changes, and the settings, at the touch that turns them on. */
import { useMemo } from "react";
import { Progress, Questions, Sports } from "../core";
import { comebackDates, plannedFor } from "../lib/habits";
import { readIntention } from "../lib/intention";
import { applyReminders, localDayOf, type ReminderSettings, type WeekStats } from "../lib/reminders";
import { useRappel } from "../lib/rappelSeance";
import { useOwner } from "./auth";
import { useConvalescence } from "./convalescence";
import { useLogs, usePrefs } from "./hooks";

const DAYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];

export function useReminderPlan(today = localDayOf(new Date())) {
  const owner = useOwner(), { active } = useLogs(), prefs = usePrefs(), target = prefs.weeklyGoalSessions, rappel = useRappel(owner);
  // The seven days only: a decision of the week (V1.7.2, schedule.weeks) does not re-plan the reminders.
  const scheduleKey = JSON.stringify(DAYS.map((k) => prefs.schedule?.[k] ?? null));
  const lastSession = useMemo(() => active.reduce((m, l) => Math.max(m, new Date(l.date).getTime() || 0), 0), [active]);
  // AUD-47: this week's figures for the recap of next Monday, last week's for the one of this very morning.
  const [week, lastWeek] = useMemo(() => {
    const all = Questions.weeklySeries(Progress.activeLogs(active), { weeks: 2 }), said = (w: (typeof all)[number] | undefined): WeekStats | null => (w ? { sessions: w.sessions, minutes: Math.round(w.minutes), activeDays: w.activeDays } : null);
    return [said(all.find((w) => w.current)), said(all.filter((w) => !w.current).pop())];
  }, [active]);
  // Only the days from the Monday of this week on: earlier days of the week shape what the reminder says (AUD-32), later ones skip a reminder.
  const monday = useMemo(() => { const t = new Date(`${today}T12:00:00`); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return localDayOf(t); }, [today]);
  const days = useMemo(() => [...Progress.activeDays(active)].filter((d) => d >= monday).sort().join(","), [active, monday]);
  const except = rappel?.jour ?? "";
  // Convalescence (lot K): nothing on this phone calls to sport, whatever the settings say. They ring again once the person is back.
  const calme = Boolean(useConvalescence().depuis);
  return {
    /** Changes when a reminder would say or do something else. */
    key: JSON.stringify([owner, today, target, days, scheduleKey, lastSession, week, lastWeek, except, calme]),
    apply: async (s: ReminderSettings) => {
      const intention = await readIntention(owner);
      return applyReminders(calme ? { ...s, training: false, weeklyRecap: false } : s, {
        activeDays: new Set(days ? days.split(",") : []), weekTarget: target, week, lastWeek, except,
        habits: { planned: (day) => plannedFor(prefs.schedule ?? {}, day, Sports.label), intention, comeback: comebackDates(active) },
      });
    },
  };
}
