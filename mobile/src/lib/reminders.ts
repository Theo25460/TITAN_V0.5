/* Optional local reminders (no push server, no tracking): the weekly recap on Monday morning and training
   reminders on the days the user chooses. Nothing is scheduled until the user turns it on. Training reminders are
   re-planned whenever the journal changes or the app returns to the foreground (ReminderSync), skipping active days. */
import * as Notifications from "expo-notifications";
import { Format } from "../core";
import { getLocale, t } from "../i18n";
import { ACCENT, CATEGORY_REMINDER, CHANNELS, ensureChannels } from "./notificationChannels";
import { ownerKey, readJSON } from "./storage";

export type ReminderSettings = { weeklyRecap: boolean; training: boolean; days: number[]; hour: number; minute: number };
export const DEFAULT_REMINDERS: ReminderSettings = { weeklyRecap: false, training: false, days: [1, 3, 5], hour: 18, minute: 0 };

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
});


export async function ensurePermission(explain?: () => Promise<boolean>): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  if (explain && !(await explain())) return false;
  const next = await Notifications.requestPermissionsAsync();
  return next.granted;
}


const pad = (n: number) => String(n).padStart(2, "0");
/** The local calendar day of a session date: a bare "YYYY-MM-DD" is already a local day, a full timestamp is read in local time. */
export function localDayOf(date: string | Date): string {
  if (typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date)) return date;
  const d = typeof date === "string" ? new Date(date) : date;
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const REMINDER_HORIZON_DAYS = 14;

/** AUD-18: training reminders are planned as dated occurrences over the next two weeks, on the chosen days, at the chosen time,
    never in the past and never on a day already active. A weekly repeating trigger could not skip the day you already trained. */
export function planTrainingReminders(s: ReminderSettings, now: Date, activeDays: ReadonlySet<string>, horizon = REMINDER_HORIZON_DAYS): Date[] {
  if (!s.training || !s.days.length) return [];
  const out: Date[] = [];
  for (let i = 0; i < horizon; i++) {
    const at = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i, s.hour, s.minute, 0, 0);
    const weekday = ((at.getDay() + 6) % 7) + 1; // Monday = 1 … Sunday = 7
    if (!s.days.includes(weekday) || at.getTime() <= now.getTime() || activeDays.has(localDayOf(at))) continue;
    out.push(at);
  }
  return out;
}

/** AUD-32: what a reminder says, from the week as it will stand on that day (days already active before it, the player's own goal). */
export function reminderText(at: Date, activeDays: ReadonlySet<string>, target: number | null = 0): { title: string; body: string } {
  if (!target || target < 1) return { title: t("settings.reminders.slotTitle"), body: t("settings.reminders.slotBody") };
  const monday = new Date(at.getFullYear(), at.getMonth(), at.getDate() - ((at.getDay() + 6) % 7));
  let done = 0;
  for (let d = new Date(monday); d < at; d.setDate(d.getDate() + 1)) if (activeDays.has(localDayOf(d))) done++;
  const left = Math.max(0, target - done);
  const daysLeftInWeek = 7 - ((at.getDay() + 6) % 7);
  if (left === 0) return { title: t("settings.reminders.heldTitle"), body: t("settings.reminders.heldBody") };
  if (left === 1) return { title: t("settings.reminders.oneLeftTitle"), body: t("settings.reminders.oneLeftBody") };
  if (left >= daysLeftInWeek) return { title: t("settings.reminders.slotTitle"), body: t("settings.reminders.possibleBody", { left }) };
  return { title: t("settings.reminders.slotTitle"), body: t("settings.reminders.leftBody", { left }) };
}

export type WeekStats = { sessions: number; minutes: number; activeDays: number };

/** AUD-47: the Monday recap says what this week really was (re-planned after every session), never a generic sentence. */
export function recapText(week: WeekStats | null, target: number | null = 0): { title: string; body: string } {
  if (!week || !week.sessions) return { title: t("settings.reminders.weekTitle"), body: t("settings.reminders.weekEmpty") };
  const h = getLocale() !== "fr" ? Format.duration(week.minutes) : week.minutes >= 60 ? `${Math.floor(week.minutes / 60)} h ${String(Math.round(week.minutes % 60)).padStart(2, "0")}` : `${Math.round(week.minutes)} min`;
  const held = target !== null && target > 0 && week.activeDays >= target;
  return {
    title: held ? t("settings.reminders.weekHeld") : t("settings.reminders.weekTitle"),
    body: t("settings.reminders.recapBody", {
      days: t("settings.reminders.activeDays", { count: week.activeDays, days: `${week.activeDays}${target ? `/${target}` : ""}` }),
      sessions: t("common.sessions", { count: week.sessions }),
      effort: h,
    }),
  };
}

