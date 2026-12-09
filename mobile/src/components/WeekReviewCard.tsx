/* V1.7.3 — Bilan et ajustements on Android: the bilan of a week (one observation, its source sessions with their own measures, each
   opening its sheet), the follow-up of the previous bilan, the choice already made with its undo, and the actions on the week after
   (keep, move a slot, pause) through a preview where the athlete chooses the next week or the typical week. Nothing is written until
   « Confirmer »; « Annuler » and « Pas maintenant » write nothing. Rules and words: the shared module (src/core/web/week-review.js),
   the same as Progrès › Semaine on the website. Also AdjustmentsCard: the adjustments acting on a week, with their origin and undo. */
import { useState } from "react";
import { View } from "react-native";
import { Format, Sports, WeekPlan, WeekReview, type ReviewAction, type ReviewFollowUp, type ReviewObservation, type ReviewPreview, type ReviewRecord, type Schedule, type WeekReviewView } from "../core";
import type { TrainingLog } from "../core/types";
import { getLocale, t, useLocale } from "../i18n";
import { dayLongOf, dayName, dayShortOf, dayTitle } from "../lib/weekPlan";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Tap } from "./Pressable";
import { Section } from "./Section";
import { Sheet } from "./Sheet";
import { T } from "./Text";

const label = (s: string) => Sports.label(s);
const dayShort = (k: string) => dayShortOf(k);
export const dayLong = (k: string) => dayLongOf(k);
/** English lowers the first letter of an action inside a sentence, like French; German nouns keep their capital. */
const lower = (s: string) => (getLocale() === "de" ? s : s.charAt(0).toLowerCase() + s.slice(1));

/* C2 — the words of the bilan. French shows the shared module's sentences unchanged (src/core/web/week-review.js describe*);
   English and German rebuild the same sentences from the same structured data (observation kind, slots, counts, days, states). */
const fr = () => getLocale() === "fr";

/** A source session's own measures (WeekReview.measureOf), in the app language. */
export function measureOf(log: Partial<TrainingLog> | undefined): string {
  if (fr() || !log) return WeekReview.measureOf(log);
  const d = (log.details && typeof log.details === "object" ? log.details : {}) as Record<string, unknown>;
  const parts: string[] = [];
  const minutes = Number(d.duration ?? d.minutes ?? (log.unit === "min" ? log.val : NaN));
  if (minutes > 0) parts.push(Format.duration(minutes));
  if (log.unit === "km" && Number(log.val) > 0) parts.push(Format.distance(Number(log.val)));
  const elev = Number(d.elevation ?? d.elevationGain);
  if (elev > 0) parts.push(`D+ ${Math.round(elev)} m`);
  const ex = Array.isArray(d.exercises) ? (d.exercises as { setRows?: unknown[]; sets?: number }[]) : [];
  const sets = ex.reduce((n, e) => n + (Array.isArray(e?.setRows) ? e.setRows.length : Number(e?.sets) > 0 ? Number(e.sets) : 0), 0);
  if (sets) parts.push(`${t("progress.review.exercises", { count: ex.length })}, ${t("progress.review.sets", { count: sets })}`);
  const x = (d.extras && typeof d.extras === "object" ? d.extras : {}) as Record<string, unknown>;
  if (x.max_done) parts.push(`${x.max_done}${x.grade_system ? ` (${x.grade_system})` : ""}`);
  if ((log as { syncStatus?: string }).syncStatus === "pending") parts.push(t("progress.review.pending"));
  return parts.join(" · ");
}

