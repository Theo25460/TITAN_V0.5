import { useNavigation } from "@react-navigation/native";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Sheet } from "../../components/Sheet";
import { SportGrid, SportSearch } from "../../components/SportPicker";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, HistoryWindow, Sports, TrainingBlock, WeekPlan, WeekReview, type ReviewAction, type Schedule, type WeekDecision } from "../../core";
import { useLogs, usePrefs, useSavePrefs, type Prefs } from "../../data/hooks";
import { WeekPlanCard } from "../../components/WeekPlanCard";
import { AdjustmentsCard, WeekReviewCard, dayLong } from "../../components/WeekReviewCard";
import { TrainingBlockCard } from "../../components/TrainingBlockCard";
import { ScenarioCard } from "../../components/ScenarioCard";
import { WeekRecap } from "../../components/WeekRecap";
import { dayTitle, deviceZone, todayKey, useWeekPlan, useWeekReview } from "../../lib/weekPlan";
import { formatDate, t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { colors, radius, space, spaces } from "../../theme/tokens";

const DAY_KEYS = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
/** The schedule's day keys (never translated) with the day's name in the app language. */
const DAYS = (): [string, string][] => DAY_KEYS.map((key, i) => [key, dayTitle(i)]);

/** Weekly rhythm (cadence target, paused weeks) and planned week — the same preferences as the website QG/Prévoir.
    V1.7.2: the week as planned on its Monday, tied to the sessions really done, with the athlete's decisions (WeekPlanCard).
    V1.7.3: the bilan of the week shown and its adjustment for the week after (WeekReviewCard), and the adjustments acting on this
    week and the next one, with their origin and their undo (AdjustmentsCard).
    V1.7.4: the training block of the week shown, its milestones and the changes that reach that week, and the block actions through a
    preview (TrainingBlockCard) — the same schedule.blocks as Séance › Prévoir on the website. V1.7.6: the scenarios compared on the
    website, applied or undone here through a preview, and the decision read again for the week shown (ScenarioCard). */
export function PlanScreen() {
  const navigation = useNavigation();
  useLocale();
  const days = DAYS();
  const prefs = usePrefs();
  const { logs, coverage } = useLogs();
  const [weekBack, setWeekBack] = useState(0);
  const shownWeek = WeekPlan.addDays(WeekPlan.weekOf(todayKey()), -7 * weekBack);
  const view = useWeekPlan(shownWeek);
  const review = useWeekReview(shownWeek);
  const save = useSavePrefs();
  const toast = useToast();
  const online = useOnline();
  const [editing, setEditing] = useState<string | null>(null);
  const [minutes, setMinutes] = useState("");
  const thisWeek = Format.dateKey(Format.weekStart(new Date()));
  const paused = prefs.cadencePauses.includes(thisWeek);

  const persist = async (patch: Parameters<typeof save.mutateAsync>[0]["prefs"], ok: string, message?: string) => {
    try {
      const receipt = await save.mutateAsync({ prefs: patch });
      // E4.1 (V172-04): the planning had changed on another device; both were merged occurrence by occurrence (useSavePrefs).
      toast({ kind: "ok", title: ok, message: (receipt as { scheduleMerged?: boolean } | undefined)?.scheduleMerged ? t("progress.week.mergedOther") : message });
      return true;
    } catch (e) {
      toast({ kind: "err", title: t("progress.week.notSaved"), message: errorMessage(e) });
      return false;
    }
  };

  // V1.7.2: a decision on an occurrence of the week is a patch of the schedule; the session itself is never changed.
  const decide = (occurrence: string, decision: WeekDecision, done: string) => {
    let schedule: Schedule;
    try {
      schedule = WeekPlan.decide((prefs.schedule ?? {}) as Schedule, occurrence, decision, { today: todayKey() });
    } catch {
      toast({ kind: "err", title: t("progress.week.choiceFailed"), message: t("progress.week.choiceFailedMove") });
      return false;
    }
    return persist({ schedule: schedule as Prefs["schedule"] }, done);
  };

  // V1.7.3: the bilan's choice and its undo write the schedule (and the cadence pauses for a paused week) in one save.
  const applyReview = (week: string, action: ReviewAction) => {
    let r;
    try {
      r = WeekReview.apply((prefs.schedule ?? {}) as Schedule, logs, { week, today: todayKey(), zone: deviceZone(), pauses: prefs.cadencePauses }, action);
    } catch {
      toast({ kind: "err", title: t("progress.week.choiceFailed"), message: t("progress.week.choiceFailedWeek") });
      return false;
    }
    return persist({ schedule: r.schedule as Prefs["schedule"], cadencePauses: r.pauses }, t("progress.week.adjustSaved"), t("progress.week.adjustSavedText", { date: dayLong(r.review.target) }));
  };
  const undoReview = (week: string) => {
    let r;
    try {
      r = WeekReview.undo((prefs.schedule ?? {}) as Schedule, prefs.cadencePauses, { week, today: todayKey() });
    } catch {
      toast({ kind: "err", title: t("progress.week.undoFailed"), message: t("progress.week.undoFailedText") });
      return false;
    }
    return persist({ schedule: r.schedule as Prefs["schedule"], cadencePauses: r.pauses }, t("progress.week.undone"), r.kept.length ? t("progress.week.undoneKept") : t("progress.week.undoneBack"));
  };
  // V1.7.4: a block change is a patch of the schedule (schedule.blocks); the sessions are never changed.
  const blockOpts = { today: todayKey(), zone: deviceZone(), pauses: prefs.cadencePauses };
  const blocks = TrainingBlock.list((prefs.schedule ?? {}) as Schedule, logs, blockOpts);
  const blockContext = TrainingBlock.weekContext((prefs.schedule ?? {}) as Schedule, logs, { ...blockOpts, week: shownWeek });
  const saveBlock = (schedule: Schedule, ok: string, message?: string) => persist({ schedule: schedule as Prefs["schedule"] }, ok, message);
  const thisMonday = WeekPlan.weekOf(todayKey());
  const nextMonday = WeekPlan.addDays(thisMonday, 7);
  const adjustNow = WeekReview.adjustments((prefs.schedule ?? {}) as Schedule, { week: thisMonday, today: todayKey() });
  const adjustNext = WeekReview.adjustments((prefs.schedule ?? {}) as Schedule, { week: nextMonday, today: todayKey() });

  // V1.7.2: an edit made during a week applies from the next Monday (this week keeps its start); a first plan applies at once.
  function setDay(key: string, sport: string | null) {
    const old = (prefs.schedule || {})[key] || {};
    const m = Number(minutes.replace(",", "."));
    const today = todayKey();
    const r = WeekPlan.editType((prefs.schedule ?? {}) as Schedule, key, sport ? { sport, minutes: m > 0 ? m : null, note: old.note || "" } : null, { today });
    setEditing(null);
    const later = r.appliesFrom !== WeekPlan.weekOf(today);
    persist({ schedule: r.schedule as Prefs["schedule"] }, sport ? t("progress.week.dayPlanned") : t("progress.week.dayFreed"), later ? t("progress.week.appliesFrom", { date: formatDate(new Date(`${r.appliesFrom}T12:00:00`), { weekday: "long", day: "numeric", month: "long" }) }) : undefined);
  }

  return (
    <Screen>
      {!online ? <T variant="caption" tone="warn">{t("progress.week.offline")}</T> : null}
      <View style={styles.weekNav}>
        <Button small kind="ghost" icon="chevronLeft" label={t("progress.week.previous")} disabled={weekBack >= WeekPlan.MAX_WEEKS - 1} onPress={() => setWeekBack((n) => Math.min(WeekPlan.MAX_WEEKS - 1, n + 1))} testID="week-previous" />
        {weekBack ? <Button small kind="ghost" label={t("progress.main.thisWeek")} onPress={() => setWeekBack(0)} testID="week-current" /> : null}
        <Button small kind="ghost" icon="target" label={t("common.nav.goals")} onPress={() => navigation.navigate("Goals")} testID="plan-goals" />
      </View>
      <WeekPlanCard
        view={view}
        logs={logs}
        busy={!online || save.isPending}
        title={weekBack === 0 ? t("progress.week.planTitleNow") : t("progress.week.planTitle", { date: formatDate(new Date(`${shownWeek}T12:00:00`), { day: "numeric", month: "long" }) })}
        onDecide={decide}
        onOpen={(l) => navigation.navigate("SessionDetail", { id: l.id })}
        partial={!HistoryWindow.covers(coverage, Date.parse(`${shownWeek}T00:00:00`))}
      />
      <WeekReviewCard
        review={review}
        schedule={(prefs.schedule ?? {}) as Schedule}
        logs={logs}
        today={todayKey()}
        zone={deviceZone()}
        pauses={prefs.cadencePauses}
        busy={!online || save.isPending}
        title={weekBack === 0 ? t("progress.week.reviewTitleNow") : t("progress.week.reviewTitle")}
        onApply={applyReview}
        onUndo={undoReview}
        onOpen={(l) => navigation.navigate("SessionDetail", { id: l.id })}
      />
      <TrainingBlockCard
        blocks={blocks}
        context={blockContext}
        schedule={(prefs.schedule ?? {}) as Schedule}
        logs={logs}
        today={todayKey()}
        zone={deviceZone()}
        pauses={prefs.cadencePauses}
        shownWeek={shownWeek}
        busy={!online || save.isPending}
        onSave={saveBlock}
        onOpen={(l) => navigation.navigate("SessionDetail", { id: l.id })}
      />
      <ScenarioCard
        schedule={(prefs.schedule ?? {}) as Schedule}
        logs={logs}
        today={todayKey()}
        zone={deviceZone()}
        pauses={prefs.cadencePauses}
        shownWeek={shownWeek}
        busy={!online || save.isPending}
        onSave={saveBlock}
      />
      {weekBack === 0 ? <AdjustmentsCard list={adjustNow} title={t("progress.week.adjustNow")} today={todayKey()} busy={!online || save.isPending} onUndo={undoReview} /> : null}
      {weekBack === 0 ? <AdjustmentsCard list={adjustNext} title={t("progress.week.adjustNext")} today={todayKey()} busy={!online || save.isPending} onUndo={undoReview} /> : null}
      {weekBack === 0 ? <WeekRecap /> : null}
      <Section title={t("progress.week.cadence")}>
        <Card style={{ gap: space.s3 }}>
          <T>{t("progress.week.cadenceQ")}</T>
          <View style={styles.targets} accessibilityRole="radiogroup">
            {[1, 2, 3, 4, 5, 6, 7].map((n) => (
              <Tap key={n} disabled={!online || save.isPending} onPress={() => persist({ weeklyGoalSessions: n }, t("progress.week.cadenceSet", { count: n }))} accessibilityRole="radio" accessibilityState={{ checked: prefs.weeklyGoalSessions === n }} accessibilityLabel={t("progress.week.daysA11y", { count: n })} style={[styles.target, prefs.weeklyGoalSessions === n && styles.targetOn]}>
                <T variant="h3" color={prefs.weeklyGoalSessions === n ? spaces.progres.ink : colors.tx}>
                  {n}
                </T>
              </Tap>
            ))}
          </View>
        </Card>
        <Card tone="flat" style={{ gap: space.s2 }}>
          <T variant="bodyStrong">{paused ? t("progress.week.pausedTitle") : t("progress.week.pauseTitle")}</T>
          <T variant="small">{t("progress.week.pauseText")}</T>
          <Button small kind="secondary" label={paused ? t("progress.week.resume") : t("progress.week.pause")} disabled={!online || save.isPending} onPress={() => persist({ cadencePauses: paused ? prefs.cadencePauses.filter((p) => p !== thisWeek) : [...prefs.cadencePauses, thisWeek].slice(-52) }, paused ? t("progress.week.toastResumed") : t("progress.week.toastPaused"))} />
        </Card>
      </Section>
      <Section title={t("progress.week.typical")}>
        <T variant="small">{t("progress.week.typicalText")}</T>
        {days.map(([key, label]) => {
          const d = prefs.schedule?.[key];
          const sport = d?.sport && Sports.conf(d.sport) ? d.sport : null;
          return (
            <Card key={key} onPress={() => { setMinutes(d?.minutes ? String(d.minutes) : ""); setEditing(key); }} accessibilityLabel={t("progress.week.dayA11y", { day: label, plan: sport ? Sports.label(sport) : t("progress.week.rest") })} style={styles.day}>
              <T variant="bodyStrong" style={{ width: 92 }}>
                {label}
              </T>
              <T variant="small" tone={sport ? "default" : "faint"} style={{ flex: 1 }}>
                {sport ? `${Sports.label(sport)}${d?.minutes ? ` · ${Format.duration(d.minutes)}` : ""}` : t("progress.week.restOrFree")}
              </T>
            </Card>
          );
        })}
      </Section>
      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={days.find(([k]) => k === editing)?.[1]}>
        <Field label={t("progress.week.plannedDuration")} value={minutes} onChangeText={setMinutes} keyboardType="number-pad" />
        <SportSearch onPick={(s) => editing && setDay(editing, s)} />
        <SportGrid ids={[...new Set([...prefs.favoriteSports, ...Sports.POPULAR])].slice(0, 12)} onPick={(s) => editing && setDay(editing, s)} />
        <Chip label={t("progress.week.restThatDay")} icon="leaf" onPress={() => editing && setDay(editing, null)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  targets: { flexDirection: "row", gap: 6 },
  target: { flex: 1, height: 52, borderRadius: radius.r2, backgroundColor: colors.bg1, borderWidth: 1, borderColor: colors.line2, alignItems: "center", justifyContent: "center" },
  // The chosen cadence is a selection: the colour of the space (Progrès), not the cyan of progression.
  targetOn: { backgroundColor: spaces.progres.accent, borderColor: spaces.progres.accent },
  day: { flexDirection: "row", alignItems: "center", gap: space.s3, paddingVertical: space.s3 },
  weekNav: { flexDirection: "row", gap: space.s2, flexWrap: "wrap" },
});
