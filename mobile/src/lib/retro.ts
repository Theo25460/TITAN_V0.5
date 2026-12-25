/* AUD-26 / AUD-37: « TITAN Rétro » — a year or a month in story cards, computed on the phone from the journal (CareerRules,
   Questions). Nothing is sent, nothing is invented: a card without data is simply left out. Each Rétro compares itself with the
   period before: that comparison only exists where the history lives, which is what makes TITAN hard to replace. */
import { CareerRules, EffortRules, Format, Questions, Sports, Training, type Cadence } from "../core";
import { rankName } from "./adventureAccess";
import type { TrainingLog } from "../core/types";
import type { ShareCardData } from "../components/ShareCard";
import { formatDate, getLocale, t } from "../i18n";
import { premier } from "./progresPhrases";
import { ecrireMarque, nomMarque } from "./recordPhrases";
import { Reponses, type RecordLu } from "../core/reponses";

/** Une année, un mois, ou la semaine qui commence à `week`. */
export type RetroPeriod = { year: number; month?: number | null; week?: undefined } | { week: number; year?: undefined; month?: undefined };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
/** C2: French keeps its month names; English and German take the calendar's (« November », « November »). */
const monthName = (m: number) => (getLocale() === "fr" ? MONTHS[m] : formatDate(new Date(2024, m, 15), { month: "long" }));

/** The yearly Rétro is offered from 1 December to 31 January (the previous year in January), and always from Statistiques, « Partager ». */
export function retroYear(now = new Date()): number | null {
  const m = now.getMonth();
  if (m === 11) return now.getFullYear();
  if (m === 0) return now.getFullYear() - 1;
  return null;
}

/** AUD-37: the monthly Rétro of the previous month is offered during the first seven days of a month. */
export function retroMonth(now = new Date()): { year: number; month: number } | null {
  if (now.getDate() > 7) return null;
  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return { year: prev.getFullYear(), month: prev.getMonth() };
}

const dayAndMonth = (d: Date) => premier(formatDate(d, { day: "numeric", month: "long" }));

export function periodBounds(p: RetroPeriod): { from: Date; to: Date; label: string; previous: RetroPeriod; previousLabel: string } {
  if (p.week !== undefined) {
    const from = Format.weekStart(new Date(p.week)), before = Format.addDays(from, -7);
    return { from, to: Format.addDays(from, 7), label: t("progress.retro.weekLabel", { date: dayAndMonth(from) }), previous: { week: before.getTime() }, previousLabel: "" };
  }
  const { year, month } = p;
  if (month == null) return { from: new Date(year, 0, 1), to: new Date(year + 1, 0, 1), label: String(year), previous: { year: year - 1 }, previousLabel: String(year - 1) };
  const prev = new Date(year, month - 1, 1);
  return {
    from: new Date(year, month, 1),
    to: new Date(year, month + 1, 1),
    label: getLocale() === "fr" ? `${MONTHS[month]} ${year}` : formatDate(new Date(year, month, 15), { month: "long", year: "numeric" }),
    previous: { year: prev.getFullYear(), month: prev.getMonth() },
    previousLabel: monthName(prev.getMonth()),
  };
}

const inPeriod = (logs: TrainingLog[], p: RetroPeriod) => {
  const { from, to } = periodBounds(p);
  return logs.filter((l) => {
    const t = Training.at(l).getTime();
    return t >= from.getTime() && t < to.getTime();
  });
};

/** The records that fell during the period, as the journal stood when it ended: beaten since, they still belong to it. The marks that beat
    another one first, then the most recent. The rule is the one of the trophy in the list of sessions. */
export function recordsOf(logs: TrainingLog[], p: RetroPeriod): RecordLu[] {
  const { from, to } = periodBounds(p), end = new Date(Math.min(Date.now(), to.getTime() - 1));
  return Reponses.sports(logs, end).flatMap(({ sport }) => Reponses.marques(logs, { sport, now: end })).filter((r) => r.date! >= from)
    .sort((a, b) => Number(!!b.avant) - Number(!!a.avant) || b.date!.getTime() - a.date!.getTime());
}

/** A short, honest comparison with the period before (« +18 % d'effort que l'an dernier »), or null without history. A week or a month
    still running is not compared: a few days against a whole period would always read as a drop. */
export function compareWithPrevious(logs: TrainingLog[], p: RetroPeriod): string | null {
  const { to, previous, previousLabel } = periodBounds(p);
  if ((p.week !== undefined || p.month != null) && to.getTime() > Date.now()) return null;
  const now = periodBounds(p).to.getTime() - 1;
  const cur = CareerRules.build(inPeriod(logs, p), { now, range: "all" });
  const before = CareerRules.build(inPeriod(logs, previous), { now: periodBounds(previous).to.getTime() - 1, range: "all" });
  if (before.empty || !before.totals.minutes || cur.empty) return null;
  const ratio = cur.totals.minutes / before.totals.minutes - 1;
  const pct = Math.round(ratio * 100);
  if (p.week !== undefined) return t(Math.abs(pct) < 3 ? "progress.retro.sameWeek" : pct > 0 ? "progress.retro.moreWeek" : "progress.retro.lessWeek", { pct });
  if (Math.abs(pct) < 3) return t("progress.retro.same", { previous: previousLabel });
  return pct > 0 ? t("progress.retro.more", { pct, previous: previousLabel }) : t("progress.retro.less", { pct, previous: previousLabel });
}