function describeObservation(obs: ReviewObservation): { title: string; text: string; lines?: string[] } {
  if (fr()) return WeekReview.describeObservation(obs, { label });
  const weeks = t("progress.review.followedWeeks", { count: obs.followed });
  if (obs.kind === "short") {
    return {
      title: t("progress.review.shortTitle"),
      text: obs.followed ? t("progress.review.shortText", { weeks, window: WeekReview.WINDOW, min: WeekReview.MIN_WEEKS }) : t("progress.review.shortTextNone", { window: WeekReview.WINDOW, min: WeekReview.MIN_WEEKS }),
    };
  }
  const lines = obs.slots.map((s) => {
    const parts = [s.adjusted ? t("progress.review.asPlannedAdjusted", { done: s.asPlanned, weeks: s.weeks, adjusted: s.adjusted }) : t("progress.review.asPlanned", { done: s.asPlanned, weeks: s.weeks })];
    if (s.moved) parts.push(t("progress.review.movedCount", { count: s.moved }));
    if (s.replaced) parts.push(t("progress.review.replacedCount", { count: s.replaced }));
    if (s.skipped) parts.push(t("progress.review.skippedCount", { count: s.skipped }));
    if (s.missed) parts.push(t("progress.review.missedCount", { count: s.missed }));
    return t("progress.review.slotLine", { sport: label(s.sport), day: dayName(s.index), parts: parts.join(", ") });
  });
  if ((obs.kind === "moved" || obs.kind === "missed") && obs.slot) {
    const s = obs.slot;
    const days = s.days.map((d) => (d.n === 1 ? t("progress.review.dayOnce", { day: dayName(d.day) }) : t("progress.review.dayTimes", { day: dayName(d.day), n: d.n }))).join(", ");
    const p = { day: dayName(s.index), sport: label(s.sport), moved: s.moved, missed: s.missed, weeks };
    const title = obs.kind === "moved" ? t(s.missed ? "progress.review.titleMovedMissed" : "progress.review.titleMoved", p) : t(s.moved ? "progress.review.titleMissedMoved" : "progress.review.titleMissed", p);
    return { title, text: s.days.length ? t("progress.review.doneOn", { days }) : "", lines };
  }
  if (obs.kind === "regular") {
    const reg = (obs.regular ?? []).map((i) => obs.slots.find((s) => s.index === i)).filter((s): s is NonNullable<typeof s> => !!s).map((s) => t("progress.review.slotName", { sport: label(s.sport), day: dayName(s.index) }));
    return { title: t("progress.review.regularTitle", { done: obs.asPlanned ?? 0, total: obs.total ?? 0, weeks }), text: reg.length ? t("progress.review.regularText", { slots: reg.join(", ") }) : "", lines };
  }
  return { title: t("progress.review.mixedTitle", { done: obs.asPlanned ?? 0, total: obs.total ?? 0, weeks }), text: t("progress.review.mixedText"), lines };
}

export function describeAction(action: ReviewAction | ReviewRecord["action"], sport?: string | null): string {
  if (fr()) return WeekReview.describeAction(action, { label, sport });
  if (action.kind === "keep") return t("progress.review.actionKeep");
  if (action.kind === "pause") return t("progress.review.actionPause");
  const move = action as { from: number; to: number | null; scope?: string };
  const p = { sport: sport ? label(sport) : "", from: dayName(move.from), to: move.to === null || move.to === undefined ? "…" : dayName(move.to) };
  if (move.scope === "type") return t(sport ? "progress.review.actionMoveSportType" : "progress.review.actionMoveType", p);
  if (move.scope === "next") return t(sport ? "progress.review.actionMoveSportNext" : "progress.review.actionMoveNext", p);
  return t(sport ? "progress.review.actionMoveSport" : "progress.review.actionMove", p);
}

function describePreview(pv: ReviewPreview): { lines: string[]; where: string; undo: string } {
  if (fr()) return WeekReview.describePreview(pv, { label, dayLong });
  const name = (s: string | null) => (s ? label(s) : t("progress.review.free"));
  const lines = pv.changes.map((c) => t("progress.review.previewLine", { day: dayTitle(c.index), before: name(c.before), after: name(c.after) }));
  const where = pv.action.kind === "pause" ? t("progress.review.wherePause", { date: dayLong(pv.target) })
    : pv.action.kind === "keep" ? t("progress.review.whereKeep", { date: dayLong(pv.target) })
      : pv.scope === "next" ? t("progress.review.whereNext", { date: dayLong(pv.target) })
        : pv.appliesFrom > pv.target ? t("progress.review.whereTypeStarted", { from: dayLong(pv.appliesFrom), date: dayLong(pv.target) }) : t("progress.review.whereType", { from: dayLong(pv.appliesFrom) });
  // E4.1 (V174-08): a training block fixes that week's programme; a change of the typical week only applies after it.
  if (!lines.length && pv.block) lines.push(t("progress.review.blockHolds"));
  return { lines: lines.length ? lines : [t("progress.review.noChange")], where, undo: t("progress.review.undoHint") };
}

