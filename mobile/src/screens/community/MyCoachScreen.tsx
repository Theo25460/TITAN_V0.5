/* Profil › Mon coach (L8: COA-01, COA-04, COA-06). One conversation: the last two messages and the field, the session suggested, the week,
   what the coach sees. Without a coach, the way to invite one. What this account follows itself is behind « Espace coach », only when it
   follows somebody. The page reads the follows, then the parts of the one it shows; nothing is written on the phone. */
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { StyleSheet, type TextInput, View } from "react-native";
import { Icon, type IconName } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { useOwner } from "../../data/auth";
import { rememberCoach } from "../../data/coachMemory";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { CoachCycles } from "./CoachCycles";
import { AcceptSheet, CodeForm, InviteCoach, type Invited } from "./CoachJoin";
import { sharedLine, Words } from "./CoachParts";
import { CoachPrograms } from "./CoachPrograms";
import { CoachProposals } from "./CoachProposals";
import { type CoachLink, type CoachSnapshot, dayOf, hasCoachSpace, linksOf, nameOf, otherOf, proposalsQuery, refresh, useCheckins, useFollows, useMessages, useTasks } from "./coachReads";
import { ShareSheet } from "./CoachShare";
import { Reply, shownOf, Talk } from "./CoachTalk";
import { Tasks } from "./CoachTasks";
import { WeekRow, WeekSheet } from "./CoachWeek";
import { sheetsClosed } from "../../ui/modalTurn";
import { useOnline } from "../../lib/network";
import { Chips, Face, Failed } from "./parts";

type Props = NativeStackScreenProps<RootParams, "MyCoach">;
const mark = (icon: IconName) => <Icon name={icon} size={24} color={colors.tx2} />;

export function MyCoachScreen(props: Props) {
  useLocale();
  const owner = useOwner();
  // Another account starts from nothing: no sheet, no chosen coach, no word typed for somebody else.
  return <SpaceProvider space="cercle"><MyCoach key={owner} owner={owner} {...props} /></SpaceProvider>;
}

function MyCoach({ owner, navigation, route }: Props & { owner: string }) {
  const online = useOnline(), follows = useFollows(owner), qc = useQueryClient();
  // « Ce que mon coach voit », from the settings, opens the sheet of that coach once: coming back to them later opens nothing.
  const [chosen, setChosen] = useState(route.params?.partage ?? ""), [asked, setAsked] = useState(chosen), [invited, setInvited] = useState<Invited | null>(null), [joining, setJoining] = useState(false);
  const mine = linksOf(owner, follows.data, "athlete"), link = mine.find((l) => l.id === chosen) ?? mine[0] ?? null;
  const guest = !owner || owner.startsWith("guest_"), known = !!follows.data;
  useEffect(() => { if (known && asked) setAsked(""); }, [known, asked]);
  useLayoutEffect(() => { navigation.setOptions({ title: t(known && !mine.length ? "coach.inviter.titre" : "coach.mien") }); }, [navigation, known, mine.length]);
  const list = useRef<TextInput>(null);
  const space = hasCoachSpace(owner, follows.data) ? <ListRow visual={mark("group")} title={t("coach.espace")} onPress={() => navigation.navigate("Coach")} last testID="coach-open" /> : null;
  const invite = async (c: Invited) => { if (joining) { setJoining(false); await sheetsClosed(); } setInvited(c); };
  const page = guest ? <Txt testID="coach-guest">{t("coach.app.visiteur")}</Txt>
    : !follows.data ? (follows.failed ? <Failed text={t("coach.app.panne")} onRetry={() => { void follows.refetch(); }} /> : online ? <Skeleton rows={5} /> : <Txt testID="coach-offline">{t("coach.app.horsLigne")}</Txt>)
    : !link ? <><InviteCoach owner={owner} onKnown={invite} />{space}<Ended owner={owner} snapshot={follows.data} /></>
    : (
      <>
        {mine.length > 1 ? <Chips label={t("coach.quelCoach")}>{mine.map((l) => <Chip key={l.id} label={nameOf(l, "athlete")} selected={l === link} onPress={() => setChosen(l.id)} testID={`coach-choose-${l.id}`} />)}</Chips> : null}
        <Follow key={link.id} owner={owner} link={link} snapshot={follows.data} field={list} share={asked === link.id} navigation={navigation} onJoin={() => setJoining(true)} space={space} />
      </>
    );
  return (
    <>
      <Screen padded={false} space="cercle" keyboard refreshing={false} onRefresh={guest ? undefined : () => { void refresh(qc, owner); }}><View style={styles.page} testID="my-coach">{page}</View></Screen>
      <LocalSheet visible={joining} onClose={() => setJoining(false)} title={t("coach.inviter.titre")}><View style={styles.sheet}><Txt>{t("coach.inviter.phrase")}</Txt><CodeForm owner={owner} onKnown={invite} /></View></LocalSheet>
      <AcceptSheet owner={owner} invited={invited} onClose={() => setInvited(null)} onAccepted={setChosen} />
    </>
  );
}

