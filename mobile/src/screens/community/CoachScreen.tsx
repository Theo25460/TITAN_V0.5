/* Espace coach on the phone (L8, COA-05; B2 P0-4): the athletes this account follows, those who wait for an answer first, and the
   conversation of each one behind a touch. The places and the paused follows keep their rules (C2-09); what is decided on a large screen,
   suggesting a session, a code, a programme, opens the website. Offered only to an account with a Coach offer or that follows somebody. */
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Screen } from "../../components/Screen";
import { CoachFollowup } from "../../core/coachFollowup";
import { coachFollowup } from "../../data/api";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { getLocale, t, useLocale } from "../../i18n";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
import { useOnline } from "../../lib/network";
import { webUrl } from "../../lib/webHub";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { SearchField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { InsetContext, LARGE, Txt } from "../../ui/Txt";
import { VisuelSport } from "../planning/Commun";
import { AthleteSheet } from "./CoachAthlete";
import { Waiting, Words } from "./CoachParts";
import { type CoachLink, coachingKey, type CoachSnapshot, hasCoachSpace, linksOf, nameOf, pausedFollows, refresh, sportName, useFollows, useUnread } from "./coachReads";
import { Face, Failed } from "./parts";

type QueueRow = { id: string; link_id?: string; athlete_name?: string; title: string; sport: string; state: string; coach_next?: string };
type Queue = { owner: string; rows: QueueRow[]; paused?: number };
const forCoach = (CoachFollowup as unknown as { forCoach: (row: QueueRow) => { label: string; text: string; next: string; nextLabel: string } }).forCoach;
type Go = { navigate: (name: "CoachTalk" | "TitanPlus", params?: RootParams["CoachTalk"]) => void };

export const COACHING_URL = webUrl("/coaching");
export const COACH_OFFERS_URL = webUrl("/pour-les-coachs");
const SEARCH_FROM = 9, FREE = 3;

/** The places of the offer, in the website's words (js/app/coach-espace.js); a place the server did not give is not invented. */
export function placesLines(owner: string, s: CoachSnapshot): string[] {
  const n = linksOf(owner, s, "coach").length, places = Number(s.capacity), known = s.capacity != null && Number.isFinite(places) && places > 0;
  // Without a Coach offer: three free places. TITAN+ gives more, and TITAN+ is paid for.
  if (!s.plan) return known ? [t(places > FREE ? "coach.places.simples" : "coach.places.gratuites", { count: n, de: places })] : [];
  const over = Number(s.seatsUsed) - places;
  return [
    ...(known ? [t("coach.places.plan", { offre: t(s.plan.plan === "coach_pro" ? "coach.places.ultra" : "coach.places.coach"), count: n, de: places })] : []),
    t("coach.places.inclus"), ...(known && over > 0 ? [t("coach.places.enTrop", { count: over })] : []),
  ];
}
/** The paused follows of an offer that ended: how many, why, and that nothing is deleted. */
export function pausedLines(owner: string, s: CoachSnapshot): string[] {
  const paused = pausedFollows(owner, s), places = Number(s.capacity);
  if (!paused) return [];
  return [t("coach.places.pauses", { count: paused }), ...(s.capacity != null && Number.isFinite(places) && places >= 0 ? [t(s.plan ? "coach.places.pauseOffre" : "coach.places.pauseSans", { count: places })] : []), t("coach.places.garde")];
}
/** « À voir d'abord »: who wrote, then who waits for a decision, then by name; a paused follow closes the list. */
export const inOrder = (links: CoachLink[], unread: Record<string, number>, decisions: ReadonlySet<string>) => {
  const rank = (l: CoachLink) => (l.paused ? 3 : unread[l.id] ? 0 : decisions.has(l.id) ? 1 : 2);
  return [...links].sort((a, b) => rank(a) - rank(b) || nameOf(a, "coach").localeCompare(nameOf(b, "coach"), getLocale()) || a.id.localeCompare(b.id));
};

export function CoachScreen() {
  useLocale();
  const owner = useOwner();
  return <SpaceProvider space="cercle"><CoachSpace key={owner} owner={owner} /></SpaceProvider>;
}

function CoachSpace({ owner }: { owner: string }) {
  const navigation = useNavigation<Go>(), online = useOnline(), qc = useQueryClient();
  const follows = useFollows(owner), s = follows.data, isMine = hasCoachSpace(owner, s), athletes = useMemo(() => linksOf(owner, s, "coach"), [owner, s]);
  // Large letters: the width of the chevron goes to the name, which would otherwise be cut in the middle of a word.
  const large = useWindowDimensions().fontScale > LARGE;
  const active = athletes.some((l) => !l.paused), tools = useServerFlag("screens.coachtools"), followup = useServerFlag("screens.coach_followup");
  const unread = useUnread(owner, active);
  const queue = useQuery({ queryKey: coachingKey(owner, "decisions"), queryFn: async () => { const q = await coachFollowup<Queue>(owner, "queue", {}); if (q?.owner !== owner || !Array.isArray(q.rows)) throw new Error("AUTH_REQUIRED"); return q; }, enabled: online && followup && isMine, retry: false, staleTime: 30_000, gcTime: 5 * 60_000 });
  const [word, setWord] = useState(""), [seen, setSeen] = useState<CoachLink | null>(null);
  const rows = queue.data?.rows ?? [];
  const list = inOrder(athletes, unread.data ?? {}, new Set(rows.flatMap((r) => r.link_id ?? [])));
  const wanted = word.trim().toLocaleLowerCase(), found = wanted ? list.filter((l) => nameOf(l, "coach").toLocaleLowerCase().includes(wanted)) : list;
  const site = <Button kind="secondary" icon="globe" label={t("coach.app.site")} onPress={() => { Linking.openURL(COACHING_URL).catch(() => {}); }} testID="coach-site" />;
  const paused = s ? pausedLines(owner, s) : [];
  const waiting = (l: CoachLink) => { const n = l.paused ? 0 : unread.data?.[l.id] ?? 0; return n ? t("coach.messages.nouveaux", { count: n }) : undefined; };
  const open = (l: CoachLink) => (tools && !l.paused ? navigation.navigate("CoachTalk", { suivi: l.id }) : setSeen(l));
  const page = !owner || owner.startsWith("guest_") ? <Txt testID="coach-guest">{t("coach.app.visiteur")}</Txt> : !s ? (follows.failed ? <><Failed text={t("coach.app.panne")} onRetry={() => { void follows.refetch(); }} />{site}</> : online ? <Skeleton rows={5} /> : <><Txt testID="coach-offline">{t("coach.app.horsLigne")}</Txt>{site}</>)
    : !isMine ? <><Txt testID="coach-none">{t("coach.app.aucun")}</Txt><Words>{t("coach.app.grand")}</Words>{site}</>
    : (
      <>
        {paused.length ? (
          <View style={styles.block} testID="coach-paused">
            <Txt as="row" testID="coach-paused-note">{paused[0]}</Txt>
            {paused.slice(1).map((x) => <Words key={x}>{x}</Words>)}
            {/* C2, iOS anomaly P1-2 (App Store rule 3.1.1): no button towards the website's offers on iOS. Android unchanged. */}
            {Platform.OS !== "ios" ? <Button kind="secondary" icon="globe" label={t("coach.places.offres")} onPress={() => { Linking.openURL(COACH_OFFERS_URL).catch(() => {}); }} testID="coach-offers" /> : null}
            {/* E3 (decision A1, REPO-C2-05 / C3-16): an iPhone build that sells through the App Store points to its own in-app offers,
                never to the website's. */}
            {Platform.OS === "ios" && IOS_BILLING_BUILD ? <Button kind="secondary" icon="crown" label={t("coach.places.offres")} onPress={() => navigation.navigate("TitanPlus")} testID="coach-offers-ios" /> : null}
          </View>
        ) : null}
        {list.length >= SEARCH_FROM ? <SearchField label={t("coach.tableau.chercher")} value={word} onChangeText={setWord} testID="coach-search" /> : null}
        {list.length ? (
          <View testID="coach-athletes">
            {found.length ? found.map((l, i) => (
              /* The menu (44 points, 4 of gap) shares the line of the name: the name keeps to what is left. */
              <View key={l.id} style={[styles.line, i < found.length - 1 && styles.under]} testID={`coach-athlete-${l.id}`}>
                <View style={styles.main}><InsetContext.Provider value={48}><ListRow visual={<Face name={nameOf(l, "coach")} />} title={nameOf(l, "coach")} detail={l.paused ? t("coach.pause") : waiting(l) ? undefined : sportName(l.sport)} alert={waiting(l)} chevron={!large} onPress={() => open(l)} last testID={`coach-open-${l.id}`} /></InsetContext.Provider></View>
                {/* E3 (App Store 1.2): an athlete's chosen name can be reported or the athlete blocked from here too. */}
                <PlayerSafetyButton target={{ userId: l.athlete_id, name: nameOf(l, "coach"), where: "coach_athletes" }} testID={`safety-athlete-${l.id}`} />
              </View>
            )) : <Words testID="coach-search-none">{t("coach.tableau.introuvable")}</Words>}
          </View>
        ) : <Txt testID="coach-no-athlete">{t("coach.app.aucun")}</Txt>}
        {followup ? (
          <Section title={t("coach.suivi.file")}>
            <View testID="coach-queue">
              {queue.isError && !queue.data ? <Failed text={t("coach.app.panne")} onRetry={() => { void queue.refetch(); }} /> : !queue.data ? <Waiting away={!online} rows={2} /> : rows.length ? rows.map((r, i) => {
                const v = forCoach(r), link = athletes.find((l) => l.id === r.link_id);
                return <ListRow key={r.id} visual={<VisuelSport sport={r.sport} />} title={t("coach.suivi.pour", { nom: r.athlete_name || t("coach.personne"), seance: r.title })} detail={[v.label, v.text].filter(Boolean).join(". ")} last={i === rows.length - 1} onPress={link ? () => open(link) : undefined} testID={`coach-queue-${r.id}`} />;
              }) : <Words testID="coach-queue-empty">{t("coach.suivi.aucun")}</Words>}
              {queue.data?.paused ? <Words testID="coach-queue-paused">{t("coach.suivi.pause", { count: queue.data.paused })}</Words> : null}
            </View>
          </Section>
        ) : null}
        <View style={styles.block}>
          {paused.length ? null : <View testID="coach-places">{placesLines(owner, s).map((x) => <Words key={x}>{x}</Words>)}</View>}
          <Words>{t("coach.app.grand")}</Words>
          {site}
        </View>
      </>
    );
  return (
    <>
      <Screen padded={false} space="cercle" keyboard refreshing={false} onRefresh={() => { void refresh(qc, owner); }}><View style={styles.page}>{page}</View></Screen>
      <AthleteSheet owner={owner} link={seen} visible={!!seen} onClose={() => setSeen(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 20 },
  block: { gap: 8 },
  line: { flexDirection: "row", alignItems: "center", gap: 4 },
  under: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  main: { flex: 1 },
});
