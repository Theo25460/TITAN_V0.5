/* The whole conversation of a follow (L8, COA-05), for the athlete and for the coach: the messages, the field at the bottom. The coach also
   finds there what the athlete shares, asked for only when opened, and the end of the follow. */
import { useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useLayoutEffect, useRef, useState } from "react";
import { type ScrollView, StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { useOwner } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { layout } from "../../theme/tokens";
import { IconButton } from "../../ui/Button";
import { Empty } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { AthleteSheet } from "./CoachAthlete";
import { Words } from "./CoachParts";
import { type CoachLink, nameOf, type Side, useFollows, useMessages } from "./coachReads";
import { Reply, Talk } from "./CoachTalk";
import { Failed } from "./parts";

type Props = NativeStackScreenProps<RootParams, "CoachTalk">;

export function CoachTalkScreen({ navigation, route }: Props) {
  useLocale();
  const owner = useOwner(), online = useOnline(), follows = useFollows(owner), id = route.params?.suivi;
  const link = follows.data?.links.find((l) => l.id === id && (l.coach_id === owner || l.athlete_id === owner)) ?? null;
  // Which side this account was on is remembered: a follow the other one has just stopped still leads back to the right place.
  const last = useRef<{ id?: string; side: Side }>({ side: "athlete" });
  if (link) last.current = { id: link.id, side: link.coach_id === owner ? "coach" : "athlete" };
  const side: Side = last.current.id === id ? last.current.side : "athlete", name = link ? nameOf(link, side) : t("coach.messages.titre");
  const [open, setOpen] = useState(false);
  // Back to the screen this one came from: laid on top, it would leave a dead conversation under it.
  const back = () => navigation.popTo(side === "coach" ? "Coach" : "MyCoach");
  useLayoutEffect(() => {
    navigation.setOptions({ title: name, headerRight: () => (link && side === "coach" ? <SpaceProvider space="cercle"><IconButton icon="eye" label={t("coach.sportif.partage")} onPress={() => setOpen(true)} testID="coach-athlete-open" /></SpaceProvider> : null) });
  }, [navigation, name, link, side]);
  if (!link) {
    return (
      <Screen padded={false} space="cercle"><View style={styles.page}>
        {follows.data ? <Empty sentence={t("coach.app.parti")} action={t(side === "coach" ? "coach.espace" : "coach.mien")} onAction={back} /> : follows.failed ? <Failed text={t("coach.app.panne")} onRetry={() => { void follows.refetch(); }} /> : online ? <Skeleton rows={5} /> : <Txt testID="coach-offline">{t("coach.app.horsLigne")}</Txt>}
      </View></Screen>
    );
  }
  return (
    <SpaceProvider space="cercle">
      <Conversation key={`${owner}-${link.id}`} owner={owner} link={link} side={side} />
      {side === "coach" ? <AthleteSheet owner={owner} link={link} visible={open} onClose={() => setOpen(false)} onStopped={back} /> : null}
    </SpaceProvider>
  );
}

function Conversation({ owner, link, side }: { owner: string; link: CoachLink; side: Side }) {
  const talk = useMessages(owner, link, { whole: true, focused: useIsFocused() }), list = useRef<ScrollView>(null), [text, setText] = useState("");
  // The last message is the one to answer; older ones asked for above do not move the page back down.
  const end = talk.rows?.at(-1)?.id, seen = useRef<string | undefined>(undefined);
  const down = () => { if (seen.current === end) return; seen.current = end; list.current?.scrollToEnd({ animated: false }); };
  return (
    <Screen ref={list} padded={false} space="cercle" keyboard refreshing={false} onRefresh={() => { void talk.refetch(); }} onContentSizeChange={down}
      footer={talk.open && !link.paused ? <Reply owner={owner} link={link} side={side} text={text} onChange={setText} /> : undefined}>
      <View style={styles.page}>
        {link.paused ? <Words testID="coach-paused-follow">{t("coach.refus.COACH_CAPACITY_PAUSED")}</Words> : talk.open ? <Talk owner={owner} link={link} side={side} read={talk} all /> : <Words testID="coach-no-talk">{t("coach.app.parti")}</Words>}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ page: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 } });
