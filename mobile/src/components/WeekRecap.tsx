/* La semaine en cours et la précédente, en chiffres, puis la cadence tenue. Venues de Progrès telles quelles (L3) : leur refonte est en L4. */
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { View } from "react-native";
import { Codex, Format, Progress, Sports, type Recap, type WeekChapter } from "../core";
import { Program, type ProgramWeek } from "../core/program";
import { useOwner } from "../data/auth";
import { useAdventure, useGoals, useLogs, usePrefs } from "../data/hooks";
import { formatDate, getLocale, rich, t, useLocale } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { localWorld } from "../lib/adventureAccess";
import { recordLabel } from "../lib/recordBook";
import { navigateHref } from "../navigation/href";
import { colors, space } from "../theme/tokens";
import { Button } from "./Button";
import { CadenceNotches } from "./Cadence";
import { Card } from "./Card";
import { Icon } from "./Icon";
import { ProgramGrid } from "./ProgramGrid";
import { ProgressBar } from "./Progress";
import { Section, Stat, StatRow } from "./Section";
import { T } from "./Text";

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

/* C2 — the next step of the week chapter, rebuilt from its link. French keeps the module's own words. */
const NEXT_KEYS: Record<string, MessageKey> = { "/prevoir": "progress.main.nextCadence", "/journal": "progress.main.nextJournal", "/training": "progress.shared.recordSession" };
const nextLabel = (next: { label: string; href: string }) => (getLocale() === "fr" || !NEXT_KEYS[next.href] ? next.label : t(NEXT_KEYS[next.href]));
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

export function WeekRecap() {
  useLocale();
  const navigation = useNavigation();
  const owner = useOwner();
  const { active: journal } = useLogs();
  const goals = useGoals();
  const adventure = useAdventure();
  const prefs = usePrefs();
  const now = new Date();
  // V1.6.3 matrix: the counted set (not archived, not held, flagged or refused; a session still waiting to be sent counts, as on the website).
  const current = useMemo(() => Progress.recap(journal, { now, goals: goals.data ?? [], current: true }), [journal, goals.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const last = useMemo(() => Progress.recap(journal, { now, goals: goals.data ?? [] }), [journal, goals.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const cadence = useMemo(() => Progress.cadence(journal, { target: prefs.weeklyGoalSessions, pauses: prefs.cadencePauses }), [journal, prefs]);
  const chapter = Progress.weekChapter(journal, { now, owner: owner ?? undefined, adventure: adventure.data, paused: cadence.currentPaused });
  const before = Progress.weekChapter(journal, { now, start: last.from, owner: owner ?? undefined, adventure: adventure.data });
  if (!journal.length && !cadence.currentPaused && !chapter.story && !before.story) return null;
  const card = (recap: Recap, one: WeekChapter, current: boolean) => (
    <RecapCard grid={Program.week(journal, { start: recap.from, maxRows: 5 })} recap={recap} onJournal={() => navigation.navigate("Journal", { weekStart: recap.from.getTime() })} title={t(current ? "progress.main.thisWeek" : "progress.main.lastWeek")} current={current}
      chapter={one} km={kmBySport(journal, recap.from.getTime(), recap.to.getTime())} paused={current && cadence.currentPaused} local={owner?.startsWith("guest_")} onNext={() => navigateHref(navigation, one.next.href)} />
  );
  return (
    <Section title={t("progress.main.weekSection")}>
      {card(current, chapter, true)}
      {card(last, before, false)}
      <Card tone="flat" style={{ gap: 6 }} testID="cadence-held">
        <T variant="bodyStrong">{t("progress.main.cadence", { held: cadence.held, window: cadence.window })}</T>
        <T variant="small">{t("progress.main.cadenceLifetime", { count: cadence.lifetimeHeld, days: t("progress.main.targetDays", { count: cadence.target }) })}</T>
        <CadenceNotches cadence={cadence} />
      </Card>
    </Section>
  );
}