/** Programmes, reports and sessions of the follows that ended stay readable when their flag is open (V1.9). */
const Ended = ({ owner, snapshot }: { owner: string; snapshot: CoachSnapshot }) => {
  const online = useOnline();
  return snapshot ? <><CoachPrograms owner={owner} online={online} /><CoachCycles owner={owner} online={online} /><CoachProposals owner={owner} online={online} /></> : null;
};

function Follow({ owner, link, snapshot, field, share, navigation, onJoin, space }: { owner: string; link: CoachLink; snapshot: CoachSnapshot; field: React.RefObject<TextInput | null>; share: boolean; navigation: Props["navigation"]; onJoin: () => void; space: React.ReactNode }) {
  const qc = useQueryClient(), online = useOnline(), followup = useServerFlag("screens.coach_followup");
  const talk = useMessages(owner, link, { focused: useIsFocused() }), tasks = useTasks(owner, link, !followup), week = useCheckins(owner, link);
  const [text, setText] = useState(""), [sheet, setSheet] = useState<"" | "week" | "share">(share ? "share" : "");
  // What the Planning and the Profil know of this coach comes from here: one answer, no other call (data/coachMemory.ts).
  // Behind screens.coach_followup, the list of proposals is the one CoachProposals reads below, under the same key.
  const inbox = useQuery({ ...proposalsQuery(owner), enabled: followup && online }).data;
  const followed = useMemo(() => (followup && inbox?.owner === owner ? inbox.rows.filter((r) => r.link_id === link.id && r.link_state === "active") : undefined), [followup, inbox, owner, link.id]);
  const rows = followup ? followed : tasks.rows;
  useEffect(() => { if (rows) rememberCoach(qc, owner, { links: linksOf(owner, snapshot, "athlete"), tasks: { [link.id]: rows } }); }, [qc, owner, snapshot, link.id, rows]);
  const discuss = talk.open && !link.paused ? (about: string) => { setText((v) => v || about); field.current?.focus(); } : undefined;
  const more = talk.rows && (talk.rows.length > shownOf(talk) || talk.more);
  return (
    <>
      <View style={styles.who} testID="coach-card">
        <Face who={otherOf(link, "athlete")} name={nameOf(link, "athlete")} />
        <View style={styles.name}><Txt as="row">{nameOf(link, "athlete")}</Txt><Txt as="secondary">{link.paused ? t("coach.pause") : t("coach.depuis", { jour: dayOf(link.accepted_at) })}</Txt></View>
      </View>
      {link.paused ? <Words testID="coach-paused-follow">{t("coach.refus.COACH_CAPACITY_PAUSED")}</Words> : (
        <>
          {talk.open ? (
            <View style={styles.talk}>
              <View style={styles.head}><Txt as="section" style={styles.title}>{t("coach.messages.titre")}</Txt>{more ? <Button kind="text" label={t("coach.messages.tout")} onPress={() => navigation.navigate("CoachTalk", { suivi: link.id })} style={styles.edge} testID="coach-talk-open" /> : null}</View>
              <Talk owner={owner} link={link} side="athlete" read={talk} />
              <Reply owner={owner} link={link} side="athlete" text={text} onChange={setText} inputRef={field} />
            </View>
          ) : null}
          {followup ? null : <Tasks owner={owner} link={link} read={tasks} discuss={discuss} />}
        </>
      )}
      {followup ? <CoachProposals owner={owner} online={online} link={link.id} discuss={discuss} /> : null}
      <CoachPrograms owner={owner} online={online} />
      <CoachCycles owner={owner} online={online} />
      <View style={styles.rows}>
        {link.paused ? null : <WeekRow read={week} onPress={() => setSheet("week")} />}
        <ListRow visual={mark("eye")} title={t("coach.partage.titre")} detail={sharedLine(link)} onPress={() => setSheet("share")} testID="coach-share-open" />
        <ListRow visual={mark("userPlus")} title={t("coach.inviter.autre")} onPress={onJoin} last={!space} testID="coach-join-other" />
        {space}
      </View>
      <Words>{t("coach.pied")}</Words>
      <WeekSheet owner={owner} link={link} read={week} visible={sheet === "week"} onClose={() => setSheet("")} />
      <ShareSheet owner={owner} link={link} visible={sheet === "share"} onClose={() => setSheet("")} />
    </>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 20 },
  sheet: { gap: 16, paddingTop: 8, paddingBottom: 8 },
  who: { flexDirection: "row", alignItems: "center", gap: 14 },
  name: { flex: 1, gap: 2 },
  talk: { gap: 12 },
  // Large letters: « Tout lire » goes under the title instead of leaving the screen.
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 12 },
  title: { flexGrow: 1, flexShrink: 1 },
  // Its word ends where the page ends: the padding of a text button is out of the line.
  edge: { marginHorizontal: -12 },
  rows: { marginTop: 8 },
});
