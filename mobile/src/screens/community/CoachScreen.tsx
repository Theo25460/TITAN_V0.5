/* Espace coach on the phone (L8, COA-05; B2 P0-4): the athletes this account follows, those who wait for an answer first, and the
   conversation of each one behind a touch. The places and the paused follows keep their rules (C2-09); what is decided on a large screen,
   suggesting a session, a code, a programme, opens the website. N9, behind screens.coach_board: who waits, why and one gesture come first, read
   once for everybody; a session already suggested can be adjusted from here. Offered only to an account with a Coach offer or
   that follows somebody; opened without either (titan://coach), it says which offer opens it. */
import { useNavigation } from "@react-navigation/native";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Linking, Platform, StyleSheet, useWindowDimensions, View } from "react-native";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Screen } from "../../components/Screen";
import { Format } from "../../core";
import { CoachFollowup } from "../../core/coachFollowup";
import { type BoardAction, CoachBoard, type Planned, type PlannedTask, type Week } from "../../core/coachTableau";
import { coachFollowup } from "../../data/api";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
import { useOnline } from "../../lib/network";
import { BILLING_BUILD } from "../../lib/playBilling";
import { minuscule } from "../../lib/progresPhrases";
import { webUrl } from "../../lib/webHub";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { SearchField } from "../../ui/Controls";
import { ListRow, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { InsetContext, LARGE, Txt } from "../../ui/Txt";
import { sheetsClosed } from "../../ui/modalTurn";
import { CoachToDo } from "../../core/coachTraiter";
import { VisuelSport } from "../planning/Commun";
import { AdjustSheet, type ToAdjust } from "./CoachAdjust";
import { AthleteSheet } from "./CoachAthlete";
import { Waiting, Words } from "./CoachParts";
import { draftOf, Example, type Signal, ToDo, weekSaid } from "./CoachToDo";
import { type CoachLink, coachingKey, type CoachSnapshot, hasCoachSpace, linksOf, nameOf, otherOf, pausedFollows, refresh, seenSignal, sportName, useBoard, useFollows, useLastSessions, useRecentSessions, usePastWeeks, usePlannedAll, useUnread } from "./coachReads";
import { Face, Failed } from "./parts";

type QueueRow = { id: string; link_id?: string; athlete_name?: string; title: string; sport: string; state: string; coach_next?: string };
type Queue = { owner: string; rows: QueueRow[]; paused?: number };
const forCoach = (CoachFollowup as unknown as { forCoach: (row: QueueRow) => { label: string; text: string; next: string; nextLabel: string } }).forCoach;
type Go = { navigate: { (name: "CoachTalk", params?: RootParams["CoachTalk"]): void; (name: "TitanPlus", params?: RootParams["TitanPlus"]): void } };

export const COACHING_URL = webUrl("/coaching");
export const COACH_OFFERS_URL = webUrl("/pour-les-coachs");
/** The past week is read for the first ones only: the others keep what one read says of everybody. */
const SEARCH_FROM = 9, FIRST = 5, NOBODY: CoachLink[] = [];

/** The places of the offer, in the website's words (js/app/coach-espace.js); a place the server did not give is not invented. */
export function placesLines(owner: string, s: CoachSnapshot): string[] {
  const n = linksOf(owner, s, "coach").length, places = Number(s.capacity), known = s.capacity != null && Number.isFinite(places) && places > 0;
  // Following athletes comes with a Coach offer. A server from before still lets a few follows run without one: no number is promised.
  if (!s.plan) return [t("coach.places.sans")];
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
  if (!s.plan) return [t("coach.places.pauses", { count: paused }), t("coach.places.pauseSans"), t("coach.places.gardeSans", { count: paused })];
  return [t("coach.places.pauses", { count: paused }), ...(s.capacity != null && Number.isFinite(places) && places >= 0 ? [t("coach.places.pauseOffre", { count: places })] : []), t("coach.places.garde")];
}
/** The Coach offers, where this build sells them: its own store page, opened on them. Android without a store of its own keeps the website's page; an
    iPhone build that sells nothing shows no way to buy (C2, iOS anomaly P1-2, App Store rule 3.1.1; E3, decision A1: never the website on iOS). */
const sells = () => Platform.OS !== "ios" || IOS_BILLING_BUILD;
function Offers({ go, main }: { go: Go; main?: boolean }) {
  const ios = Platform.OS === "ios", shop = ios || BILLING_BUILD;
  return <Button kind={main ? "primary" : "secondary"} icon={shop ? "crown" : "globe"} label={t("coach.places.offres")} testID={ios ? "coach-offers-ios" : "coach-offers"}
    onPress={() => { if (shop) go.navigate("TitanPlus", { coachs: true }); else Linking.openURL(COACH_OFFERS_URL).catch(() => {}); }} />;
}
/** Without an offer and without anybody followed: what the space gives, which offers open it, and that being followed stays free. */
function NoOffer({ go }: { go: Go }) {
  return (
    <View style={styles.block} testID="coach-none">
      <Txt as="section">{t("coach.sansOffre.titre")}</Txt>
      <Txt>{t("coach.sansOffre.phrase")}</Txt>
      {sells() ? (
        <>
          <View>
            <ListRow dense title={t("coach.places.coach")} detail={t("coach.sansOffre.coach")} />
            <ListRow dense title={t("coach.places.ultra")} detail={t("coach.sansOffre.ultra")} last />
          </View>
          <Words>{t("coach.sansOffre.inclus")}</Words>
          <Offers go={go} main />
        </>
      ) : <Words>{t("coach.places.pauseSans")}</Words>}
      <Words>{t("coach.sansOffre.gratuit")}</Words>
    </View>
  );
}
/* ---------- Who to see first ---------- */
type Known = { unread?: Record<string, number>; decisions?: ReadonlySet<string>; /** useLastSessions. */ last?: Record<string, string | null>; /** usePlannedAll. */ planned?: Record<string, PlannedTask[]> };
type BoardLine = { lien: CoachLink; action: BoardAction; jours: number | null; seen?: string | null; refus: PlannedTask[]; prevues: Planned | null };
/** « À voir d'abord », in the order of the website (js/app/coach-tableau.js): who wrote, who waits for a decision, who has given no news, who
    has nothing planned, then by name; a paused follow closes the list. What was not read is not guessed. */
export function boardOf(links: CoachLink[], { unread = {}, decisions = new Set(), last, planned }: Known, now = new Date()): BoardLine[] {
  return CoachBoard.ranger(links.map((l): BoardLine => {
    const seen = l.paused ? undefined : last?.[l.id], { su, jours } = CoachBoard.silence({ derniere: seen }, now), tasks = planned && !l.paused ? planned[l.id] ?? [] : null, lien = { ...l, athlete_name: nameOf(l, "coach") };
    return { lien, jours, seen, refus: CoachBoard.refus(tasks, now), prevues: tasks && (CoachBoard.passee(now) ? CoachBoard.prevuPasse(tasks, now) : CoachBoard.prevu(tasks, now)),
      action: CoachBoard.action({ lien, nonLus: unread[l.id] ?? 0, decision: decisions.has(l.id), prevues: tasks && CoachBoard.prevu(tasks, now), lu: su, jours }, now) };
  }));
}
export const inOrder = (links: CoachLink[], unread: Record<string, number>, decisions: ReadonlySet<string>) => boardOf(links, { unread, decisions }).map((x) => x.lien);
/** One sentence per athlete: no news, a session declined, the week that is over on Monday and Tuesday, otherwise the last session. */
export function lineSaid(x: BoardLine, week?: Week, now = new Date()): string {
  if (x.lien.paused) return t("coach.pause");
  if (x.action === "nouvelles") return x.jours === null ? t("coach.tableau.jamais") : t("coach.tableau.silence", { n: x.jours });
  if (x.action === "proposer" && x.refus.length) return x.refus.length > 1 ? t("coach.tableau.seancesRefusees", { n: x.refus.length }) : t("coach.tableau.aRefuse", { seance: x.refus[0]!.title });
  if (CoachBoard.passee(now)) {
    const done = x.prevues?.sur ? t("coach.tableau.faites", { count: x.prevues.faites, de: x.prevues.sur }) : "";
    const did = week && (week.seances || done) ? (!week.seances ? t("coach.tableau.repos") : week.minutes ? Format.duration(week.minutes) : t("coach.bilan.seances", { count: week.seances })) : "";
    if (did || done) return [t("coach.tableau.laSemainePassee", { dit: did || done }), did ? done : ""].filter(Boolean).join(", ");
  }
  return x.seen === undefined ? sportName(x.lien.sport) : x.seen ? t("coach.tableau.vu", { jour: minuscule(Format.relativeDay(x.seen)) }) : t("coach.tableau.jamais");
}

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
  // The offer ended and everyone is paused: nothing to decide and nothing to prepare, here or on the website.
  const active = athletes.some((l) => !l.paused), able = active || !!s?.plan, tools = useServerFlag("screens.coachtools"), followup = useServerFlag("screens.coach_followup");
  const board = useBoard(owner, active), tour = board.open, newBoard = useServerFlag("screens.coach_board");
  const unread = useUnread(owner, active && !tour);
  const queue = useQuery({ queryKey: coachingKey(owner, "decisions"), queryFn: async () => { const q = await coachFollowup<Queue>(owner, "queue", {}); if (q?.owner !== owner || !Array.isArray(q.rows)) throw new Error("AUTH_REQUIRED"); return q; }, enabled: online && followup && isMine, retry: false, staleTime: 30_000, gcTime: 5 * 60_000 });
  const [word, setWord] = useState(""), [seen, setSeen] = useState<CoachLink | null>(null);
  const rows = queue.data?.rows ?? [];
  const last = useLastSessions(owner, active && !tour), planned = usePlannedAll(owner, tour ? NOBODY : athletes);
  const decisions = new Set(rows.flatMap((r) => r.link_id ?? [])), settled = !(unread.loading || queue.isLoading || last.loading || planned.loading);
  // F38: a server without the read for everybody (production, today): the first five are read one by one, and say themselves who has stopped.
  const recent = useRecentSessions(owner, last.missing && settled ? boardOf(athletes, { unread: unread.data, decisions, planned: planned.data }).slice(0, FIRST).map((x) => x.lien) : NOBODY, active && !tour);
  const dates = last.missing ? Object.fromEntries(Object.entries(recent).map(([id, r]) => [id, r[0]?.date ?? null])) : last.data;
  const list = boardOf(athletes, { unread: unread.data, decisions, last: dates, planned: planned.data });
  const talks = new Map(rows.filter((r) => r.state === "to_discuss" && r.link_id).map((r) => [r.link_id!, { id: r.id, title: r.title }]));
  const known = tour ? athletes.map((l) => CoachToDo.lire({ lien: l, ligne: board.rows?.[l.id], decision: talks.get(l.id) ?? null })) : [], [asked, setAsked] = useState<(ToAdjust & { cle?: string }) | null>(null);
  const read = usePastWeeks(owner, tour || last.missing ? NOBODY : list.slice(0, FIRST).map((x) => x.lien), settled);
  const weeks = last.missing && CoachBoard.passee() ? Object.fromEntries(Object.entries(recent).map(([id, r]) => [id, CoachBoard.semaineDe(r, 1)])) : read;
  /** One line per athlete, whichever read it comes from. */
  const lines = tour ? CoachToDo.ranger(known).map((x) => ({ lien: x.lien, said: weekSaid(x) || (board.rows || board.away || board.failed ? "" : "…") })) : list.map((x) => ({ lien: x.lien, said: lineSaid(x, weeks[x.lien.id]) }));
  const wanted = word.trim().toLocaleLowerCase(), found = wanted ? lines.filter((x) => nameOf(x.lien, "coach").toLocaleLowerCase().includes(wanted)) : lines;
  const site = <Button kind="secondary" icon="globe" label={t("coach.app.site")} onPress={() => { Linking.openURL(COACHING_URL).catch(() => {}); }} testID="coach-site" />;
  const paused = s ? pausedLines(owner, s) : [];
  const waiting = (l: CoachLink) => { const n = l.paused || tour ? 0 : unread.data?.[l.id] ?? 0; return n ? t("coach.messages.nouveaux", { count: n }) : undefined; };
  const open = (l: CoachLink) => (tools && !l.paused ? navigation.navigate("CoachTalk", { suivi: l.id }) : setSeen(l));
  /** The session a declined signal is about: the queue knows it. Without the follow-up, the conversation answers. */
  const refused = (x: Signal) => (x.raison.quoi === "refus" ? rows.find((r) => r.link_id === x.lien.id && r.state === "declined" && r.title === x.raison.seance) : undefined);
  const gesture = (x: Signal) => (x.raison.geste !== "proposer" ? x.raison.geste : refused(x) ? "decision" : "ecrire");
  const act = (x: Signal) => {
    const id = x.raison.quoi === "decision" ? x.raison.id : refused(x)?.id;
    if (id) return setAsked({ link: x.lien, id, cle: x.raison.cle });
    if (!tools) return setSeen(x.lien);
    navigation.navigate("CoachTalk", { suivi: x.lien.id, ...(draftOf(x) ? { mot: draftOf(x) } : {}), ...(x.raison.cle ? { signal: x.raison.cle } : {}) });
  };
  const talk = async (l: CoachLink) => { setAsked(null); await sheetsClosed(); open(l); };
  const page = !owner || owner.startsWith("guest_") ? <Txt testID="coach-guest">{t("coach.app.visiteur")}</Txt> : !s ? (follows.failed ? <><Failed text={t("coach.app.panne")} onRetry={() => { void follows.refetch(); }} />{site}</> : online ? <Skeleton rows={5} /> : <><Txt testID="coach-offline">{t("coach.app.horsLigne")}</Txt>{site}</>)
    : !isMine ? <><NoOffer go={navigation} />{newBoard ? <Example /> : null}</>
    : (
      <>
        {paused.length ? (
          <View style={styles.block} testID="coach-paused">
            <Txt as="row" testID="coach-paused-note">{paused[0]}</Txt>
            {paused.slice(1).map((x) => <Words key={x}>{x}</Words>)}
            {sells() ? <Offers go={navigation} /> : null}
          </View>
        ) : null}
        {tour && active ? (board.rows ? <ToDo owner={owner} known={known} onAct={act} gesture={gesture} />
          : <Section title={t("coach.traiter.titre")} first>{board.failed ? <Failed text={t("coach.app.panne")} onRetry={() => { void board.refetch(); }} /> : <Waiting away={board.away} rows={3} />}</Section>) : null}
        {tour && list.length ? <View style={styles.head}><Txt as="section">{t("coach.traiter.tous")}</Txt><Words testID="coach-habit">{t(CoachBoard.passee() ? "coach.traiter.legendeRepere" : "coach.traiter.legendeRepereJour")}</Words></View> : null}
        {list.length >= SEARCH_FROM ? <SearchField label={t("coach.tableau.chercher")} value={word} onChangeText={setWord} testID="coach-search" /> : null}
        {list.length ? (
          <View testID="coach-athletes">
            {found.length ? found.map((x, i) => { const l = x.lien; return (
              /* The menu (44 points, 4 of gap) shares the line of the name: the name keeps to what is left. */
              <View key={l.id} style={[styles.line, i < found.length - 1 && styles.under]} testID={`coach-athlete-${l.id}`}>
                <View style={styles.main}><InsetContext.Provider value={48}><ListRow visual={<Face who={otherOf(l, "coach")} name={nameOf(l, "coach")} />} title={nameOf(l, "coach")} detail={waiting(l) ? undefined : x.said || undefined} alert={waiting(l)} alertTone="space" chevron={!large} onPress={() => open(l)} last testID={`coach-open-${l.id}`} /></InsetContext.Provider></View>
                {/* E3 (App Store 1.2): an athlete's chosen name can be reported or the athlete blocked from here too. */}
                <PlayerSafetyButton target={{ userId: l.athlete_id, name: nameOf(l, "coach"), where: "coach_athletes" }} testID={`safety-athlete-${l.id}`} />
              </View>
            ); }) : <Words testID="coach-search-none">{t("coach.tableau.introuvable")}</Words>}
          </View>
        ) : <Txt testID="coach-no-athlete">{t("coach.app.aucun")}</Txt>}
        {followup && able ? (
          <Section title={t("coach.suivi.file")}>
            <View testID="coach-queue">
              {queue.isError && !queue.data ? <Failed text={t("coach.app.panne")} onRetry={() => { void queue.refetch(); }} /> : !queue.data ? <Waiting away={!online} rows={2} /> : rows.length ? rows.map((r, i) => {
                const v = forCoach(r), link = athletes.find((l) => l.id === r.link_id);
                return <ListRow key={r.id} visual={<VisuelSport sport={r.sport} />} title={t("coach.suivi.pour", { nom: r.athlete_name || t("coach.personne"), seance: r.title })} detail={[v.label, v.text].filter(Boolean).join(". ")} last={i === rows.length - 1} onPress={link ? () => (tour ? setAsked({ link, id: r.id }) : open(link)) : undefined} testID={`coach-queue-${r.id}`} />;
              }) : <Words testID="coach-queue-empty">{t("coach.suivi.aucun")}</Words>}
              {queue.data?.paused ? <Words testID="coach-queue-paused">{t("coach.suivi.pause", { count: queue.data.paused })}</Words> : null}
            </View>
          </Section>
        ) : null}
        {able ? <View style={styles.block}>
          {paused.length ? null : <View testID="coach-places">{placesLines(owner, s).map((x) => <Words key={x}>{x}</Words>)}</View>}
          <Words>{t("coach.app.grand")}</Words>
          {site}
        </View> : null}
        {newBoard && !list.length ? <Example /> : null}
      </>
    );
  return (
    <>
      <Screen padded={false} space="cercle" keyboard refreshing={false} onRefresh={() => { void refresh(qc, owner); }}><View style={styles.page}>{page}</View></Screen>
      <AthleteSheet owner={owner} link={seen} visible={!!seen} onClose={() => setSeen(null)} />
      <AdjustSheet owner={owner} asked={asked} onClose={() => setAsked(null)} onTalk={tools ? (l) => { void talk(l); } : undefined} onDone={() => { if (asked?.cle) seenSignal(qc, owner, asked.link.id, asked.cle).catch(() => {}); }} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 20 },
  block: { gap: 8 },
  head: { gap: 4 },
  line: { flexDirection: "row", alignItems: "center", gap: 4 },
  under: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  main: { flex: 1 },
});