function describeFollowUp(f: ReviewFollowUp | null): { decided: string; observed: string; tone: "ok" | "warn" | "muted" } | null {
  if (fr() || !f) return WeekReview.describeFollowUp(f, { label, dayLong });
  const a = f.review.action;
  const sport = f.review.observation?.slot?.sport;
  const act = lower(describeAction(a, sport));
  const decided = a.kind === "keep" || a.kind === "pause" ? t("progress.review.decidedTarget", { week: dayLong(f.week), action: act, next: dayLong(f.target) }) : t("progress.review.decided", { week: dayLong(f.week), action: act });
  if (f.undone) return { decided, observed: t("progress.review.followUndone"), tone: "muted" };
  const day = a.kind === "move" ? dayName(a.to) : "";
  const sum = f.summary as unknown as { done: number; planned: number; asPlanned: number; gaps: number };
  const map: Record<string, () => string> = {
    done: () => (sport ? t("progress.review.followDone", { sport: label(sport), day }) : t("progress.review.followDoneSession", { day })),
    replaced: () => t("progress.review.followReplaced", { day }),
    elsewhere: () => t("progress.review.followElsewhere", { actual: f.actualDay !== undefined ? dayName(f.actualDay) : t("progress.review.otherDay"), day }),
    missed: () => (f.extraDay !== undefined ? t(sport ? "progress.review.followMissedExtra" : "progress.review.followMissedExtraNoSport", { day, sport: sport ? label(sport) : "", extra: dayName(f.extraDay) }) : t("progress.review.followMissed", { day })),
    skipped: () => t("progress.review.followSkipped", { day }),
    paused: () => (f.review.action.kind === "pause" ? t("progress.review.followPausedDone", { done: t("progress.review.doneSessions", { count: sum.done }) }) : t("progress.review.followPaused")),
    pausing: () => t("progress.review.followPausing"),
    unpaused: () => t("progress.review.followUnpaused"),
    ask: () => t("progress.review.followAsk", { day }),
    upcoming: () => t("progress.review.followUpcoming", { day }),
    later: () => t("progress.review.followLater", { date: dayLong(f.review.applied?.from ?? "") }),
    gone: () => t("progress.review.followGone"),
    kept: () => t("progress.review.followKept", { done: sum.asPlanned, planned: sum.planned, gaps: t("progress.review.gaps", { count: sum.gaps }) }),
    keeping: () => t("progress.review.followKeeping", { done: sum.done, planned: sum.planned }),
  };
  const tone = ["done", "kept", "paused"].includes(f.state ?? "") ? "ok" : ["missed", "elsewhere", "skipped", "replaced", "ask"].includes(f.state ?? "") ? "warn" : "muted";
  return { decided, observed: f.state && map[f.state] ? map[f.state]() : "", tone };
}

/** The rules shown under the bilan (WeekReview.RULES), in the app language. */
function rules(): { window: string; count: string; choice: string } {
  if (fr()) return WeekReview.RULES;
  return { window: t("progress.review.rulesWindow", { window: WeekReview.WINDOW }), count: t("progress.review.rulesCount"), choice: t("progress.review.rulesChoice") };
}

