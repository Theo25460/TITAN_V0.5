/* V1.7.6 — Scénarios multisports on Android (Progrès › Ma semaine): the comparisons written on the website or here, read with the same
   figures (time per sport, free days, overlaps, milestones that move, the fields to fill, the past and the hypotheses), the chosen
   variant applied from an explicit Monday through a preview, the undo through a preview, and, for the week shown, the decision read
   again at the bilan. Rules and words: the shared module (src/core/web/block-scenario.js), the same as Séance › Prévoir on the website.
   Nothing is written before « Confirmer »; « Annuler » writes nothing; a session is never changed here. The drafts are edited on the
   website (the phone applies, undoes and makes a variant fit an availability). */
import { useState } from "react";
import { View } from "react-native";
import { BlockScenario, Sports, type Schedule, type ScenarioComparison, type ScenarioPreview } from "../core";
import type { TrainingLog } from "../core/types";
import { formatDate, t, useLocale } from "../i18n";
import { dayLongOf } from "../lib/weekPlan";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { Section } from "./Section";
import { Sheet } from "./Sheet";
import { T } from "./Text";

const label = (s: string) => Sports.label(s);
const at = (k: string) => new Date(`${k}T12:00:00`);
const dayShort = (k: string) => (k ? formatDate(at(k), { day: "numeric", month: "short" }) : "");
const dayLong = (k: string) => dayLongOf(k);
/* The comparison, the follow-up, the previews, the hypotheses and the rules come from the shared module (src/core/web/block-scenario.js)
   in French and are shown as written (C2 « texte métier Web »); the card's own words follow the app language. */
const words = { label, dayLong };
const ERRORS = (): Record<string, string> => ({
  SCENARIO_WEEK_STARTED: t("progress.block.errorStarted"),
  SCENARIO_ALREADY_APPLIED: t("progress.scenario.errorApplied"),
  SCENARIO_BASE_CHANGED: t("progress.scenario.errorBase"),
  SCENARIO_BLOCK_OVERLAP: t("progress.scenario.errorOverlap"),
  SCENARIO_CHANGED_SINCE: t("progress.scenario.errorChanged"),
  SCENARIO_UNDO_CLOSED: t("progress.scenario.errorUndoClosed"),
});
type Action = { kind: "apply"; id: string; variant: "a" | "b"; from: string } | { kind: "undo"; id: string };