/** The next Monday 9:00 after `now`: this very morning before nine (R8, point 6). */
export function nextMonday(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 9, 0, 0, 0);
  d.setDate(d.getDate() + ((8 - d.getDay()) % 7));
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7);
  return d;
}

/** H7: the next Sunday 18:00 after `now`, for « prépare ta semaine ». */
export function nextSundayEvening(now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 18, 0, 0, 0);
  const add = (7 - d.getDay()) % 7;
  d.setDate(d.getDate() + add);
  if (d.getTime() <= now.getTime()) d.setDate(d.getDate() + 7);
  return d;
}

export type HabitContext = {
  /** H2: what the weekly plan says for a day, e.g. « Course · 45 min ». */
  planned?: (day: Date) => string | null;
  /** H4: the player's own implementation intention, e.g. « Après le travail, je cours ». */
  intention?: string | null;
  /** H6: gentle comeback dates (5 and 10 days after the last session). */
  comeback?: Date[];
};

/* ---------- What TITAN has planned on this phone ----------
   Each notification carries its own name, so re-planning one kind never touches another: a letter to oneself used to disappear with the
   next session (R8, point 6). The same name replaces the same notification: two re-plannings at once never ring twice. */
export const HABIT = "titan.rappel.", LETTER = "titan.lettre.", SESSION = "titan.seance-prevue", NOUVELLES = "titan.nouvelles.";
/** What versions before R8 planned had no name of ours: they are known by the screen they open. */
const BEFORE: Record<string, string[]> = { [HABIT]: ["titan://plan", "titan://seance"], [LETTER]: ["titan://capsules"] };
const isOf = (family: string, n: Notifications.NotificationRequest) => n.identifier.startsWith(family) || (!n.identifier.startsWith("titan") && Boolean(BEFORE[family]?.includes(String(n.content?.data?.url ?? ""))));

type Planned = { identifier: string; at: Date; content: Notifications.NotificationContentInput; channelId: string };
/** One family of notifications becomes exactly this list; the others stay as they are. */
async function replan(family: string, list: Planned[]) {
  const kept = new Set(list.map((p) => p.identifier));
  for (const n of (await Notifications.getAllScheduledNotificationsAsync()) ?? []) if (isOf(family, n) && !kept.has(n.identifier)) await Notifications.cancelScheduledNotificationAsync(n.identifier);
  if (!list.length) return;
  await ensureChannels();
  for (const p of list) await Notifications.scheduleNotificationAsync({ identifier: p.identifier, content: { ...p.content, color: ACCENT }, trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: p.at, channelId: p.channelId } });
}

/** `lastWeek`: what the recap of this very morning speaks of, on a Monday before nine. `except`: the day of a session that already has its own reminder. */
export async function applyReminders(s: ReminderSettings, { activeDays = new Set<string>(), now = new Date(), weekTarget = 0, week = null, lastWeek = null, except = "", habits = {} }: { activeDays?: ReadonlySet<string>; now?: Date; weekTarget?: number | null; week?: WeekStats | null; lastWeek?: WeekStats | null; except?: string; habits?: HabitContext } = {}) {
  const list: Planned[] = [], recap = CHANNELS.recap.id, training = CHANNELS.reminders.id;
  const recapOn = (at: Date, week: WeekStats | null) => list.push({ identifier: `${HABIT}recap.${localDayOf(at)}`, at, channelId: recap, content: { ...recapText(week, weekTarget), data: { url: "titan://plan" } } });
  if (s.weeklyRecap) {
    const monday = nextMonday(now);
    if (localDayOf(monday) === localDayOf(now)) { recapOn(monday, lastWeek); recapOn(new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 7, 9), week); }
    else recapOn(monday, week);
  }
  for (const at of planTrainingReminders(s, now, activeDays)) {
    if (localDayOf(at) === except) continue;
    const base = reminderText(at, activeDays, weekTarget);
    const planned = habits.planned?.(at);
    list.push({
      identifier: `${HABIT}jour.${localDayOf(at)}`, at, channelId: training,
      content: {
        title: habits.intention ? t("settings.reminders.intention", { intention: habits.intention }) : base.title,
        body: planned ? t("settings.reminders.planned", { planned, body: base.body }) : base.body,
        data: { url: "titan://seance" }, categoryIdentifier: CATEGORY_REMINDER,
      },
    });
  }
  if (s.training)
    for (const [i, at] of (habits.comeback ?? []).entries())
      list.push({
        identifier: `${HABIT}retour.${i + 1}`, at, channelId: training,
        content: {
          title: i === 0 ? t("settings.reminders.comeback1Title") : t("settings.reminders.comeback2Title"),
          body: i === 0 ? t("settings.reminders.comeback1Body") : t("settings.reminders.comeback2Body"),
          data: { url: "titan://seance" }, categoryIdentifier: CATEGORY_REMINDER,
        },
      });
  if (s.training || s.weeklyRecap) list.push({ identifier: `${HABIT}semaine`, at: nextSundayEvening(now), channelId: recap, content: { title: t("settings.reminders.planTitle"), body: t("settings.reminders.planBody"), data: { url: "titan://plan" } } });
  await replan(HABIT, list);
}

