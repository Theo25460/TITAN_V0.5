/* V1.7.2 — Planifié et réalisé on Android: the week as planned on its Monday, the changes and the result, each occurrence with its
   state and the session tied to it (its real measures, read from the journal; it opens its own sheet), the sessions outside the plan,
   and the athlete's explicit decisions: tie a session, « none of these », move, replace, skip, cancel. Rules and words: the shared
   module (src/core/web/week-plan.js), the same as Séance › Prévoir and Progrès › Semaine on the website. */
import { useState } from "react";
import { View } from "react-native";
import { Format, Progress, Sports, WeekPlan, type WeekDecision, type WeekOccurrence, type WeekPlanView } from "../core";
import type { TrainingLog } from "../core/types";
import { formatDate, getLocale, t, useLocale } from "../i18n";
import { dayLongOf, dayName } from "../lib/weekPlan";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Tap } from "./Pressable";
import { Section } from "./Section";
import { Sheet } from "./Sheet";
import { T } from "./Text";

const label = (s: string) => Sports.label(s);
const at = (k: string) => new Date(`${k}T12:00:00`);
const dayShort = (k: string) => formatDate(at(k), { weekday: "short", day: "numeric" });
const dayLong = (k: string) => dayLongOf(k);

/* C2 — the words of the week (src/core/web/week-plan.js describe and summarize): French keeps the module's sentences unchanged;
   English and German rebuild them from the occurrence's status, gap, decision and counts. */
type Words = { plan: string; status: string; notice: string | null };
// i18n-dynamic: "progress.plan.notice."
export function describeOccurrence(o: WeekOccurrence): Words {
  if (getLocale() === "fr") return WeekPlan.describe(o, { label });
  const day = (k: string) => dayName(WeekPlan.dayIndex(k));
  const plan = t("progress.plan.planName", { sport: label(o.planned.sport), day: day(o.planned.day) });
  const notice = o.notice ? t(`progress.plan.notice.${o.notice}`) : null;
  let status: string;
  if (o.status === "done") {
    const how = o.link?.how === "manual" ? t("progress.plan.linkedByYou") : t("progress.plan.linkedAuto");
    status = o.gap === "replaced" ? t("progress.plan.doneReplaced", { sport: label(o.actual?.sport ?? ""), day: day(o.actual?.day ?? ""), how })
      : o.gap === "moved" ? t("progress.plan.doneMoved", { day: day(o.actual?.day ?? ""), how }) : t("progress.plan.done", { how });
  } else if (o.status === "skipped") status = t("progress.plan.skipped");
  else if (o.status === "ask") status = o.otherSport ? t("progress.plan.askOther") : t("progress.plan.ask", { count: o.candidates.length });
  else if (o.status === "paused") status = t("progress.plan.paused");
  else if (o.status === "missed") status = o.decision?.kind === "move" ? t("progress.plan.missedMoved", { day: day(o.effective.day) }) : o.decision?.kind === "replace" ? t("progress.plan.missedReplaced", { sport: label(o.effective.sport) }) : t("progress.plan.missed");
  else {
    const when = o.status === "today" ? t("progress.plan.today") : day(o.effective.day);
    status = o.decision?.kind === "move" ? t("progress.plan.moved", { day: when }) : o.decision?.kind === "replace" ? t("progress.plan.replaced", { sport: label(o.effective.sport), day: when }) : o.status === "today" ? t("progress.plan.plannedToday") : t("progress.plan.upcoming");
  }
  return { plan, status, notice };
}

export function summarizeWeek(v: WeekPlanView): { start: string; changes: string; result: string } {
  if (getLocale() === "fr") return WeekPlan.summarize(v);
  const s = v.summary;
  if (!s.planned) return { start: t("progress.plan.nothingPlanned"), changes: "", result: s.extra ? t("progress.plan.extraOnly", { count: s.extra }) : "" };
  const start = v.reference.source === "reconstructed" ? t("progress.plan.startRebuilt", { count: s.planned }) : t("progress.plan.start", { count: s.planned });
  const ch = [s.moved && t("progress.review.movedCount", { count: s.moved }), s.replaced && t("progress.review.replacedCount", { count: s.replaced }), s.skipped && t("progress.review.skippedCount", { count: s.skipped })].filter(Boolean);
  const changes = ch.length ? t("progress.plan.changes", { list: ch.join(", ") }) : t("progress.plan.noChanges");
  const parts = [t("progress.plan.doneOf", { done: s.done, planned: s.planned })];
  if (s.missed) parts.push(t("progress.review.missedCount", { count: s.missed }));
  if (s.toDecide) parts.push(t("progress.plan.toDecide", { count: s.toDecide }));
  if (s.upcoming) parts.push(t("progress.plan.upcomingCount", { count: s.upcoming }));
  if (s.extra) parts.push(t("progress.plan.extraCount", { count: s.extra }));
  const result = v.paused ? t("progress.plan.resultPaused", { parts: parts.join(", "), gaps: s.gaps }) : t("progress.plan.result", { parts: parts.join(", "), gaps: s.gaps });
  return { start, changes, result };
}
const ruleGap = () => (getLocale() === "fr" ? WeekPlan.RULES.gap : t("progress.plan.ruleGap"));

