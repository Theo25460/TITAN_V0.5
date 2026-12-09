/* AUD-23: « Quêtes et événements » on Android — the weekly and monthly quests (claim a keepsake), the common quest of the week,
   the season and the world goal (join on purpose). Every rule stays on the server: this screen reads, explains and asks. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ProgressBar } from "../../components/Progress";
import { Screen } from "../../components/Screen";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, PeriodicQuests, Sports, type QuestView } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useServerFlags } from "../../data/flags";
import { formatDate, t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { colors, space } from "../../theme/tokens";

export const eventsKey = (owner: string) => ["events", owner] as const;

const shortDate = (d: string) => formatDate(new Date(`${d.slice(0, 10)}T12:00:00`), { day: "numeric", month: "short" });

/** FF-05: the common quest, the season and the world goal each sit behind their server flag (screens.commonquest, screens.seasons,
    screens.worldgoal), closed by default as on the website (quete-commune.js, saison.js, objectif-mondial.js). A closed one is read as
    absent by every screen that uses the events (this one, the QG teaser, what a session also counted for). */
export function useEvents() {
  const owner = useOwner();
  const on = useServerFlags();
  const common = on("screens.commonquest");
  const season = on("screens.seasons");
  const goal = on("screens.worldgoal");
  const select = useCallback(
    (d: api.EventsState): api.EventsState => ({ ...d, common: common ? d.common : null, season: season ? d.season : null, goal: goal ? d.goal : null }),
    [common, season, goal],
  );
  return useQuery({ queryKey: eventsKey(owner), queryFn: () => api.fetchEvents(owner), staleTime: 60_000, select });
}