export function buildRetro(logs: TrainingLog[], { cadence, rank, ...period }: RetroPeriod & { cadence?: Cadence | null; rank?: { name: string; level: number } | null }): ShareCardData[] {
  const { from, to, label } = periodBounds(period);
  const subset = inPeriod(logs, period);
  const now = Math.min(Date.now(), to.getTime() - 1);
  const career = CareerRules.build(subset, { now, range: "all" });
  if (career.empty || !career.totals.sessions) return [];
  const isWeek = period.week !== undefined, isMonth = period.month != null;
  const tot = career.totals;
  const cards: ShareCardData[] = [];
  const comparison = compareWithPrevious(logs, period);
  cards.push({
    eyebrow: t("progress.retro.eyebrow", { period: label }),
    title: t("progress.retro.effortTitle"),
    value: tot.minutes >= 120 ? t("progress.mastery.hours", { hours: Format.number(Math.round(tot.minutes / 60)) }) : Format.duration(tot.minutes),
    caption: [`${t("common.sessions", { count: tot.sessions })}, ${t("progress.recap.activeDays", { count: tot.activeDays })}`, t("progress.retro.sports", { count: tot.sports }), comparison].filter(Boolean).join("\n"),
    icon: "bolt",
  });
  const fams = career.families.filter((f) => f.sessions > 0).slice(0, 3);
  const top = career.sports[0];
  if (top) {
    cards.push({
      eyebrow: t("progress.retro.dna"),
      title: Sports.label(top.sport),
      value: t("progress.retro.percent", { pct: Math.round((fams[0]?.share ?? 0) * 100) }),
      caption: fams.length > 1 ? fams.map((f) => `${familyLabel(f)} ${t("progress.retro.percent", { pct: Math.round(f.share * 100) })}`).join("\n") : t("progress.retro.aboveAll", { family: fams[0] ? familyLabel(fams[0]) : "" }),
      facts: career.sports.slice(0, 3).map((s) => [Sports.label(s.sport), Format.duration(s.minutes)] as [string, string]),
      icon: Sports.iconOf(top.sport),
    });
  }
  const weeks = isWeek ? [] : Questions.weeklySeries(subset, { weeks: isMonth ? 6 : 53, now: new Date(now) }).filter((w) => w.start.getTime() < to.getTime() && w.start.getTime() + 7 * 86400000 > from.getTime());
  const best = weeks.reduce<(typeof weeks)[number] | null>((b, w) => (!b || w.minutes > b.minutes ? w : b), null);
  if (best && best.minutes > 0) {
    cards.push({
      eyebrow: t("progress.retro.biggestWeek"),
      title: t("progress.journal.weekOf", { date: formatDate(best.start, { day: "numeric", month: "long" }) }),
      value: Format.duration(best.minutes),
      caption: t("progress.retro.weekCaption", { count: best.sessions, days: t("common.days", { count: best.activeDays }) }),
      icon: "calendar",
    });
  }
  // Un premier repère n'a rien battu : il est compté à part, et ne fait le titre que s'il n'y a pas de record.
  const records = recordsOf(logs, period), r = records[0], battus = records.filter((x) => x.avant).length;
  const premiers = records.length > battus ? t("progress.retro.firstMarks", { count: records.length - battus }) : "";
  if (r) {
    cards.push({
      eyebrow: battus ? t(isWeek ? "progress.retro.recordsWeek" : isMonth ? "progress.retro.recordsMonth" : "progress.retro.recordsYear", { count: battus }) : premiers,
      caption: battus && premiers ? premiers : null,
      title: `${Sports.label(r.sport)}, ${nomMarque(r)}`,
      value: ecrireMarque(r, r.valeur!),
      icon: "trophy",
      record: true,
    });
  }
  if (cadence || rank) {
    cards.push({
      eyebrow: t("progress.retro.regularity"),
      title: rank ? t("progress.retro.rank", { name: rankName(EffortRules.rank(rank.level).level, rank.name), level: rank.level }) : t("progress.retro.weeksHeld"),
      value: cadence ? t("progress.retro.weeksShort", { weeks: cadence.lifetimeHeld }) : t("progress.retro.levelShort", { level: rank!.level }),
      caption: cadence ? t("progress.retro.regularityCaption") : null,
      icon: "ascent",
    });
  }
  return cards;
}

function familyLabel(f: { id?: string; label: string }): string {
  if (getLocale() === "fr" || !f.id) return f.label;
  return Sports.FAMILY_LABEL[f.id as keyof typeof Sports.FAMILY_LABEL] ?? f.label;
}