/** The session's own measures (the journal's values, never the plan's). */
export function measures(log: TrainingLog | undefined): string {
  if (!log) return "";
  const parts: string[] = [];
  const m = Progress.minutesOf(log);
  if (m?.minutes && !m.estimated) parts.push(Format.duration(m.minutes));
  if (log.unit === "km" && Number(log.val) > 0) parts.push(Format.distance(Number(log.val)));
  const d = (log.details ?? {}) as Record<string, unknown>;
  const elev = Number(d.elevation ?? d.elevationGain);
  if (elev > 0) parts.push(`D+ ${Math.round(elev)} m`);
  if (log.syncStatus === "pending") parts.push(t("progress.review.pending"));
  return parts.join(" · ");
}

/** partial (E4.1, V172-09): the week is older than what this phone holds (partial copy, V1.6.6): its « réalisé » may be incomplete. */
export function WeekPlanCard({ view, logs, onDecide, onOpen, busy = false, title, partial = false }: {
  view: WeekPlanView;
  logs: TrainingLog[];
  onDecide: (occurrence: string, decision: WeekDecision, done: string) => Promise<boolean> | boolean;
  onOpen: (log: TrainingLog) => void;
  busy?: boolean;
  title?: string;
  partial?: boolean;
}) {
  useLocale();
  const [open, setOpen] = useState<WeekOccurrence | null>(null);
  const byId = (id: string) => logs.find((l) => WeekPlan.sessionId(l) === id);
  const line = (id: string) => {
    const l = byId(id);
    if (!l) return "";
    const m = measures(l);
    return `${label(l.sport)} · ${dayShort(WeekPlan.sessionDay(l) ?? "")}${m ? ` · ${m}` : ""}`;
  };
  const b = summarizeWeek(view);
  if (!view.summary.planned && !view.extra.length) return null;
  const extra = view.extra.filter((e) => !e.ask);

  const decide = async (decision: WeekDecision, done: string) => {
    if (!open) return;
    const ok = await onDecide(open.id, decision, done);
    if (ok) setOpen(null);
  };
  const days = Array.from({ length: 7 }, (_, i) => WeekPlan.addDays(view.week, i));
  const recent = open ? [...new Set([open.planned.sport, ...logs.slice(0, 60).map((l) => l.sport), ...Sports.POPULAR])].filter((s) => Sports.conf(s)).slice(0, 10) : [];
  const free = open ? view.extra.map((e) => e.id).filter((x) => !open.candidates.includes(x)) : [];
  const w = open ? describeOccurrence(open) : null;

  return (
    <Section title={title ?? t("progress.plan.title")}>
      <Card tone="flat" style={{ gap: space.s2 }} testID={`week-plan-${view.week}`}>
        <T variant="small" testID="week-plan-start">{b.start}</T>
        {b.changes ? <T variant="small" testID="week-plan-changes">{b.changes}</T> : null}
        <T variant="bodyStrong" testID="week-plan-result">{b.result}</T>
        {partial ? <T variant="small" tone="warn" testID="week-plan-partial">{t("progress.plan.partial")}</T> : null}
        {view.occurrences.map((o) => {
          const d = describeOccurrence(o);
          const planned = `${label(o.planned.sport)} · ${dayShort(o.planned.day)}${o.planned.minutes ? ` · ${Format.duration(o.planned.minutes)}` : ""}`;
          const tied = o.link ? byId(o.link.session) : undefined;
          return (
            <View key={o.id} style={{ gap: 2, paddingVertical: space.s2 }} testID={`occurrence-${o.id}`} accessibilityLabel={`${planned}. ${d.status}`}>
              <T variant="bodyStrong">{planned}</T>
              <T variant="small" tone={o.status === "ask" || o.notice ? "warn" : "muted"} testID={`occurrence-status-${o.id}`}>{d.status}</T>
              {tied ? (
                <Tap onPress={() => onOpen(tied)} accessibilityRole="link" accessibilityLabel={t("progress.review.openSource", { item: line(o.link!.session) })} style={{ minHeight: 44, justifyContent: "center" }} testID={`occurrence-session-${o.id}`}>
                  <T variant="small" tone="default">{line(o.link!.session)}</T>
                </Tap>
              ) : null}
              {d.notice ? <T variant="caption" tone="warn">{d.notice}</T> : null}
              <Button small kind={o.status === "ask" ? "primary" : "ghost"} label={o.status === "ask" ? t("progress.plan.choose") : t("progress.plan.adjust")} disabled={busy} onPress={() => setOpen(o)} testID={`occurrence-act-${o.id}`} accessibilityHint={planned} />
            </View>
          );
        })}
        {extra.length ? <T variant="eyebrow">{t("progress.plan.offPlan")}</T> : null}
        {extra.map((e) => {
          const l = byId(e.id);
          return l ? (
            <Tap key={e.id} onPress={() => onOpen(l)} accessibilityRole="link" style={{ minHeight: 44, justifyContent: "center" }} testID={`extra-${e.id}`}>
              <T variant="small" tone="default">{line(e.id)}</T>
            </Tap>
          ) : null;
        })}
        <T variant="caption" tone="faint">
          {view.reference.source === "reconstructed" ? t("progress.plan.referenceRebuilt") : t("progress.plan.reference", { date: dayLong(view.week) })} {ruleGap()} {t("progress.plan.measuresNote")}
        </T>
      </Card>
      <Sheet visible={!!open} onClose={() => setOpen(null)} title={w?.plan}>
        {open && w ? (
          <View style={{ gap: space.s3 }} testID="week-plan-sheet">
            <T variant="small">{w.status}</T>
            {w.notice ? <T variant="small" tone="warn">{w.notice}</T> : null}
            {open.candidates.length ? <T variant="bodyStrong">{t("progress.plan.whichSession", { plan: w.plan })}</T> : null}
            {open.candidates.map((c) => (
              <Button key={c} kind="secondary" label={t("progress.plan.thisOne", { item: line(c) })} disabled={busy} onPress={() => decide({ kind: "link", session: c }, t("progress.plan.toastLinked"))} testID={`link-${c}`} />
            ))}
            {open.candidates.length ? <Button kind="ghost" label={t("progress.plan.noneOfThese")} disabled={busy} onPress={() => decide({ kind: "none" }, t("progress.plan.toastNone"))} testID="link-none" /> : null}
            {free.length ? <T variant="eyebrow">{t("progress.plan.linkOther")}</T> : null}
            {free.map((c) => (
              <Button key={c} kind="ghost" small label={line(c)} disabled={busy} onPress={() => decide({ kind: "link", session: c }, t("progress.plan.toastLinked"))} testID={`link-${c}`} />
            ))}
            <T variant="eyebrow">{t("progress.review.moveOther")}</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {days.map((d) => <Chip key={d} label={dayShort(d)} selected={d === open.effective.day} onPress={busy ? undefined : () => decide({ kind: "move", day: d }, t("progress.plan.toastMoved", { date: dayLong(d) }))} testID={`move-${d}`} />)}
            </View>
            <T variant="eyebrow">{t("progress.plan.replaceWith")}</T>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {recent.map((s) => <Chip key={s} label={label(s)} selected={s === open.effective.sport} onPress={busy ? undefined : () => decide({ kind: "replace", sport: s, day: open.effective.day }, t("progress.plan.toastReplaced", { sport: label(s) }))} testID={`replace-${s}`} />)}
            </View>
            {open.decision?.kind !== "skip" ? <Button kind="secondary" label={t("progress.plan.skip")} disabled={busy} onPress={() => decide({ kind: "skip" }, t("progress.plan.toastSkipped"))} testID="skip" /> : null}
            {open.decision ? <Button kind="ghost" label={t("progress.plan.reset")} disabled={busy} onPress={() => decide({ kind: "reset" }, t("progress.plan.toastReset"))} testID="reset" /> : null}
          </View>
        ) : null}
      </Sheet>
    </Section>
  );
}
