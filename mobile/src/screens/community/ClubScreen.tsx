/* The page of a club: its week as a total, its announcements, what it does together, its trophies. A member never sees another one here,
   not even their name: numbers only, and no total below three members (the server keeps it). */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { useLayoutEffect } from "react";
import { Share, View } from "react-native";
import { ClubReportButton } from "../../components/PlayerSafety";
import { Screen } from "../../components/Screen";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { IconButton } from "../../ui/Button";
import { Lac } from "../../ui/Lac";
import { Block, Empty, ListRow, Progress, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, Txt } from "../../ui/Txt";
import { RefugeClub } from "../commune/Profil";
import { ClubAgendaBlock, ClubMatchBlock, ClubSeasonBlock, rdvCode, useAgendaInvite } from "./ClubTogether";
import { Failed, Mark } from "./parts";
import { useClubs, useFlagsState } from "./reads";
import { spent } from "./Team";
import { longDay } from "./words";

type Props = NativeStackScreenProps<RootParams, "Club">;

export function ClubScreen({ route, navigation }: Props) {
  useLocale();
  const owner = useOwner();
  const clubs = useClubs(owner), flags = useFlagsState(owner);
  const c = clubs.list.find((x) => x.id === route.params.id) ?? null;
  const rdv = useAgendaInvite(owner, rdvCode(route.params.rdv) || null);
  const name = c?.name ?? t("community.clubs.club"), reported = c && c.role !== "admin" ? c.id : null;
  useLayoutEffect(() => {
    navigation.setOptions({ title: name, headerRight: () => (reported ? <SpaceProvider space="cercle"><ClubReportButton clubId={reported} name={name} testID={`club-report-${reported}`} /></SpaceProvider> : null) });
  }, [navigation, name, reported]);
  return (
    <Screen padded={false} space="cercle" refreshing={false} onRefresh={() => { void clubs.refetch(); }}>
      <View style={styles.page}>
        {c ? <Page key={`${owner}-${c.id}`} c={c} owner={owner} invited={rdv.club === c.id ? rdv.slot : null} />
          : clubs.failed || flags.failed ? <Failed text={t("community.clubs.error")} onRetry={() => { void (flags.failed ? flags : clubs).refetch(); }} />
          : clubs.loading || flags.loading ? <Skeleton rows={4} />
          : <Empty image={<Lac />} sentence={t("community.clubs.gone")} action={t("community.clubs.title")} onAction={() => navigation.navigate("Tabs", { screen: "Community", params: { vue: "clubs" } })} />}
      </View>
    </Screen>
  );
}

function Page({ c, owner, invited }: { c: api.Club; owner: string; invited: Parameters<typeof ClubAgendaBlock>[0]["invited"] }) {
  const admin = c.role === "admin", news = c.announcements ?? [], trophies = c.trophies ?? [];
  return (
    <View style={styles.sections} testID={`club-page-${c.id}`}>
      <View style={styles.lines}>
        <Txt as="secondary">{[t("community.clubs.members", { count: c.members }), admin ? t("community.team.owner") : ""].filter(Boolean).join(", ")}</Txt>
        {c.description ? <Txt>{c.description}</Txt> : null}
      </View>
      {admin && c.code ? (
        <View style={styles.code}>
          <View style={styles.grow}><Txt as="secondary">{t("community.clubs.inviteCode")}</Txt><Txt as="figureRow" selectable testID={`club-code-${c.id}`}>{c.code}</Txt></View>
          <IconButton icon="share" label={t("community.clubs.share")} onPress={() => { Share.share({ message: t("community.clubs.shareText", { name: c.name, code: c.code! }) }).catch(() => {}); }} testID={`club-share-${c.id}`} />
        </View>
      ) : null}
      <RefugeClub owner={owner} club={c.id} />
      <ClubWeek owner={owner} club={c.id} />
      <Section title={t("community.clubs.news")}>
        {news.length ? <View>{news.map((a, i) => (
          <View key={a.id} style={[styles.said, i < news.length - 1 && styles.line]} testID={`club-news-${a.id}`}>
            <View style={styles.told}><Txt as="secondary">{longDay(a.at)}</Txt><Txt selectable>{a.body}</Txt></View>
            {admin ? null : <ClubReportButton clubId={c.id} announcementId={a.id} name={c.name} testID={`club-report-${a.id}`} />}
          </View>
        ))}</View> : <Txt>{t("community.clubs.noNews")}</Txt>}
      </Section>
      <ClubAgendaBlock owner={owner} club={c.id} invited={invited} />
      <ClubSeasonBlock owner={owner} club={c.id} />
      <ClubMatchBlock owner={owner} club={c.id} />
      {trophies.length ? <Section title={t("community.clubs.trophies")}><View>{trophies.map((x, i) => <ListRow key={x.id} visual={<Mark icon="trophy" />} title={x.title} detail={[longDay(x.on), x.note].filter(Boolean).join(". ")} last={i === trophies.length - 1} />)}</View></Section> : null}
    </View>
  );
}

/** The common goal of the week: a total and a number of active members, never a name or a share. */
function ClubWeek({ owner, club }: { owner: string; club: string }) {
  const w = useQuery({ queryKey: ["club-week", owner, club], queryFn: () => api.fetchClubWeek(owner, club).catch(() => null), staleTime: 60_000 }).data;
  if (!w) return null;
  const goal = Number(w.goal) || 0, hidden = w.minutes === null || w.minutes === undefined || w.active === null || w.active === undefined;
  return (
    <View testID={`club-week-${club}`}>
      <Block>
        <Txt>{t("community.clubs.week")}</Txt>
        {hidden ? <Txt as="secondary">{t("community.clubs.weekHidden")}</Txt> : (
          <>
            <Figure value={spent(w.minutes!)} size="big" />
            {goal ? <Progress value={w.minutes!} max={goal} label={t("community.clubs.weekBar")} tone="space" /> : null}
            <Txt as="secondary" style={styles.under}>{[goal ? t("community.challenge.goal", { value: spent(goal) }) : "", t("community.clubs.active", { count: w.active! })].filter(Boolean).join(", ")}</Txt>
          </>
        )}
      </Block>
    </View>
  );
}

const styles = feuille(() => ({
  page: { paddingHorizontal: layout.margin, paddingTop: 8 },
  sections: { gap: 24 },
  lines: { gap: 8 },
  under: { marginTop: 8 },
  code: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1 },
  said: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 12 },
  told: { flex: 1, gap: 4 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
}));