/** Questions answered by the screen, in order: what can I claim now, what can I join, how far are we together. */
export function EventsScreen() {
  useLocale();
  const owner = useOwner();
  const q = useEvents();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const act = useMutation({
    mutationFn: async ({ fn }: { fn: () => Promise<unknown>; ok: string }) => {
      if (!online) throw new Error(t("community.events.offline"));
      return fn();
    },
    onSuccess: (_r, v) => {
      toast({ kind: "ok", title: v.ok });
      qc.invalidateQueries({ queryKey: eventsKey(owner) });
    },
    onError: (e) => toast({ kind: "err", title: t("community.common.actionFailed"), message: errorMessage(e) }),
  });

  if (q.isLoading && !q.data) return <Screen><LoadingCards /></Screen>;
  if (!q.data) return <Screen><ErrorState error={q.error} onRetry={() => q.refetch()} /></Screen>;
  const { quests, common, season, goal, cadence, titles } = q.data;
  const heldWeeks = cadence ? [cadence.current, cadence.previous].filter((w) => w.held && !w.claimed) : [];
  const label = (s: string) => Sports.label(s);
  const views = [quests?.week, quests?.month].map((x) => PeriodicQuests.describe(x, { sportLabel: label })).filter((x): x is QuestView => !!x);
  const busy = act.isPending;
  const nothing = !views.length && !common && !season?.current && !goal && !heldWeeks.length;

  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      <T tone="muted">{t("community.events.intro")}</T>
      {nothing ? <EmptyState icon="flag" title={t("community.events.emptyTitle")} text={t("community.events.emptyText")} /> : null}

      {heldWeeks.map((w) => (
        <Card key={w.week} tone="amber" style={{ gap: space.s2 }} testID={`held-${w.week}`}>
          <T variant="eyebrow" tone="amber">{w.week === cadence!.current.week ? t("community.events.weekHeld") : t("community.events.lastWeekHeld")}</T>
          <T variant="h3">{t("community.events.heldDays", { days: w.days, goal: w.target })}</T>
          <T variant="small">{t("community.events.heldWorth", { reward: w.reward })}</T>
          <Button label={t("community.events.claimCredits", { reward: w.reward })} loading={busy} onPress={() => act.mutate({ fn: () => api.cadenceClaim(owner, w.week), ok: t("community.events.creditsToast", { reward: w.reward }) })} testID={`claim-held-${w.week}`} />
        </Card>
      ))}
      {views.map((v) => (
        <Card key={v.scope} tone={v.state === "ready" ? "accent" : undefined} style={{ gap: space.s2 }} testID={`quest-${v.scope}`}>
          <T variant="eyebrow" tone="accent">{v.scopeLabel}</T>
          <T variant="h3">{v.title}</T>
          <T variant="small">{v.text}</T>
          {v.focus.length ? <T variant="caption" tone="faint">{t("community.events.yourSports", { sports: v.focus.join(", ") })}</T> : null}
          <ProgressBar value={v.target ? v.value / v.target : 0} accessibilityLabel={v.scopeLabel} />
          <T variant="caption" tone="muted">{Format.number(v.value)} / {Format.number(v.target)} {v.target > 1 ? v.unit[1] : v.unit[0]}</T>
          {v.state === "ready" ? (
            <Button label={t("community.events.claimKeepsake")} loading={busy} onPress={() => act.mutate({ fn: () => api.questClaim(owner, v.scope), ok: t("community.events.keepsakeAdded") })} testID={`claim-${v.scope}`} />
          ) : v.state === "claimed" ? (
            <T variant="caption" tone="accent">{t("community.events.keepsakeClaimed")}</T>
          ) : null}
        </Card>
      ))}
      {quests ? <T variant="caption" tone="faint">{t("community.events.keepsakes", { weeks: t("common.weeks", { count: quests.souvenirs.weeks }), months: t("community.events.months", { count: quests.souvenirs.months }) })}</T> : null}

      {common ? (
        <Card style={{ gap: space.s2 }} testID="common-quest">
          <T variant="eyebrow" tone="amber">{t("community.events.commonUntil", { date: shortDate(common.endsAt) })}</T>
          <T variant="h3">{common.title}</T>
          {common.detail ? <T variant="small">{common.detail}</T> : null}
          <ProgressBar value={common.minutes / Math.max(1, common.target)} color={colors.am} accessibilityLabel={t("community.events.commonLabel")} />
          <T variant="caption" tone="muted">{common.joined ? t("community.events.commonStatsMine", { minutes: Format.number(common.minutes), goal: Format.number(common.target), participants: t("community.common.participants", { count: common.members }), mine: Format.number(common.mine) }) : t("community.events.commonStats", { minutes: Format.number(common.minutes), goal: Format.number(common.target), participants: t("community.common.participants", { count: common.members }) })}</T>
          {common.state === "done" ? <T variant="caption" tone="amber">{t("community.events.commonDone")}</T> : null}
          {common.state !== "closed" ? (
            <Button small kind={common.joined ? "ghost" : "secondary"} label={common.joined ? t("community.events.commonLeave") : t("community.events.commonJoin")} loading={busy} onPress={() => act.mutate({ fn: () => api.commonQuestJoin(owner, common.id, !common.joined), ok: common.joined ? t("community.events.commonLeft") : t("community.events.commonJoined") })} testID="join-common" />
          ) : null}
        </Card>
      ) : null}

      {season?.current ? (
        <Card style={{ gap: space.s2 }} testID="season">
          <T variant="eyebrow" tone="accent">{t("community.events.season", { start: shortDate(season.current.startsOn), end: shortDate(season.current.endsOn) })}</T>
          <T variant="h3">{season.current.name}</T>
          {season.current.rules ? <T variant="small">{season.current.rules}</T> : null}
          <T variant="caption" tone="muted">
            {season.current.joined
              ? t("community.events.seasonStatsMine", { participants: t("community.common.participants", { count: season.current.participants }), minutes: Format.number(season.current.myMinutes), days: t("community.events.activeDays", { count: season.current.myDays }) })
              : t("community.common.participants", { count: season.current.participants })}
          </T>
          <Button small kind={season.current.joined ? "ghost" : "secondary"} label={season.current.joined ? t("community.events.seasonLeave") : t("community.events.seasonJoin")} loading={busy} onPress={() => act.mutate({ fn: () => api.seasonJoin(owner, season.current!.id, !season.current!.joined), ok: season.current!.joined ? t("community.events.seasonLeft") : t("community.events.seasonJoined") })} testID="join-season" />
        </Card>
      ) : null}

      {goal ? (
        <Card style={{ gap: space.s2 }} testID="world-goal">
          <T variant="eyebrow" tone="accent">{t("community.events.goalUntil", { date: shortDate(goal.endsOn) })}</T>
          <T variant="h3">{goal.title}</T>
          {goal.detail ? <T variant="small">{goal.detail}</T> : null}
          <View style={{ gap: 6 }}>
            {goal.levels.map((lvl, i) => (
              <View key={lvl} style={{ gap: 2 }}>
                <T variant="caption" tone={goal.minutes >= lvl ? "accent" : "muted"}>{goal.minutes >= lvl ? t("community.events.tierReached", { n: i + 1, minutes: Format.number(lvl) }) : t("community.events.tier", { n: i + 1, minutes: Format.number(lvl) })}</T>
                <ProgressBar value={goal.minutes / lvl} height={5} accessibilityLabel={t("community.events.tierLabel", { n: i + 1 })} />
              </View>
            ))}
          </View>
          <T variant="caption" tone="muted">{goal.joined ? t("community.events.goalStatsMine", { minutes: Format.number(goal.minutes), participants: t("community.common.participants", { count: goal.members }), mine: Format.number(goal.mine) }) : t("community.events.goalStats", { minutes: Format.number(goal.minutes), participants: t("community.common.participants", { count: goal.members }) })}</T>
          {goal.state !== "closed" ? (
            <Button small kind={goal.joined ? "ghost" : "secondary"} label={goal.joined ? t("community.events.goalLeave") : t("community.events.goalJoin")} loading={busy} onPress={() => act.mutate({ fn: () => api.worldGoalJoin(owner, goal.id, !goal.joined), ok: goal.joined ? t("community.events.goalLeft") : t("community.events.goalJoined") })} testID="join-goal" />
          ) : null}
        </Card>
      ) : null}
      {/* AUD-45: the archive of collective adventures lived — titles that are never issued again. */}
      {titles.length ? (
        <Card style={{ gap: space.s2 }} testID="expedition-archive">
          <T variant="eyebrow" tone="amber">{t("community.events.archive", { n: titles.length })}</T>
          {titles.map((x) => (
            <View key={x.id} style={{ gap: 2 }}>
              <T variant="bodyStrong">{t("community.events.quotedTitle", { title: x.title })}</T>
              <T variant="caption" tone="muted">{t("community.events.endedOn", { expedition: x.expedition, date: shortDate(x.ended_at) })}</T>
            </View>
          ))}
          <T variant="caption" tone="faint">{t("community.events.archiveNote")}</T>
        </Card>
      ) : null}
    </Screen>
  );
}