export function WeekReviewCard({ review, schedule, logs, today, zone, pauses, onApply, onUndo, onOpen, busy = false, title }: {
  review: WeekReviewView;
  schedule: Schedule;
  logs: TrainingLog[];
  today: string;
  zone: string | null;
  pauses: string[];
  onApply: (week: string, action: ReviewAction) => Promise<boolean> | boolean;
  onUndo: (week: string) => Promise<boolean> | boolean;
  onOpen: (log: TrainingLog) => void;
  busy?: boolean;
  title?: string;
}) {
  useLocale();
  const [choice, setChoice] = useState<ReviewAction | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [allSources, setAllSources] = useState(false);
  const r = review;
  const a = r.actions;
  const obs = r.observation;
  const byId = (id: string) => logs.find((l) => WeekPlan.sessionId(l) === id);
  const line = (id: string) => {
    const l = byId(id);
    if (!l) return "";
    const m = measureOf(l);
    return `${label(l.sport)} · ${dayShort(WeekPlan.sessionDay(l) ?? "")}${m ? ` · ${m}` : ""}`;
  };
  if (!a.open && !a.decided && !r.followUp) return null;
  const words = describeObservation(obs);
  const follow = describeFollowUp(r.followUp);
  const RULES = rules();
  const decided = a.decided;
  const sources = [...new Set(obs.sources)].filter((id) => byId(id));
  const s = obs.suggestion;
  const showActions = a.open && !(decided && !decided.undone) && !dismissed;

  let preview: ReturnType<typeof WeekReview.describePreview> | null = null;
  let previewError = false;
  if (choice) {
    try {
      preview = describePreview(WeekReview.preview(schedule, logs, { week: r.week, today, zone, pauses }, choice));
    } catch {
      previewError = true;
    }
  }
  const ref = WeekPlan.reference(schedule, a.target, { current: WeekPlan.weekOf(today) }).days;
  const confirm = async () => {
    if (!choice) return;
    const ok = await onApply(r.week, choice);
    if (ok) setChoice(null);
  };

  return (
    <Section title={title ?? t("progress.review.title")}>
      <Card tone="flat" style={{ gap: space.s2 }} testID={`week-review-${r.week}`}>
        <T variant="caption" tone="muted">{t("progress.review.forWeek", { date: dayShort(a.target) })}</T>
        {follow ? (
          <View style={{ gap: 2 }} testID="review-follow">
            <T variant="small" testID="review-decided">{follow.decided}</T>
            <T variant="bodyStrong" tone={follow.tone === "warn" ? "warn" : "default"} testID="review-observed">{follow.observed}</T>
            {r.followUp?.session && byId(r.followUp.session) ? (
              <Tap onPress={() => onOpen(byId(r.followUp!.session!)!)} accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }} testID={`review-follow-session-${r.followUp.session}`}>
                <T variant="small">{line(r.followUp.session)}</T>
              </Tap>
            ) : null}
          </View>
        ) : null}
        <T variant="bodyStrong" testID="review-observation">{words.title}</T>
        {words.text ? <T variant="small">{words.text}</T> : null}
        {(words.lines || []).map((x) => <T key={x} variant="small" tone="muted">{x}</T>)}
        {sources.length ? <T variant="eyebrow">{t("progress.review.sources", { count: sources.length })}</T> : null}
        {(allSources ? sources : sources.slice(0, 4)).map((id) => (
          <Tap key={id} onPress={() => onOpen(byId(id)!)} accessibilityRole="link" accessibilityLabel={t("progress.review.openSource", { item: line(id) })} style={{ minHeight: 44, justifyContent: "center" }} testID={`review-source-${id}`}>
            <T variant="small">{line(id)}</T>
          </Tap>
        ))}
        {sources.length > 4 && !allSources ? <Button small kind="ghost" label={t("progress.review.seeAllSources", { count: sources.length })} onPress={() => setAllSources(true)} /> : null}
        {decided ? (
          decided.undone ? (
            <T variant="small" tone="muted" testID="review-choice-undone">{t("progress.review.choiceUndone", { action: lower(describeAction(decided.action, decided.observation?.slot?.sport)) })}</T>
          ) : (
            <View style={{ gap: space.s2 }} testID="review-choice">
              <T variant="small">{decided.action.kind === "move" ? t("progress.review.choice", { action: describeAction(decided.action, decided.observation?.slot?.sport) }) : t("progress.review.choiceTarget", { action: describeAction(decided.action, decided.observation?.slot?.sport), date: dayLong(decided.target) })}</T>
              {a.open ? <Button small kind="ghost" label={t("progress.review.undoChoice")} disabled={busy} onPress={async () => { await onUndo(r.week); }} testID="review-undo" /> : null}
            </View>
          )
        ) : null}
        {showActions ? (
          <View style={{ gap: space.s2 }} testID="review-actions">
            {s.kind === "move" && s.to !== null && a.move && a.move.from.includes(s.from) && a.move.to.includes(s.to) ? (
              <Button label={s.scope === "type" ? t("progress.review.suggestType", { day: dayName(s.to) }) : t("progress.review.suggestNext", { day: dayName(s.to) })} disabled={busy} onPress={() => setChoice({ kind: "move", from: s.from, to: s.to!, scope: s.scope })} testID="review-suggested" />
            ) : null}
            {obs.kind === "short" ? <T variant="small">{t("progress.review.enrich")}</T> : null}
            {a.keep ? <Button kind={s.kind === "keep" && obs.kind !== "short" ? "primary" : "secondary"} label={obs.kind === "short" ? t("progress.review.keepMine") : t("progress.review.actionKeepLabel")} disabled={busy} onPress={() => setChoice({ kind: "keep" })} testID="review-keep" /> : null}
            {a.move ? <Button kind="secondary" label={s.kind === "move" ? t("progress.review.moveOther") : t("progress.review.moveSlot")} disabled={busy} onPress={() => setChoice({ kind: "move", from: s.kind === "move" && a.move!.from.includes(s.from) ? s.from : a.move!.from[0], to: s.kind === "move" && s.to !== null && a.move!.to.includes(s.to) ? s.to : a.move!.to[0], scope: "next" })} testID="review-move" /> : null}
            {a.pause ? <Button kind="secondary" label={t("progress.review.pauseWeek", { date: dayShort(a.target) })} disabled={busy} onPress={() => setChoice({ kind: "pause" })} testID="review-pause" /> : null}
            <Button small kind="ghost" label={t("progress.review.notNow")} onPress={() => setDismissed(true)} testID="review-dismiss" />
            <T variant="caption" tone="faint">{RULES.choice}</T>
          </View>
        ) : null}
        <T variant="caption" tone="faint">{RULES.window} {RULES.count}</T>
      </Card>
      <Sheet visible={!!choice} onClose={() => setChoice(null)} title={choice?.kind === "move" ? t("progress.review.moveSlot") : choice?.kind === "pause" ? t("progress.review.actionPauseLabel") : t("progress.review.actionKeepLabel")}>
        {choice ? (
          <View style={{ gap: space.s3 }} testID="review-sheet">
            {choice.kind === "move" && a.move ? (
              <>
                <T variant="eyebrow">{t("progress.review.slotToMove")}</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {a.move.from.map((i) => <Chip key={i} label={`${dayTitle(i)} · ${label(ref[i]?.sport || "")}`} selected={i === choice.from} onPress={() => setChoice({ ...choice, from: i })} testID={`review-from-${i}`} />)}
                </View>
                <T variant="eyebrow">{t("progress.review.to")}</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {a.move.to.map((i) => <Chip key={i} label={dayTitle(i)} selected={i === choice.to} onPress={() => setChoice({ ...choice, to: i })} testID={`review-to-${i}`} />)}
                </View>
                <T variant="eyebrow">{t("progress.review.applyTo")}</T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  <Chip label={t("progress.review.scopeNext", { date: dayShort(a.target) })} selected={choice.scope === "next"} onPress={() => setChoice({ ...choice, scope: "next" })} testID="review-scope-next" />
                  <Chip label={t("progress.review.scopeType")} selected={choice.scope === "type"} onPress={() => setChoice({ ...choice, scope: "type" })} testID="review-scope-type" />
                </View>
              </>
            ) : null}
            <T variant="eyebrow">{t("progress.review.preview")}</T>
            {preview ? (
              <View style={{ gap: 2 }} testID="review-preview">
                {preview.lines.map((x) => <T key={x} variant="small">{x}</T>)}
                <T variant="small" testID="review-where">{preview.where}</T>
                <T variant="caption" tone="faint">{preview.undo}</T>
              </View>
            ) : previewError ? <T variant="small" tone="warn">{t("progress.review.impossible")}</T> : null}
            <T variant="caption" tone="faint">{t("progress.review.origin", { date: dayLong(r.week), title: words.title })}</T>
            <Button label={t("common.confirm")} disabled={busy || !preview} onPress={confirm} testID="review-confirm" />
            <Button kind="ghost" label={t("common.cancel")} onPress={() => setChoice(null)} testID="review-cancel" />
          </View>
        ) : null}
      </Sheet>
    </Section>
  );
}

