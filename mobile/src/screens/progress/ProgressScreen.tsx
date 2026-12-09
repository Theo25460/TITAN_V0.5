import { AdBanner } from "../../components/AdBanner";
import { localWorld } from "../../lib/adventureAccess";
import { DisciplinesCard, PeriodsCard } from "../../components/ProgressionCards";
import { DisciplineAnalysisCard } from "../../components/DisciplineAnalysisCard";
import { dayName, deviceZone, todayKey } from "../../lib/weekPlan";
import { recordLabel } from "../../lib/recordBook";
import { formatDate, getLocale, rich, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { BarChart } from "../../components/Charts";
import { Icon, type IconName } from "../../components/Icon";
import { ProgressBar } from "../../components/Progress";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Section, Stat, StatRow } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { SelfComparisonCard } from "../../components/MemoryCard";
import { YearSquares } from "../../components/HabitCards";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { Codex, Format, Progress, Questions, Sports, Training, TrainingBlock, type Recap, type Schedule, type WeekChapter } from "../../core";
import { useOwner } from "../../data/auth";
import { useAdventure, useGoals, useLogs, usePrefs } from "../../data/hooks";
import { navigateHref } from "../../navigation/href";
import { Program, type ProgramWeek } from "../../core/program";
import { ProgramGrid } from "../../components/ProgramGrid";
import { FieldFigure, SpaceField } from "../../components/SpaceField";
import { colors, spaces, familyColors, space } from "../../theme/tokens";
import { SportQuestions } from "./Questions";

type View_ = "week" | "trends" | "mastery";

type Km = { sport: string; label: string; km: number };
/** Kilometres per sport over a period, largest first. A run and a ride are both "km" but not the same effort: when several sports
    contribute, the total is labelled as such and each sport's own distance is listed, so nobody reads 60 km as 60 km of running. */
export function kmBySport(logs: { sport: string; unit?: string | null; val?: number | string | null; date: string }[], from: number, to: number): Km[] {
  const out = new Map<string, number>();
  for (const l of logs) {
    const t = new Date(l.date).getTime();
    const km = Number(l.val);
    if (l.unit !== "km" || !(km > 0) || t < from || t >= to) continue;
    out.set(l.sport, (out.get(l.sport) ?? 0) + km);
  }
  return [...out.entries()].map(([sport, km]) => ({ sport, label: Sports.label(sport), km: Math.round(km * 10) / 10 })).sort((a, b) => b.km - a.km);
}
const kmLabel = (km: Km[]) => (km.length > 1 ? t("progress.main.kmAllSports") : t("progress.main.km"));
function KmDetail({ km }: { km: Km[] }) {
  if (km.length < 2) return null;
  return (
    <T variant="caption" tone="muted" testID="km-detail">
      {t("progress.main.kmDetail", { list: km.map((k) => `${k.label} ${Format.distance(k.km)}`).join(" · ") })}
    </T>
  );
}

const links = (): { icon: IconName; label: string; route: "Journal" | "Records" | "Goals" | "Plan" | "Steps" | "Career" }[] => [
  { icon: "crown", label: t("progress.main.linkCareer"), route: "Career" },
  { icon: "journal", label: t("progress.main.linkJournal"), route: "Journal" },
  { icon: "trophy", label: t("progress.main.linkRecords"), route: "Records" },
  { icon: "target", label: t("progress.main.linkGoals"), route: "Goals" },
  { icon: "run", label: t("progress.main.linkSteps"), route: "Steps" },
  { icon: "calendar", label: t("progress.main.linkPlan"), route: "Plan" },
];

/* C2 — words of the shared module (src/core/web/progress.js) rebuilt from their ids: the next step of the week chapter (by its link),
   the mastery levels (by level), the time of day and the most active day of the DNA. French keeps the module's own words. */