export function ScenarioCard({ schedule, logs, today, zone, pauses, shownWeek, onSave, busy = false }: {
  schedule: Schedule;
  logs: TrainingLog[];
  today: string;
  zone: string | null;
  pauses: string[];
  shownWeek: string;
  onSave: (schedule: Schedule, ok: string, message?: string) => Promise<boolean> | boolean;
  busy?: boolean;
}) {
  useLocale();
  const [action, setAction] = useState<Action | null>(null);
  const opts = { today, zone, pauses, at: new Date().toISOString() };
  const list = BlockScenario.list(schedule);
  const comparisons: ScenarioComparison[] = [];
  for (const s of list) { try { comparisons.push(BlockScenario.compare(schedule, logs, s.id, opts)); } catch { /* a scenario the rules no longer read is skipped */ } }
  const follow = BlockScenario.followUp(schedule, logs, { ...opts, week: shownWeek });
  const fw = BlockScenario.describeFollowUp(follow, words);

  let result: { schedule: Schedule; preview: ScenarioPreview } | null = null;
  let error = "";
  if (action) {
    try {
      result = action.kind === "apply" ? BlockScenario.apply(schedule, logs, action.id, { variant: action.variant, from: action.from }, opts) : BlockScenario.undo(schedule, logs, action.id, opts);
    } catch (e) {
      error = ERRORS()[(e as Error).message] || t("progress.scenario.errorOther");
    }
  }
  const preview = result ? BlockScenario.describePreview(result.preview, words) : null;
  const confirm = async () => {
    if (!result || !action) return;
    const ok = await onSave(result.schedule, action.kind === "apply" ? t("progress.scenario.toastApplied") : t("progress.scenario.toastUndone"), action.kind === "apply" ? t("progress.scenario.toastAppliedText", { date: dayLong(result.preview.from) }) : t("progress.scenario.toastUndoneText", { date: dayLong(result.preview.from) }));
    if (ok) setAction(null);
  };
  const fit = async (id: string, variant: "a" | "b", week: number) => {
    let r;
    try { r = BlockScenario.fit(schedule, id, { variant, week }, opts); } catch { return; }
    await onSave(r.schedule, t("progress.scenario.toastFitted", { letter: BlockScenario.LETTER[variant] }), t("progress.scenario.toastFittedText"));
  };
  if (!comparisons.length && !fw) return null;
  const chipRow = { flexDirection: "row" as const, flexWrap: "wrap" as const, gap: 6 };
  const current = action ? comparisons.find((c) => c.id === action.id) : null;

  return (
    <Section title={t("progress.scenario.title")}>
      {fw && follow ? (
        <Card tone="flat" style={{ gap: 2 }} testID="scenario-followup">
          <T variant="eyebrow">{t("progress.scenario.chosen")}</T>
          <T variant="small" testID="scenario-followup-lead">{fw.lead}</T>
          <T variant="small" testID="scenario-followup-planned">{fw.planned}</T>
          <T variant="small" testID="scenario-followup-done">{fw.done}</T>
          <T variant="caption" tone="muted">{fw.result}</T>
        </Card>
      ) : null}
      {comparisons.map((c) => {
        const w = BlockScenario.describeComparison(c, words);
        const ap = c.applied;
        const live = !!ap && !ap.undone;
        const status = !ap ? t("progress.scenario.draft")
          : live ? t("progress.scenario.applied", { name: ap.name, at: dayLong(ap.at.slice(0, 10)), from: dayLong(ap.from) })
          : t("progress.scenario.appliedUndone", { name: ap.name, at: dayLong(ap.at.slice(0, 10)), undoneAt: dayLong(ap.undone!.at.slice(0, 10)), from: dayLong(ap.undone!.from) });
        const line = (name: string, x: { active: string; a: string; b: string; delta: string }, id: string) => (
          <View key={id} style={{ gap: 1 }} testID={`scenario-row-${id}`}>
            <T variant="small" tone="muted">{name}</T>
            <T variant="small">{t("progress.scenario.row", { active: x.active, a: x.a, b: x.b, delta: x.delta })}</T>
          </View>
        );
        return (
          <Card key={c.id} tone="flat" style={{ gap: space.s2 }} testID={`scenario-${c.id}`}>
            <T variant="h3">{c.title}</T>
            <T variant="small" testID="scenario-status">{status}</T>
            <T variant="caption" tone="muted">{w.planned}</T>
            <T variant="small">A · {w.names.a}</T>
            <T variant="small">B · {w.names.b}</T>
            {w.sports.map((r) => line(r.label, r, r.sport))}
            {line(t("progress.scenario.plannedTime"), w.total, "total")}
            {line(t("progress.scenario.freeDays"), w.free, "free")}
            {line(t("progress.scenario.overlaps"), { active: String(c.conflicts.active), a: String(c.conflicts.a), b: String(c.conflicts.b), delta: c.conflicts.b === c.conflicts.a ? "=" : `${c.conflicts.b > c.conflicts.a ? "+" : "−"}${Math.abs(c.conflicts.b - c.conflicts.a)}` }, "conflicts")}
            <T variant="eyebrow">{t("progress.scenario.weekByWeek")}</T>
            {w.weeks.map((x, i) => (
              <View key={x.week} style={{ gap: 1 }} testID={`scenario-week-${i}`}>
                <T variant="small">{x.title}{x.availability ? ` · ${x.availability}` : ""}</T>
                <T variant="caption" tone="muted">{t("progress.scenario.active", { value: x.active })}</T>
                <T variant="caption">A : {x.a}</T>
                <T variant="caption">B : {x.b}</T>
                {!live && c.availability[i].days ? (
                  <View style={chipRow}>
                    {BlockScenario.KEYS.filter((k) => c.plans[k].conflicts.some((y) => y.week === x.week && y.kind !== "decision")).map((k) => <Chip key={k} label={t("progress.scenario.fit", { letter: BlockScenario.LETTER[k] })} onPress={() => fit(c.id, k, i)} testID={`scenario-fit-${k}-${i}`} />)}
                  </View>
                ) : null}
              </View>
            ))}
            <T variant="eyebrow">{t("progress.scenario.overlaps")}</T>
            {(["a", "b"] as const).map((k) => (
              <View key={k} style={{ gap: 1 }} testID={`scenario-conflicts-${k}`}>
                <T variant="small" tone="muted">{BlockScenario.LETTER[k]} · {w.names[k]}</T>
                {w.conflicts[k].length ? w.conflicts[k].map((x) => <T key={x} variant="caption">{x}</T>) : <T variant="caption" tone="faint">{t("progress.scenario.noOverlap")}</T>}
              </View>
            ))}
            {w.milestones.map((m) => <T key={m.id} variant="small" testID={`scenario-milestone-${m.id}`}>{t("progress.scenario.milestone", { title: m.title, active: m.active, a: m.a, b: m.b })}</T>)}
            {w.fields.map((x) => <T key={x} variant="small" tone="warn">{x}</T>)}
            <T variant="eyebrow">{w.observed.title}</T>
            {w.observed.lines.map((x) => <T key={x} variant="caption" tone="muted">{x}</T>)}
            <T variant="eyebrow">{t("progress.scenario.hypotheses")}</T>
            {c.hypotheses.map((x) => <T key={x} variant="caption" tone="faint">{x}</T>)}
            {live ? (
              <Button kind="secondary" label={t("progress.scenario.undo")} disabled={busy} onPress={() => setAction({ kind: "undo", id: c.id })} testID="scenario-undo" />
            ) : (
              <View style={{ gap: space.s2 }}>
                {BlockScenario.KEYS.map((k) => <Button key={k} kind="secondary" label={t("progress.scenario.apply", { letter: BlockScenario.LETTER[k], name: w.names[k] })} disabled={busy} onPress={() => setAction({ kind: "apply", id: c.id, variant: k, from: c.weeks.find((m) => m >= c.open) || c.weeks[0] })} testID={`scenario-apply-${k}`} />)}
              </View>
            )}
            <T variant="caption" tone="faint">{BlockScenario.RULES.draft} {BlockScenario.RULES.undo}</T>
          </Card>
        );
      })}
      <Sheet visible={!!action} onClose={() => setAction(null)} title={action?.kind === "undo" ? t("progress.scenario.undo") : t("progress.scenario.applyTitle")}>
        {action && current ? (
          <View style={{ gap: space.s3 }} testID="scenario-sheet">
            {action.kind === "apply" ? (
              <>
                <T variant="eyebrow">{t("progress.scenario.fromMonday")}</T>
                <View style={chipRow}>{current.weeks.filter((m) => m >= current.open).map((m) => <Chip key={m} label={dayShort(m)} selected={m === action.from} onPress={() => setAction({ ...action, from: m })} testID={`scenario-from-${m}`} />)}</View>
              </>
            ) : null}
            <T variant="eyebrow">{t("progress.review.preview")}</T>
            {preview ? (
              <View style={{ gap: 2 }} testID="scenario-preview">
                {preview.lines.map((x, i) => <T key={`${i}${x}`} variant="small">{x}</T>)}
                {preview.notes.map((x) => <T key={x} variant="small" tone="muted">{x}</T>)}
                <T variant="small" testID="scenario-where">{preview.where}</T>
              </View>
            ) : error ? <T variant="small" tone="warn" testID="scenario-error">{error}</T> : null}
            <Button label={action.kind === "undo" ? t("progress.scenario.undo") : t("common.confirm")} disabled={busy || !result} onPress={confirm} testID="scenario-confirm" />
            <Button kind="ghost" label={t("progress.scenario.closeNoChange")} onPress={() => setAction(null)} testID="scenario-cancel" />
          </View>
        ) : null}
      </Sheet>
    </Section>
  );
}
