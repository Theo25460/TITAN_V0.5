import { AdBanner } from "../../components/AdBanner";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { RefreshControl, ScrollView, SectionList, View } from "react-native";
import { Chip } from "../../components/Chip";
import { CoverageNote } from "../../components/CoverageNote";
import { OfflineBanner } from "../../components/OfflineBanner";
import { SessionRow } from "../../components/SessionRow";
import { EmptyState, ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { Format, Progress, Sports } from "../../core";
import { recordHolders } from "../../core/moment";
import type { TrainingLog } from "../../core/types";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useLogs } from "../../data/hooks";
import { matchBadge } from "../../lib/matchBadge";
import { useOnline } from "../../lib/network";
import { formatDate, t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider, spaceOfRoute } from "../../theme/space";
import { colors, space } from "../../theme/tokens";

/** Full journal, virtualised (thousands of sessions stay fluid), grouped by month, filterable by sport. */
export function JournalScreen({ navigation, route }: NativeStackScreenProps<RootParams, "Journal">) {
  const q = useLogs();
  const locale = useLocale();
  const [sport, setSport] = useState<string | null>(route.params?.sport ?? null);
  const [showArchived, setShowArchived] = useState(route.params?.archived === true);
  const source = showArchived ? q.archived : q.logs;
  const weekStart = route.params?.weekStart;
  // The same counted sessions as the weekly recap (V1.6.3 matrix, shared with the website).
  const periodLogs = useMemo(() => {
    if (weekStart == null) return source;
    return Progress.weekLogs(q.active, new Date(weekStart));
  }, [weekStart, source, q.active]);
  const sports = useMemo(() => {
    const count = new Map<string, number>();
    for (const l of periodLogs) count.set(l.sport, (count.get(l.sport) || 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1]).map(([s]) => s);
  }, [periodLogs]);
  // A record badge follows the records view: counted sessions only, never a refused or archived one (V1.6.3 matrix).
  const holders = useMemo(() => recordHolders(q.active), [q.active]);
  // V162-06: the account's recent links, read once for the list (same call and same rule as the website journal). The key starts
  // like MatchCard's, so a decision taken on a session sheet refreshes the badges too.
  const owner = useOwner();
  const online = useOnline();
  const matches = useQuery({ queryKey: ["session-matches", owner, "recent"], queryFn: () => api.sessionMatches(owner), enabled: !!owner && online, staleTime: 120_000 });
  const matchRows = Array.isArray(matches.data) ? matches.data : null;
  const sections = useMemo(() => {
    // V1.6.6: each date parsed once (a sort of 10 000 sessions parsed two dates per comparison, about 280 000 parses).
    const list = periodLogs.filter((l) => !sport || l.sport === sport).map((l) => [Date.parse(l.date), l] as const).sort((a, b) => (b[0] || 0) - (a[0] || 0)).map((e) => e[1]);
    const groups = new Map<string, TrainingLog[]>();
    for (const l of list) {
      const key = Number.isFinite(Date.parse(l.date)) ? formatDate(l.date, { month: "long", year: "numeric" }) : t("progress.journal.unknownDate");
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key)!.push(l);
    }
    return [...groups.entries()].map(([title, data]) => ({ title, data, minutes: data.reduce((n, l) => n + (Number(l.details?.duration || l.details?.val2) || (l.unit === "min" ? Number(l.val) : 0)), 0) }));
  }, [periodLogs, sport, locale]); // eslint-disable-line react-hooks/exhaustive-deps

  // B2 SIM-10: the filters in force, each removable on its own (the week, the sport, the archives), and all at once from two.
  // The screen stays mounted in the stack, so a session opened and closed brings back these filters and the scroll position.
  const shown = sections.reduce((n, s) => n + s.data.length, 0);
  const active: { key: string; label: string; clear: () => void }[] = [];
  if (weekStart != null) active.push({ key: "week", label: t("progress.journal.clearWeek", { date: Format.longDate(new Date(weekStart).toISOString()) }), clear: () => navigation.setParams({ weekStart: undefined }) });
  if (sport) active.push({ key: "sport", label: t("progress.journal.clearSport", { sport: Sports.label(sport) }), clear: () => setSport(null) });
  if (showArchived && weekStart == null) active.push({ key: "archives", label: t("progress.journal.clearArchives"), clear: () => { setShowArchived(false); setSport(null); } });
  const clearAll = () => { if (weekStart != null) navigation.setParams({ weekStart: undefined }); setSport(null); setShowArchived(false); };

  // This screen is a virtualised list, not a <Screen>: it names its space itself (Progrès), so chips, buttons and links are azure.
  const theme = spaceOfRoute(route.name);
  if (q.isLoading && !q.data) return <SpaceProvider space={theme}><View style={{ flex: 1, backgroundColor: colors.bg, padding: space.s4 }}><LoadingCards /></View></SpaceProvider>;
  if (q.error && !q.data) return <SpaceProvider space={theme}><View style={{ flex: 1, backgroundColor: colors.bg, padding: space.s4 }}><ErrorState error={q.error} onRetry={() => q.refetch()} /></View></SpaceProvider>;

  return (
    <SpaceProvider space={theme}>
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <OfflineBanner />
      <SectionList
        sections={sections}
        keyExtractor={(l) => l.id}
        stickySectionHeadersEnabled
        initialNumToRender={14}
        windowSize={9}
        contentContainerStyle={{ padding: space.s4, paddingBottom: space.s9, gap: space.s2 }}
        refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} colors={[theme.accent]} progressBackgroundColor={colors.bg3} />}
        ListHeaderComponent={
          <View style={{ gap: space.s3, marginBottom: space.s2 }}>
            {/* V1.6.6: what this phone holds, offline or while the history arrives; a partial copy never reads as complete. */}
            {!showArchived ? <CoverageNote coverage={q.coverage} loading={q.isFetching} /> : null}
            {weekStart != null ? (
              <View style={{ gap: space.s2 }}>
                <T variant="title">{t("progress.journal.weekOf", { date: Format.longDate(new Date(weekStart).toISOString()) })}</T>
                <Chip label={t("progress.journal.seeAll")} onPress={() => navigation.setParams({ weekStart: undefined })} />
              </View>
            ) : null}
            {/* The chips slide to the screen edge (a bleed of the page margin), not into a cut at the margin. */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.s4 }} contentContainerStyle={{ gap: 6, paddingHorizontal: space.s4 }}>
              <Chip label={t("progress.journal.allSports")} selected={!sport} onPress={() => setSport(null)} />
              {sports.map((s) => (
                <Chip key={s} label={Sports.label(s)} selected={sport === s} onPress={() => setSport(sport === s ? null : s)} />
              ))}
            </ScrollView>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {weekStart == null ? <Chip label={t("progress.journal.tabJournal", { count: q.logs.length })} selected={!showArchived} onPress={() => { setShowArchived(false); setSport(null); }} /> : null}
              {weekStart == null ? <Chip label={t("progress.journal.tabArchives", { count: q.archived.length })} icon="archive" selected={showArchived} onPress={() => { setShowArchived(true); setSport(null); }} /> : null}
              <Chip label={t("progress.journal.routes")} icon="route" onPress={() => navigation.navigate("Routes")} testID="journal-routes" />
            </View>
            {active.length ? (
              <View style={{ gap: space.s2 }} testID="journal-active-filters">
                <T variant="caption" tone="faint">
                  {`${t("progress.journal.activeFilters", { count: active.length })} · ${t("progress.journal.shownSessions", { count: shown })}`}
                </T>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {active.map((f) => <Chip key={f.key} label={f.label} icon="close" onPress={f.clear} testID={`journal-clear-${f.key}`} wrap />)}
                  {active.length > 1 ? <Chip label={t("progress.journal.clearAll")} onPress={clearAll} testID="journal-clear-all" wrap /> : null}
                </View>
              </View>
            ) : null}
            <AdBanner placement="journal" />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={{ backgroundColor: colors.bg, paddingVertical: space.s2, flexDirection: "row", justifyContent: "space-between" }}>
            <T variant="eyebrow">{section.title}</T>
            <T variant="caption" tone="faint">
              {t("common.sessions", { count: section.data.length })}
              {section.minutes ? ` · ${Format.duration(section.minutes)}` : ""}
            </T>
          </View>
        )}
        renderItem={({ item }) => (
          <View style={{ marginBottom: space.s2 }}>
            <SessionRow log={item} record={holders.has(item.id)} match={matchBadge(item.id, matchRows)} onPress={() => navigation.navigate("SessionDetail", { id: item.id })} />
          </View>
        )}
        ListEmptyComponent={
          showArchived ? (
            <EmptyState icon="archive" title={t("progress.journal.emptyArchived")} />
          ) : (
            <EmptyState brand={!sport} icon="journal" title={sport ? t("progress.journal.emptySport") : t("progress.journal.empty")} text={t("progress.journal.emptyText")} action={t("progress.shared.recordSession")} onAction={() => navigation.navigate("Tabs", { screen: "Record" })} />
          )
        }
      />
    </View>
    </SpaceProvider>
  );
}