/** The one thing worth knowing about events right now, or null. E4.1 (REPO-B1-19): the QG shows either this teaser or its plain
    « Événements » door, never both. */
export function useEventsTeaser(): { line: string; tone: "amber" | "accent" | undefined } | null {
  useLocale();
  const q = useEvents();
  const d = q.data;
  if (!d) return null;
  const views = [d.quests?.week, d.quests?.month].map((x) => PeriodicQuests.describe(x)).filter((x): x is QuestView => !!x);
  const ready = views.find((v) => v.state === "ready");
  const held = d.cadence ? [d.cadence.current, d.cadence.previous].find((w) => w.held && !w.claimed) : undefined;
  const open = views.find((v) => v.state === "open");
  const line = held
    ? t("community.events.teaserHeld", { reward: held.reward })
    : ready
    ? t("community.events.teaserReady", { scope: ready.scopeLabel })
    : open
      ? `${open.title} · ${Format.number(open.value)}/${Format.number(open.target)}`
      : d.common && !d.common.joined && d.common.state === "open"
        ? t("community.events.teaserCommon", { title: d.common.title })
        : d.season?.current && !d.season.current.joined
          ? t("community.events.teaserSeason", { name: d.season.current.name })
          : null;
  return line ? { line, tone: held ? "amber" : ready ? "accent" : undefined } : null;
}

/** Compact entry for the QG and Community. */
export function EventsTeaser({ onPress }: { onPress: () => void }) {
  const teaser = useEventsTeaser();
  if (!teaser) return null;
  return (
    <Card onPress={onPress} tone={teaser.tone} accessibilityLabel={t("community.events.teaserLabel", { line: teaser.line })} testID="events-teaser">
      <T variant="eyebrow" tone="accent">{t("community.events.title")}</T>
      <T variant="bodyStrong">{teaser.line}</T>
    </Card>
  );
}