/** The adjustments the bilans decided for a week, with their origin and their undo (Progrès › Ma semaine). */
export function AdjustmentsCard({ list, title, today, onUndo, busy = false }: { list: ReviewRecord[]; title: string; today: string; onUndo: (week: string) => Promise<boolean> | boolean; busy?: boolean }) {
  useLocale();
  if (!list.length) return null;
  return (
    <Section title={title}>
      {list.map((rv) => {
        const what = describeAction(rv.action, rv.observation?.slot?.sport);
        const scope = rv.action.kind === "move" && rv.action.scope === "type" ? t("progress.review.typeChangedFrom", { date: dayLong(rv.applied?.from || "") }) : t("progress.journal.weekOf", { date: dayLong(rv.target) });
        return (
          <Card key={rv.week} tone="flat" style={{ gap: space.s2 }} testID={`adjustment-${rv.week}`}>
            <T variant="bodyStrong">{what}</T>
            <T variant="small" tone="muted">{t("progress.review.chosenAt", { scope, date: dayLong(rv.week) })}</T>
            {WeekPlan.addDays(rv.target, 6) >= today ? <Button small kind="ghost" label={t("common.cancel")} disabled={busy} onPress={async () => { await onUndo(rv.week); }} testID={`adjustment-undo-${rv.week}`} /> : null}
          </Card>
        );
      })}
    </Section>
  );
}