const NEXT_KEYS: Record<string, MessageKey> = { "/prevoir": "progress.main.nextCadence", "/journal": "progress.main.nextJournal", "/training": "progress.shared.recordSession" };
const nextLabel = (next: { label: string; href: string }) => (getLocale() === "fr" || !NEXT_KEYS[next.href] ? next.label : t(NEXT_KEYS[next.href]));
// i18n-dynamic: "progress.mastery.level."
export const masteryName = (level: number, fr: string) => (getLocale() === "fr" || level < 1 || level > 10 ? fr : t(`progress.mastery.level.${level}` as MessageKey));
const FR_DAYS = ["lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];
const SLOTS: Record<string, MessageKey> = { matin: "progress.dna.morning", midi: "progress.dna.midday", "après-midi": "progress.dna.afternoon", soir: "progress.dna.evening" };
function dnaSentence(dna: { timeOfDay: string | null; favoriteDay: string | null; first: string | null }): string {
  const fr = getLocale() === "fr";
  // An unknown slot (a value newer than the app) is said in French only; English and German leave it out rather than mix languages.
  const slot = dna.timeOfDay ? (SLOTS[dna.timeOfDay] ? t(SLOTS[dna.timeOfDay]) : fr ? `Tu t’entraînes surtout le ${dna.timeOfDay}` : null) : null;
  const day = dna.favoriteDay ? t("progress.dna.favoriteDay", { day: fr || !FR_DAYS.includes(dna.favoriteDay) ? dna.favoriteDay : dayName(FR_DAYS.indexOf(dna.favoriteDay)) }) : null;
  const parts = [slot, day].filter(Boolean).join(", ");
  // French keeps the module's lower-case start when only the day is known; English and German start the sentence with a capital.
  const text = fr ? parts : parts.charAt(0).toUpperCase() + parts.slice(1);
  return `${text}${dna.first ? `. ${t("progress.dna.first", { date: Format.longDate(dna.first) })}` : "."}`;
}

function RecapCard({ recap, title, current = false, chapter, km, paused = false, local = false, grid, onNext, onJournal }: { recap: Recap; title: string; current?: boolean; chapter: WeekChapter; km: Km[]; paused?: boolean; local?: boolean; grid?: ProgramWeek; onNext: () => void; onJournal: () => void }) {
  const w = recap.week;
  const { comparison, story } = chapter;
  const world = story && Codex.worlds.find((item) => item.id === story.world);
  const sessions = local ? t("progress.recap.sessionsLocal", { count: chapter.sessions }) : t("progress.recap.sessionsConfirmed", { count: chapter.sessions });
  return (
    <Card tone="plain" style={{ gap: space.s3, paddingBottom: space.s4 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <T variant="title">{title}</T>
        <T variant="caption" tone="faint">
          {formatDate(recap.from, { day: "numeric", month: "short" })} – {formatDate(recap.to, { day: "numeric", month: "short" })}
        </T>
      </View>
      {grid ? <ProgramGrid grid={grid} /> : null}
      {paused ? <T variant="bodyStrong">{t("progress.recap.paused")}</T> : null}
      <T variant="small">{chapter.sessions ? `${sessions} · ${t("progress.recap.activeDays", { count: chapter.activeDays })}.` : local ? t("progress.recap.noneLocal") : t("progress.recap.noneConfirmed")}</T>
      {comparison ? <T variant="small">{t(comparison.partial ? "progress.recap.comparisonPartial" : "progress.recap.comparison", { sport: Sports.label(comparison.sport), minutes: Format.duration(comparison.minutes), previous: Format.duration(comparison.previousMinutes) })}</T> : null}
      {story && world ? <T variant="small" tone="accent">{t("progress.recap.chapter", { chapter: story.chapter, world: localWorld(world).name })}</T> : null}
      {!recap.empty ? (
        <>
          <StatRow flat>
            <Stat label={t("progress.main.practice")} value={Format.duration(w.minutes)} sub={w.estimatedMinutes ? t("progress.recap.estimated", { minutes: Format.duration(w.estimatedMinutes) }) : undefined} />
            {w.distance ? <Stat label={kmLabel(km)} value={Format.distance(w.distance)} /> : <Stat label={t("progress.recap.effortMinutes")} value={String(w.effortMinutes)} />}
            <Stat label={t("progress.recap.xp")} value={Format.number(w.xp)} tone="accent" />
          </StatRow>
          <KmDetail km={km} />
          {recap.topSport ? (
            <T variant="small">
              {rich("progress.recap.topSport", { sport: <T variant="small" tone="default">{Sports.label(recap.topSport.sport)}</T>, minutes: Format.duration(recap.topSport.minutes), sessions: t("common.sessions", { count: recap.topSport.sessions }) })}
            </T>
          ) : null}
          {recap.records.length ? (
            <View style={{ gap: 4 }}>
              {recap.records.slice(0, 3).map((r) => (
                <View key={r.id} style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                  <Icon name="trophy" size={16} color={colors.am} />
                  <T variant="small" tone="default" style={{ flex: 1 }}>
                    {recordLabel(r)} · {typeof r.value === "number" ? Format.recordValue(r.unit, r.value) : r.value} ({Sports.label(r.sport)})
                  </T>
                </View>
              ))}
            </View>
          ) : null}
          {recap.goals.map((g) => (
            <View key={g.goal.id} style={{ gap: 4 }}>
              <T variant="caption" tone="muted">
                {g.goal.title}
                {g.completedThisWeek ? ` · ${t("progress.recap.goalReached")}` : ""}
              </T>
              <ProgressBar value={g.ratio} color={g.complete ? colors.ok : colors.cy} height={6} accessibilityLabel={g.goal.title} />
            </View>
          ))}
        </>
      ) : null}
      {!recap.empty ? <Button small kind="secondary" icon="journal" testID={current ? "progress-current-journal" : "progress-last-journal"} label={t("progress.recap.seeWeek")} onPress={onJournal} /> : null}
      <Button small kind="secondary" label={nextLabel(chapter.next)} onPress={onNext} />
    </Card>
  );
}

export function ProgressScreen() {
  const navigation = useNavigation();
  useLocale();
  const owner = useOwner();
  const q = useLogs();
  const goals = useGoals();
  const adventure = useAdventure();
  const prefs = usePrefs();
  const [view, setView] = useState<View_>("week");
  const [range, setRange] = useState<"26" | "52">("26");
  const { active } = q;
  const now = new Date();
  // V1.7.5: the journal with its archives (the shared module keeps them out of every value and says how many), and the blocks.
  const analysisLogs = useMemo(() => { const seen = new Set<string>(); return [...(q.logs ?? []), ...(q.archived ?? [])].filter((l) => (seen.has(String(l.id)) ? false : (seen.add(String(l.id)), true))); }, [q.logs, q.archived]);
  const analysisBlocks = useMemo(() => { try { return TrainingBlock.list((prefs.schedule ?? {}) as Schedule, analysisLogs, { today: todayKey(), zone: deviceZone() }).filter((b) => b.state !== "removed").map((b) => ({ id: b.id, title: b.title, start: b.start, end: b.end })); } catch { return []; } }, [prefs.schedule, analysisLogs]);

  // V1.6.3 matrix: the counted set (not archived, not held, flagged or refused; a session still waiting to be sent counts, as on the
  // website), the same for the weekly recap, the day grid, the km per sport and the 30-day figures below.
  const journal = active;
  const current = useMemo(() => Progress.recap(journal, { now, goals: goals.data ?? [], current: true }), [journal, goals.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useMemo(() => Progress.recap(journal, { now, goals: goals.data ?? [] }), [journal, goals.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const series = useMemo(() => view === "trends" ? Questions.weeklySeries(active, { weeks: Number(range) }) : [], [active, range, view]);
  const month = useMemo(() => Training.summarize(active, 30), [active]);
  const kmCurrent = useMemo(() => kmBySport(journal, current.from.getTime(), current.to.getTime()), [journal, current]);
  const kmLast = useMemo(() => kmBySport(journal, last.from.getTime(), last.to.getTime()), [journal, last]);
  const kmMonth = useMemo(() => kmBySport(active, Date.now() - 30 * 86_400_000, Date.now() + 86_400_000), [active]);
  const dna = useMemo(() => view === "mastery" ? Progress.dna(active) : null, [active, view]);
  const gridCurrent = useMemo(() => Program.week(journal, { start: current.from, maxRows: 5 }), [journal, current.from]);
  const gridLast = useMemo(() => Program.week(journal, { start: last.from, maxRows: 5 }), [journal, last.from]);
  const span = useMemo(() => view === "trends" ? Program.span(active, { weeks: 12, maxRows: 6 }) : null, [active, view]);
  const mastery = useMemo(() => view === "mastery" ? Progress.mastery(active) : [], [active, view]);
  const cadence = useMemo(() => Progress.cadence(active, { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses }), [active, prefs]);
  const chapter = Progress.weekChapter(journal, { now, owner: owner ?? undefined, adventure: adventure.data, paused: cadence.currentPaused });
  const previousChapter = Progress.weekChapter(journal, { now, start: last.from, owner: owner ?? undefined, adventure: adventure.data });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Screen tab padded={false} refreshing={q.isRefetching} onRefresh={() => { q.refetch(); goals.refetch(); }}>
        {/* The azure field: the last thirty days in three figures, read before anything is opened. */}
        <SpaceField id="progres" title={t("progress.main.title")} testID="progress-field">
          {active.length ? (
            <View style={{ gap: space.s1 }}>
              <View style={{ flexDirection: "row", gap: space.s4 }}>
                <FieldFigure id="progres" value={String(month.sessions)} label={t("progress.main.sessionsWord", { count: month.sessions })} />
                <FieldFigure id="progres" value={Format.duration(month.minutes)} label={t("progress.main.practice")} />
                <FieldFigure id="progres" value={String(month.buckets.filter((b) => b.sessions > 0).length)} label={t("progress.main.activeDays")} />
              </View>
              <T variant="caption" color={spaces.progres.ink} style={{ opacity: 0.78 }}>{t("progress.main.last30")}</T>
            </View>
          ) : null}
        </SpaceField>
        <View style={styles.body}>
        <View style={styles.links}>
          {links().map((l) => (
            <Tap key={l.route} onPress={() => navigation.navigate(l.route)} accessibilityLabel={l.label} style={styles.link}>
              <Icon name={l.icon} size={22} color={colors.azur} />
              <T variant="caption" tone="default" numberOfLines={2}>
                {l.label}
              </T>
            </Tap>
          ))}
        </View>
        <Segmented
          value={view}
          onChange={setView}
          options={[
            { value: "week", label: t("progress.main.viewWeek") },
            { value: "trends", label: t("progress.main.viewTrends") },
            { value: "mastery", label: t("progress.main.viewMastery") },
          ]}
          accessibilityLabel={t("progress.main.viewA11y")}
        />
        {q.isLoading && !q.data ? (
          <LoadingCards />
        ) : q.error && !q.data ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !active.length && (view !== "week" || (!cadence.currentPaused && !chapter.story && !previousChapter.story)) ? (
          <EmptyState brand icon="chart" title={t("progress.main.emptyTitle")} text={t("progress.main.emptyText")} action={t("progress.shared.recordSession")} onAction={() => navigation.navigate("Tabs", { screen: "Record" })} />
        ) : view === "week" ? (
          <>
            <Section title={t("progress.main.weekSection")}>
              <RecapCard grid={gridCurrent} recap={current} onJournal={() => navigation.navigate("Journal", { weekStart: current.from.getTime() })} title={t("progress.main.thisWeek")} current chapter={chapter} km={kmCurrent} paused={cadence.currentPaused} local={owner?.startsWith("guest_")} onNext={() => navigateHref(navigation, chapter.next.href)} />
              <RecapCard grid={gridLast} recap={last} onJournal={() => navigation.navigate("Journal", { weekStart: last.from.getTime() })} title={t("progress.main.lastWeek")} chapter={previousChapter} km={kmLast} local={owner?.startsWith("guest_")} onNext={() => navigateHref(navigation, previousChapter.next.href)} />
            </Section>
            <Card tone="flat" style={{ gap: 6 }}>
              <T variant="bodyStrong">
                {t("progress.main.cadence", { held: cadence.held, window: cadence.window })}
              </T>
              <T variant="small">
                {t("progress.main.cadenceLifetime", { count: cadence.lifetimeHeld, days: t("progress.main.targetDays", { count: cadence.target }) })}
              </T>
            </Card>
          </>
        ) : view === "trends" ? (
          <>
            <Section title={t("progress.main.program12")}>
              {span ? <ProgramGrid grid={span} testID="progress-program" /> : null}
            </Section>
            <YearSquares logs={active} />
            <SelfComparisonCard logs={active} />
            <Section title={t("progress.main.questions")}>
              <SportQuestions logs={active} cadenceTarget={prefs.weeklyGoalSessions} pauses={prefs.cadencePauses} />
              <PeriodsCard logs={active} />
              <DisciplinesCard logs={active} />
            </Section>
            {/* V1.7.5: the three depth views of the website, side by side with a period, a training block or one session. */}
            <DisciplineAnalysisCard logs={analysisLogs} blocks={analysisBlocks} onOpen={(id) => navigation.navigate("SessionDetail", { id })} />
            <Section title={t("progress.main.longRun")}>
              <Card style={{ gap: space.s3 }}>
                <Segmented value={range} onChange={setRange} options={[{ value: "26", label: t("progress.main.months6") }, { value: "52", label: t("progress.main.year1") }]} accessibilityLabel={t("progress.main.period")} />
                <BarChart
                  data={series.map((w) => ({ label: w.current ? t("progress.main.weekShort") : formatDate(w.start, { day: "numeric", month: "numeric" }), detail: w.current ? t("progress.main.thisWeek") : t("progress.journal.weekOf", { date: formatDate(w.start, { day: "numeric", month: "long" }) }), value: w.minutes, highlight: w.current }))}
                  format={(v) => Format.duration(v)}
                  average
                  accessibilityLabel={t("progress.main.chartWeeks")}
                />
              </Card>
            </Section>
            <Section title={t("progress.main.days30")}>
              <Card style={{ gap: space.s3 }}>
                <StatRow flat>
                  <Stat label={t("progress.main.sessionsLabel")} value={String(month.sessions)} />
                  <Stat label={t("progress.main.practice")} value={Format.duration(month.minutes)} />
                  {month.distance ? <Stat label={kmLabel(kmMonth)} value={Format.distance(month.distance)} /> : null}
                </StatRow>
                {month.distance ? <KmDetail km={kmMonth} /> : null}
                <BarChart
                  data={Training.chartBuckets(month.buckets, 30).map((b) => ({ label: String(new Date(`${b.date}T12:00:00`).getDate()), detail: formatDate(new Date(`${b.date}T12:00:00`), { weekday: "long", day: "numeric", month: "long" }), value: b.minutes }))}
                  height={120}
                  format={(v) => Format.duration(v)}
                  accessibilityLabel={t("progress.main.chartDays")}
                />
                {month.measured < month.sessions ? <T variant="caption" tone="faint">{t("progress.main.unmeasured", { count: month.sessions - month.measured })}</T> : null}
              </Card>
            </Section>
          </>
        ) : dna ? (
          <>
            <Card tone="accent" style={{ gap: 8 }}>
              <T variant="eyebrow" tone="accent">
                TITAN DNA
              </T>
              <StatRow>
                <Stat label={t("progress.main.sessionsLabel")} value={Format.number(dna.sessions)} />
                <Stat label={t("progress.main.practice")} value={Format.hours(dna.minutes)} />
                <Stat label={t("progress.main.activeWeeks")} value={String(dna.activeWeeks)} />
              </StatRow>
              {dna.enough ? (
                <T variant="small">{dnaSentence(dna)}</T>
              ) : (
                <T variant="small">{t("progress.dna.notEnough")}</T>
              )}
            </Card>
            <AdBanner placement="stats" />
            <Section title={t("progress.mastery.title")}>
              <T variant="caption" tone="faint">
                {t("progress.mastery.note")}
              </T>
              {mastery.map((m) => (
                <Card key={m.sport} style={{ gap: 8 }} onPress={() => navigation.navigate("Journal", { sport: m.sport })} accessibilityLabel={t("progress.mastery.a11y", { sport: Sports.label(m.sport), level: m.level, name: masteryName(m.level, m.name) })}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: space.s3 }}>
                    <View style={[styles.lvl, { borderColor: familyColors[m.family] }]}>
                      <T variant="num">{m.level}</T>
                    </View>
                    <View style={{ flex: 1 }}>
                      <T variant="bodyStrong">{Sports.label(m.sport)}</T>
                      <T variant="caption" tone="faint">
                        {masteryName(m.level, m.name)} · {t("progress.mastery.hours", { hours: Format.number(m.hours, 1) })} · {t("common.weeks", { count: m.weeks })}
                      </T>
                    </View>
                  </View>
                  {m.next ? (
                    <>
                      <ProgressBar value={m.progress} color={familyColors[m.family]} height={6} accessibilityLabel={t("progress.mastery.toward", { name: masteryName(m.next.level, m.next.name) })} />
                      <T variant="caption" tone="faint">
                        {t("progress.mastery.next", { name: masteryName(m.next.level, m.next.name), hours: m.next.hours, weeks: m.next.weeks })}
                      </T>
                    </>
                  ) : (
                    <T variant="caption" tone="amber">
                      {t("progress.mastery.top")}
                    </T>
                  )}
                </Card>
              ))}
            </Section>
          </>
        ) : null}
        </View>
      </Screen>
    </View>
  );
}

const styles = StyleSheet.create({
  // Wraps to two rows on a narrow window or a large system font instead of cutting "Semaine type" to "Semaine ty…" (V12-24).
  body: { paddingHorizontal: space.s5, paddingTop: space.s4, gap: space.s5 },
  links: { flexDirection: "row", flexWrap: "wrap", columnGap: space.s3 },
  link: { flexGrow: 1, flexBasis: 96, flexDirection: "row", alignItems: "center", gap: space.s2, paddingVertical: space.s3, minHeight: 52, borderBottomWidth: 1, borderBottomColor: colors.line },
  lvl: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: "center", justifyContent: "center" },
});
