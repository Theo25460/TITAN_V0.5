/* C2 — the QG's main action and its markers come from the website module (Progress.nextAction / Progress.insights, src/core/web,
   French only, never edited). French shows the module's own text unchanged. English and German rebuild the sentence from the
   action's stable id and the same context the module read (no new rule, no new figure: numbers come from the module's public
   functions or from the action itself). An action whose id is not known here keeps the module's French text; a secondary marker
   whose id is not known is not shown (it is optional), so a screen never mixes languages inside its markers. */
import { Format, Insights, Progress, Sports } from "../core";
import type { Goal, TrainingLog } from "../core/types";
import { formatDate, getLocale, t } from "../i18n";

type Cta = { label: string; href: string };
export type QgAction = { id: string; tone?: string; eyebrow?: string; title: string; text: string; why?: string; cta?: Cta; secondary?: { label: string; action: string } };
type Ctx = {
  logs?: TrainingLog[];
  goals?: Goal[];
  cadenceTarget?: number;
  pauses?: string[];
  adventure?: { campaigns?: { id: string; chapter: number }[] } | null;
  pending?: { status?: string }[];
  plan?: { sport: string; minutes?: number | null; note?: string | null } | null;
  draft?: { sport?: string; date?: string; updatedAt?: number } | null;
  outing?: { sport: string; status: string; live?: boolean; startedAt?: number } | null;
  online?: boolean;
  guest?: boolean;
  now?: Date;
};

