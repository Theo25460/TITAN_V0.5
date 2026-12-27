/* What the result of a session says (L2, SEA-21 to SEA-25), by the same rules and in the same words as the website (js/app/moment.js):
   the measure that tells the session, three others at most, one useful sentence or nothing, the XP, the beacon if it moved.
   Nothing here decides anything: records, comparisons, the week and the beacon come from the shared modules, the XP from the server. */
import { AdventureRules, EffortRules, Format, Progress, Progression, SportContracts, Sports, Summits, Training, type ProgressionItem, type RecordEntry, type Summit, type SummitKind } from "../core";
import { beatenRecord, measuresOf, metricName, recordText, type MetricId } from "../core/moment";
import { metricFields, metricLabel, metricOptionLabel, metricUnitLabel } from "../core/sportMetrics";
import type { AdventureSnapshot, TrainingLog } from "../core/types";
import type { SubmitReceipt } from "../data/api";
import { formatDate, formatNumber, getLocale, t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { kmOf, markDistance, recordLabel } from "./recordBook";

export type Measure = { id: MetricId | "record"; name: string; value: string; unit: string };
/** « 8,2 km » gives the value and its unit, written in two sizes. « 1 h 30 » or « 6b » stay in one piece. */
const UNIT = /^([\d.,:\s\u00a0\u202f]+?)[\s\u00a0\u202f](\/100[\s\u00a0\u202f]?m|\/km|km\/h|km|kg|min|Min\.|m|t|s)$/;
const measure = ([id, text]: [MetricId, string]): Measure => {
  const said = text.replace(/^\+/, ""), [, value, unit] = UNIT.exec(said) ?? [null, said, ""];
  return { id, name: id === "best" ? t("entry.result.grade") : metricName(id), value, unit };
};
const LEADS: MetricId[] = ["distance", "best", "volume", "reps", "jumps", "duration"];

/** The measure that tells the session first, then the others: three at most on the result, more on the session's own page. The effort is left out. */
export function resultMeasures(log: TrainingLog, others = 3): Measure[] {
  const all = measuresOf(log), said = all.filter(([id, v]) => id !== "rpe" && v && v !== "—");
  const lead = LEADS.map((id) => said.find((m) => m[0] === id)).find(Boolean) ?? said[0] ?? all[0];
  const rest = said.filter((m) => m !== lead).sort((a, b) => Number(b[0] === "duration") - Number(a[0] === "duration"));
  return [lead, ...rest.slice(0, others)].filter(Boolean).map((m) => measure(m!));
}

/** What the discipline measures and the common measures do not say: « Résultat Victoire », « Sets 2 à 1 », « Puissance 212 W ». Three at
    most. Apart from resultMeasures: the session's own page already lists these fields itself. */
export function ownMeasures(log: TrainingLog): (Omit<Measure, "id"> & { id: string })[] {
  const extras = log.details?.extras as Record<string, unknown> | undefined;
  return SportContracts.ownFacts(log.sport, metricFields(log.sport, true), extras).map((x) => {
    if (x.kind === "result") return { id: x.id, name: t("entry.result.outcome"), value: metricOptionLabel(String(x.value)), unit: "" };
    // i18n-dynamic: "entry.result.duel."
    if (x.kind === "duel") return { id: x.id, name: t(`entry.result.duel.${x.id}` as MessageKey), value: t("entry.result.duel", { a: formatNumber(Number(x.value)), b: formatNumber(Number(x.against)) }), unit: "" };
    if (x.kind === "choice") return { id: x.id, name: metricLabel(x.field!), value: metricOptionLabel(String(x.value)), unit: "" };
    return { id: x.id, name: metricLabel(x.field!), value: formatNumber(Number(x.value), 2), unit: x.field!.unit && !["points", "buts"].includes(x.field!.unit) ? metricUnitLabel(x.field!.unit) : "" };
  });
}

export type Sentence = { strong: string; rest: string };
const idOf = (l: TrainingLog) => l.client_event_id || (l.details?.client_event_id as string | undefined) || l.id;

function dayOf(date: string, now: Date): string {
  const d = new Date(date), year = d.getFullYear() !== now.getFullYear();
  const said = formatDate(d, { day: "numeric", month: "long", ...(year ? { year: "numeric" as const } : {}) });
  return getLocale() === "fr" && d.getDate() === 1 ? said.replace(/^1(?=\s)/, "1er") : said;
}

function ofRecord(r: RecordEntry): Sentence {
  const value = recordText(r), before = recordText(r, r.previous!.value);
  const against = t(r.kind === "time" ? "entry.result.againstTime" : "entry.result.against", { before });
  if (r.kind === "distance") return { strong: t("entry.result.distance"), rest: `${colon()}${value}${against}` };
  if (r.kind === "time") return { strong: t("entry.result.time", { distance: markDistance(kmOf(r.id), r.sport) }), rest: `${colon()}${value}${against}` };
  if (r.kind === "elevation") return { strong: t("entry.result.elevation"), rest: `${colon()}${value}${against}` };
  if (r.kind === "duration") return { strong: t("entry.result.duration"), rest: `${colon()}${value}${against}` };
  if (r.kind === "climbing") return { strong: t("entry.result.best"), rest: `${colon()}${value}${against}` };
  if (r.kind === "mesure") return { strong: recordLabel(r), rest: `${colon()}${value}${against}` };
  return { strong: t("entry.result.record"), rest: `${colon()}${r.unit === "kg" ? t("entry.result.load", { name: r.label, value }) : `${r.label}, ${value}`}${against}` };
}
/** The colon has a hard space before it in French only. */
const colon = () => (getLocale() === "fr" ? "\u00a0: " : ": ");

function ofComparison(log: TrainingLog, logs: TrainingLog[], now: Date): Sentence | null {
  const c = Progression.compare(log, logs);
  if (!c?.previous) return null;
  // The route is almost never given: the pace of two named days stays a fact. A bouldering grade and a rope grade do not compare.
  const s = c.selection;
  if (s?.status !== "ok" && !(s?.status === "limited" && String(s.rule?.id).startsWith("distance."))) return null;
  const better = c.items.filter((i) => i.direction === "better" && i.significant), day = dayOf(c.previous.date, now), than = t("entry.result.than", { day });
  const find = (start: string) => better.find((i) => String(i.id).startsWith(start));
  const name = (i: ProgressionItem) => String(i.label).replace(/ · [^·]*$/, "");
  const seconds = (i: ProgressionItem) => Math.round(i.previous * 60) - Math.round(i.current * 60);
  const pace = find("pace"), swim = find("swimPace"), speed = find("speed"), grade = find("grade"), load = find("top:"), reps = find("reps:"), volume = find("volume:");
  if (pace && seconds(pace) > 0) return { strong: t("entry.result.pace", { n: seconds(pace) }), rest: than };
  if (swim && seconds(swim) > 0) return { strong: t("entry.result.swimPace", { n: seconds(swim) }), rest: than };
  if (speed) return { strong: t("entry.result.speed", { n: Format.number(speed.current - speed.previous, 1) }), rest: than };
  if (grade) return { strong: String(grade.currentDisplay), rest: t("entry.result.betterThan", { before: String(grade.previousDisplay), day }) };
  if (load) return load.current > load.previous
    ? { strong: t("entry.result.heavier", { name: name(load), n: Format.number(load.current - load.previous, 1) }), rest: than }
    : { strong: t("entry.result.moreReps", { name: name(load), count: (load.currentReps ?? 0) - (load.previousReps ?? 0) }), rest: than };
  if (reps) return { strong: t("entry.result.moreReps", { name: name(reps), count: reps.current - reps.previous }), rest: than };
  if (volume) return { strong: t("entry.result.moreVolume", { name: name(volume), n: Format.number(volume.current - volume.previous) }), rest: than };
  return null;
}

export type Week = { target: number | null; pauses: string[] };
/** The goal of the week, on the day it is reached, once. */
function ofWeek(log: TrainingLog, logs: TrainingLog[], week: Week | null | undefined, now: Date): Sentence | null {
  if (!week?.target) return null;
  const c = Progress.cadence(logs, { target: week.target, pauses: week.pauses, now });
  if (c.currentPaused || c.currentDays !== c.target || Format.weekStart(Training.at(log)).getTime() !== Format.weekStart(now).getTime()) return null;
  const key = Training.dayOf(log), counted = Progress.activeLogs(logs, now);
  // Deleted or refused since: the week owes nothing to this session.
  if (!counted.some((l) => idOf(l) === idOf(log)) || counted.some((l) => idOf(l) !== idOf(log) && Training.dayOf(l) >= key)) return null;
  return { strong: t("entry.result.week"), rest: t("entry.result.weekRest", { n: c.currentDays, goal: c.target }) };
}

/** What this session achieved, or null: a record beaten, else the week kept (F7). It is seen before it is read. */
export type Success = { kind: SummitKind; record: RecordEntry | null; sentence: Sentence };
export function resultSuccess(log: TrainingLog, { logs, week = null, now = new Date() }: { logs: TrainingLog[]; week?: Week | null; now?: Date }): Success | null {
  const record = beatenRecord(logs, log, now.getTime());
  if (record) return { kind: "record", record, sentence: ofRecord(record) };
  const kept = ofWeek(log, logs, week, now);
  return kept ? { kind: "semaine", record: null, sentence: kept } : null;
}
/** One sentence, or null: the success, else better than the last similar session. « Less good » is never said. */
export function resultSentence(log: TrainingLog, { logs, week = null, now = new Date() }: { logs: TrainingLog[]; week?: Week | null; now?: Date }): Sentence | null {
  return resultSuccess(log, { logs, week, now })?.sentence ?? (Progress.activeLogs(logs, now).some((l) => idOf(l) === idOf(log)) ? ofComparison(log, logs, now) : null);
}
/** The very first session, with nothing else in the journal, archives included: it is said, not celebrated. `whole`: the journal of the
    account is all here; without it nobody knows whether this one is the first. */
export const firstSentence = (log: TrainingLog, everything: TrainingLog[], whole: boolean): Sentence | null =>
  whole && everything.length > 0 && everything.every((l) => idOf(l) === idOf(log)) ? { strong: t("entry.result.first"), rest: t("entry.result.firstRest") } : null;

/** The figure of a record, written very large: its value, and its name when it does not speak for itself. */
export function recordFigure(r: RecordEntry): Measure {
  // A time is written as on a stopwatch: « 51:42 » holds in large, « 51 min 42 s » does not.
  if (r.kind === "time") return { id: "record", name: markDistance(kmOf(r.id), r.sport), value: Format.clock(Number(r.value)), unit: "" };
  const id = ({ distance: "distance", duration: "duration", elevation: "elevation", climbing: "best" } as const)[r.kind as "distance"];
  return id ? measure([id, recordText(r)]) : { ...measure(["value", recordText(r)]), id: "record", name: recordLabel(r) };
}
/** The measures of the screen. On a record its figure comes first; the measure that says the same thing is not repeated. */
export function measuresFor(log: TrainingLog, success: Success | null): Measure[] {
  const all = [...resultMeasures(log), ...ownMeasures(log)] as Measure[];
  if (!success?.record) return all;
  const lead = recordFigure(success.record);
  return [lead, ...all.filter((m) => m.id !== lead.id && !(m.value === lead.value && m.unit === lead.unit) && !(success.record!.kind === "time" && m.id === "duration"))];
}
/** The summits under a success, in a frame of this size: the marks of the sessions before the record, or the minutes of the last weeks. */
export function successRange(success: Success, logs: TrainingLog[], size: { largeur: number; hauteur: number }, now = new Date()): Summit[] {
  if (success.record) return Summits.chaine("record", Summits.marques(success.record, logs), size);
  const weeks = Summits.semaines(logs, now);
  return Summits.chaine("semaine", weeks.slice(0, -1), { ...size, dernier: weeks.at(-1) ?? 0 });
}

export type XpLine = { state: "confirmed" | "held" | "pending" | "offline" | "historical" | "device"; title: string; note: string };
/** What the rules of the effort give for this session; the server decides. The same rules, the same daily limit as the website. */
export function estimatedXp(log: TrainingLog): number {
  const e = EffortRules.effort({ sport: log.sport, profile: Sports.conf(log.sport)?.balanceProfile, unit: log.unit, val: Number(log.val), details: (log.details ?? {}) as object });
  return Math.min(EffortRules.DAILY_XP_CAP || 1800, Math.max(0, Math.round(Number(e?.xp) || 0)));
}
export const isOld = (log: TrainingLog, now = new Date()) => Boolean(log.details?.historical) || EffortRules.isHistorical(log.date, now.getTime());
/** Nothing is shown as gained before the answer of the server: « à confirmer », never a « + ». */
export function resultXp({ log, status, online, visitor = false, receipt, now = new Date() }: { log: TrainingLog; status: "confirmed" | "pending"; online: boolean; visitor?: boolean; receipt?: SubmitReceipt; now?: Date }): XpLine {
  if (isOld(log, now)) return { state: "historical", title: t("entry.result.noXp"), note: t("entry.result.old") };
  if (visitor && status !== "confirmed") return { state: "device", title: `${Format.number(estimatedXp(log))} XP`, note: t("entry.result.device") };
  if (status !== "confirmed") return online ? { state: "pending", title: t("entry.result.toConfirm", { xp: Format.number(estimatedXp(log)) }), note: "" } : { state: "offline", title: t("entry.result.later"), note: "" };
  // After the app was restarted the receipt is gone: the journal keeps the amount.
  const kept = log.details?.serverReward;
  const r: Partial<SubmitReceipt> = receipt ?? (kept && typeof kept === "object" ? (kept as Partial<SubmitReceipt>) : { xp: Number(log.xp) || 0, requested_xp: Number(log.details?.requestedXp ?? log.xp) || 0 });
  if (r.reward_held) {
    const hours = Math.max(1, Math.ceil((new Date(r.release_at ?? "").getTime() - now.getTime()) / 3600000)) || 24;
    return { state: "held", title: Number(r.held_xp) > 0 ? t("entry.result.held", { xp: Format.number(Number(r.held_xp)) }) : t("entry.result.heldSession"), note: t("entry.result.hours", { hours }) };
  }
  const xp = Number(r.xp) || 0, capped = Number(r.requested_xp) > xp, level = Number(r.level_after) || 0;
  if (!xp) return { state: "confirmed", title: t(capped ? "entry.result.capXp" : "entry.result.noXp"), note: "" };
  const left = level && r.xp_after !== undefined && r.xp_after !== null ? Math.max(0, EffortRules.levelRequirement(level) - Number(r.xp_after)) : 0;
  const note = Number(r.leveled_up) > 0 ? t("entry.result.levelUp", { level }) : capped ? t("entry.result.cap") : left ? t("entry.result.level", { level, left: Format.number(left) }) : "";
  return { state: "confirmed", title: `+${Format.number(xp)} XP`, note };
}

export type BeaconStep = { world: string; number: number; title: string; note: string; /** Everything is there: the beacon can be lit. */ ready: boolean };
/** null when this session moved nothing, by the rule of the website (AdventureRules.sessionImpact) on a snapshot read after it. */
export function resultBeacon({ logId, owner, status, held, historical, fresh, snapshot }: {
  logId?: string; owner: string; status: string; held: boolean; historical: boolean; /** The snapshot was read after this session. */ fresh: boolean; snapshot?: AdventureSnapshot | null;
}): BeaconStep | null {
  const impact = AdventureRules.sessionImpact({ logId, owner, status, rewardHeld: held, historical, snapshot, snapshotReady: fresh });
  const c = impact.campaignId ? snapshot?.campaigns.find((x) => x.id === impact.campaignId) : undefined;
  if (!c) return null;
  const step = Progress.campaignProgress(c), days = step.objectives.find((o) => o.id === "days"), effort = step.objectives.find((o) => o.id === "effort");
  if (!days) return null;
  const note = !days.remaining && effort?.remaining ? t("entry.result.effort", { n: Format.number(effort.remaining) }) : t("entry.result.days", { count: days.value, goal: days.target });
  return { world: c.id, number: c.chapter, title: t("entry.result.beacon", { number: c.chapter }), note, ready: step.ready };
}
/** Could this session light the beacon? While the answer is not there, « Terminer » leaves it a moment. */
export function beaconNear(snapshot: AdventureSnapshot | null | undefined, owner: string): boolean {
  if (!snapshot || snapshot.owner !== owner) return false;
  const active = snapshot.campaigns.filter((c) => c.chapter > 0 && c.chapter <= 9), c = active.find((x) => x.id === snapshot.selected_world) ?? active[0];
  return !!c && (Number(c.target) || 0) - (Number(c.evidence?.days) || 0) <= 1;
}