/** « Lettres à moi-même »: one notification a letter, on its day at nine, for those the server still keeps closed. Never asks for the
    permission; without it, the letter waits in the notebook on its date. */
export async function planLetters(waiting: { id: string; deliverOn: string }[], now = new Date()) {
  if (!(await Notifications.getPermissionsAsync()).granted) return;
  await replan(LETTER, waiting.map((l) => ({ l, at: new Date(`${l.deliverOn.slice(0, 10)}T09:00:00`) })).filter((x) => x.at.getTime() > now.getTime())
    .map(({ l, at }) => ({ identifier: LETTER + l.id, at, channelId: CHANNELS.recap.id, content: { title: t("progress.capsule.notifTitle"), body: t("progress.capsule.notifBody"), data: { url: "titan://capsules" } } })));
}

/** « Des nouvelles du village » (lot K): on these days at six in the evening. It can be read on a locked screen, so it never says why the village rests. */
export const planNouvelles = (days: string[], now = new Date()) => replan(NOUVELLES, days.map((d) => ({ d, at: new Date(`${d}T18:00:00`) })).filter((x) => x.at.getTime() > now.getTime())
  .map(({ d, at }) => ({ identifier: NOUVELLES + d, at, channelId: CHANNELS.recap.id, content: { title: t("convalescence.nouvelles.titre"), body: t("convalescence.nouvelles.corps"), data: { url: "titan://aventure" } } })));

/** The session planned on one day, at the hour the person chose for it (R8, point 2). `null`: no reminder any more. */
export const planSession = (r: { at: Date; title: string } | null) =>
  replan(SESSION, r ? [{ identifier: SESSION, at: r.at, channelId: CHANNELS.reminders.id, content: { title: r.title, body: t("settings.reminders.sessionBody"), data: { url: "titan://plan" }, categoryIdentifier: CATEGORY_REMINDER } }] : []);

/** The choices of this phone; on a new phone, those the account kept (R8). The settings then say whether the phone lets them ring. */
export async function readReminders(owner: string, account: Record<string, unknown> | null | undefined): Promise<ReminderSettings> {
  const here = await readJSON<ReminderSettings | null>(ownerKey("reminders", owner), null);
  if (here) return { ...DEFAULT_REMINDERS, ...here };
  const a = account ?? {}, whole = (v: unknown, max: number, or: number) => (Number.isInteger(v) && Number(v) >= 0 && Number(v) <= max ? Number(v) : or);
  const days = Array.isArray(a.days) ? [...new Set(a.days.filter((d) => Number.isInteger(d) && d >= 1 && d <= 7) as number[])].sort() : DEFAULT_REMINDERS.days;
  return { weeklyRecap: a.weeklyRecap === true, training: a.training === true, days, hour: whole(a.hour, 23, DEFAULT_REMINDERS.hour), minute: whole(a.minute, 59, DEFAULT_REMINDERS.minute) };
}

/** Sign-out and account deletion only: everything goes, the letters too. They come back from the server with their owner. */
export async function cancelReminders() {
  await Notifications.cancelAllScheduledNotificationsAsync().catch(() => {});
}