export const sportLower = (id: string) => {
  const label = Sports.label(id);
  // English keeps capitals on proper sport names only after the article; German nouns keep their capital.
  return getLocale() === "de" ? label : label.toLowerCase();
};
const sportOfHref = (href?: string) => {
  const m = /[?&]sport=([^&#]+)/.exec(href ?? "");
  return m ? decodeURIComponent(m[1]!) : null;
};
const withCta = (a: QgAction, label: string): Cta | undefined => (a.cta ? { ...a.cta, label } : undefined);

/** The rebuilt action, or null when the id is not one this file knows. */
function rebuild(a: QgAction, ctx: Ctx): QgAction | null {
  const id = a.id;
  const now = ctx.now ?? new Date();
  if (id === "outing-unsaved" || id === "outing-active") {
    const o = ctx.outing;
    if (!o) return null;
    const sport = sportLower(o.sport);
    const since = Number.isFinite(Number(o.startedAt)) ? ` ${t("home.action.startedAt", { time: Format.time(new Date(Number(o.startedAt))) })}` : "";
    if (id === "outing-unsaved")
      return { ...a, eyebrow: t("home.action.toSave"), title: t("home.action.outingUnsavedTitle", { sport }), text: t("home.action.outingUnsavedText") + since, cta: withCta(a, t("home.action.outingCheck")) };
    const live = o.live && o.status === "recording";
    return {
      ...a,
      eyebrow: o.status === "paused" ? t("home.action.paused") : o.live ? t("home.action.live") : t("home.action.toResume"),
      title: o.status === "paused" ? t("home.action.outingPausedTitle", { sport }) : o.live ? t("home.action.outingLiveTitle", { sport }) : t("home.action.outingOpenTitle", { sport }),
      text: (live ? t("home.action.outingLiveText") : t("home.action.outingKeptText")) + since,
      cta: withCta(a, live ? t("home.action.backToOuting") : t("home.action.resumeOuting")),
    };
  }
  if (id === "session-draft") {
    const d = ctx.draft;
    const sport = d?.sport ?? sportOfHref(a.cta?.href);
    if (!sport) return null;
    const day = d?.date ? Format.longDate(new Date(`${d.date}T12:00:00`)) : "";
    const edited = Number(d?.updatedAt) > 0 ? Format.time(new Date(Number(d!.updatedAt))) : "";
    const text = day || edited
      ? edited ? t("home.action.draftEditedText", { day: day || t("home.action.draftToday"), time: edited }) : t("home.action.draftDayText", { day })
      : t("home.action.draftText");
    return { ...a, eyebrow: t("home.action.toResume"), title: t("home.action.draftTitle", { sport: sportLower(sport) }), text, cta: withCta(a, t("home.action.draftResume")), secondary: a.secondary ? { ...a.secondary, label: t("home.action.draftDiscard") } : undefined };
  }
  if (id === "sync-error") {
    const count = (ctx.pending ?? []).filter((p) => p.status === "error").length;
    return { ...a, title: t("home.action.syncErrorTitle", { count }), text: t("home.action.syncErrorText"), cta: withCta(a, t("home.action.seeSessions")) };
  }
  if (id === "sync-pending") {
    const count = (ctx.pending ?? []).filter((p) => p.status === "pending").length;
    return { ...a, eyebrow: t("home.action.syncEyebrow"), title: t("home.action.syncPendingTitle", { count }), text: ctx.online === false ? t("home.action.syncPendingOffline") : t("home.action.syncPendingOnline"), cta: withCta(a, t("home.action.seePending")) };
  }
  if (id.startsWith("chapter-")) {
    const c = ctx.adventure?.campaigns?.find((x) => `chapter-${x.id}` === id);
    if (!c) return null;
    const guest = Boolean(ctx.guest) || a.eyebrow !== undefined;
    return {
      ...a,
      eyebrow: guest ? t("home.action.discovery") : undefined,
      title: c.chapter === 9 ? t("home.action.guardianTitle") : t("home.action.chapterTitle", { chapter: c.chapter }),
      text: guest ? t("home.action.chapterGuestText") : t("home.action.chapterText"),
      cta: withCta(a, t("home.action.openAdventure")),
    };
  }
  if (id.startsWith("goal-")) {
    const g = (ctx.goals ?? []).find((x) => `goal-${x.id}` === id);
    if (!g) return null;
    const p = Insights.goalProgress(g, ctx.logs ?? [], now);
    const leftValue = Number(g.target) - p.value;
    const left = g.metric === "distance" ? Format.distance(leftValue) : g.metric === "minutes" ? Format.duration(leftValue)
      : g.metric === "days" ? t("home.action.activeDays", { count: Math.ceil(leftValue) }) : t("common.sessions", { count: Math.ceil(leftValue) });
    return { ...a, title: t("home.action.goalTitle", { left, title: g.title }), text: t("home.action.goalText", { percent: Math.round(p.ratio * 100) }), cta: withCta(a, t("home.action.seeGoal")) };
  }
  if (id === "plan-today") {
    const plan = ctx.plan;
    if (!plan?.sport) return null;
    const text = plan.minutes ? t("home.action.planMinutes", { duration: Format.duration(plan.minutes) }).replace(/\.$/, plan.note ? ` · ${plan.note}.` : ".") : plan.note || t("home.action.planNoMinutes");
    return { ...a, eyebrow: t("home.action.planEyebrow"), title: Sports.label(plan.sport), text, cta: withCta(a, t("home.action.planCta")) };
  }
  if (id === "cadence") {
    const cad = Progress.cadence(ctx.logs ?? [], { target: ctx.cadenceTarget ?? 3, pauses: ctx.pauses ?? [], now });
    return {
      ...a,
      title: cad.remaining === 1 ? t("home.action.cadenceOneTitle") : t("home.action.cadenceTitle", { count: cad.remaining }),
      text: t("home.action.cadenceText", { done: cad.currentDays, goal: cad.target }),
      cta: withCta(a, t("home.action.logSession")),
    };
  }
  if (id === "return") return { ...a, title: t("home.action.returnTitle"), text: t("home.action.returnText"), cta: withCta(a, t("home.action.returnCta")) };
  if (id === "first") return { ...a, title: t("home.action.firstTitle"), text: t("home.action.firstText") };
  if (id === "record") {
    const sport = sportOfHref(a.cta?.href);
    const day = formatDate(now, { weekday: "long" });
    return { ...a, title: sport ? t("home.action.habitTitle", { day, sport: sportLower(sport) }) : t("home.action.nextTitle"), text: t("home.action.nextText"), cta: withCta(a, t("home.action.logSession")) };
  }
  // Secondary markers (Progress.insights): numbers read back from the module's own sentence.
  if (id === "freq-up" || id === "freq-down") {
    const m = /^(\d+) séances? sur 14 jours, contre (\d+) avant\.$/.exec(a.text);
    if (!m) return null;
    return { ...a, title: id === "freq-up" ? t("home.action.freqUpTitle") : t("home.action.freqDownTitle"), text: t("home.action.freqText", { recent: Number(m[1]), before: Number(m[2]) }) };
  }
  if (id.startsWith("neglected-")) {
    const m = /: (\d+) semaines sans séance$/.exec(a.title);
    if (!m) return null;
    return { ...a, title: t("home.action.neglectedTitle", { sport: Sports.label(id.slice("neglected-".length)), weeks: Number(m[1]) }), text: t("home.action.neglectedText") };
  }
  if (id === "discover-records" && a.title === "Tu as déjà un record") return { ...a, title: t("home.action.discoverRecordsOne"), text: t("home.action.discoverRecordsText") };
  if (id === "discover-goals") return { ...a, title: t("home.action.discoverGoalsTitle"), text: t("home.action.discoverGoalsText") };
  if (id === "discover-stats") return { ...a, title: t("home.action.discoverStatsTitle"), text: t("home.action.discoverStatsText") };
  return null;
}

/** The QG's main action in the app language (French: the module's text, unchanged; unknown id: the module's text). */
export function localAction<A extends QgAction>(a: A, ctx: Ctx): A {
  if (getLocale() === "fr") return a;
  return (rebuild(a, ctx) as A | null) ?? a;
}

/** The QG's secondary markers in the app language; in English and German a marker that cannot be rebuilt is left out. */
export function localInsights<A extends QgAction>(list: A[], ctx: Ctx): A[] {
  if (getLocale() === "fr") return list;
  return list.map((i) => rebuild(i, ctx) as A | null).filter((i): i is A => i !== null);
}
