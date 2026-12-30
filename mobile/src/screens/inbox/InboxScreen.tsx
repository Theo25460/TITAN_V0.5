/* The list behind the bell (NAV-24): a portrait or a mark, one sentence, the day, and one action on the right. What needs more than a
   touch (declining, reporting, answering a coach) opens the screen that already does it. The community, the credits of a held week and what
   a known coach suggests are read again on opening; the rest is what the phone already holds. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { useNomAvant } from "../../components/ChoisirNom";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Codex, Format } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useAttente } from "../../data/commune";
import { usePieces } from "../../data/gains";
import { keys, useSocial } from "../../data/hooks";
import { useInbox, type InboxItem } from "../../data/inbox";
import { formatDate, t, useLocale } from "../../i18n";
import { localWorlds } from "../../lib/adventureAccess";
import { errorMessage } from "../../lib/errors";
import { ouvrirPageDeTitan } from "../../lib/pageDeTitan";
import { useOnline } from "../../lib/network";
import { colors, layout } from "../../theme/tokens";
import { Button, TARGET } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { LARGE, Txt } from "../../ui/Txt";
import { useCoachNews } from "../community/coachPlaces";
import { useWaitingMessages } from "../community/coachReads";
import { cadenceKey, useHeldWeeks } from "../community/reads";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };
type Line = { icon: IconName; text: string; detail?: string; open?: () => void; /** What the button says, when it is not « Voir ». */ label?: string };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const day = (iso: string) => formatDate(iso.length === 10 ? `${iso}T12:00:00` : iso, { weekday: "long", day: "numeric", month: "long" });

/** « Un sportif t'a écrit », « Hélène t'a écrit »: the same sentence as on the Accueil. */
export const messageOf = (m: { coach: string; athletes: number }) => (m.athletes ? t("common.inbox.athletes", { count: m.athletes }) : t("common.inbox.message", { coach: m.coach || t("common.inbox.yourCoach") }));
/** The words of a line and where it leads. A friend request has its own answer, below. */
function lineOf(item: InboxItem, navigation: Nav, pieces: boolean): Line {
  const community = (vue: "amis" | "defis") => () => navigation.navigate("Tabs", { screen: "Community", params: { vue } });
  switch (item.kind) {
    case "cordee": {
      const nom = item.nom || t("commune.membre"), detail = item.at ? capital(day(item.at)) : undefined;
      if (item.quoi === "invite") return { icon: "group", text: t("commune.invite", { nom, cordee: item.de }), open: () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "clubs" } }) };
      if (item.quoi === "sortie") return { icon: "pin", text: t("commune.sorties.recue", { nom }), detail, open: () => navigation.navigate("Outing", { id: item.de }) };
      if (item.quoi === "seance") return { icon: "calendar", text: t("commune.proposer.recue", { nom }), detail, open: () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "fil" } }) };
      if (item.quoi === "meme") return { icon: "group", text: t("commune.meme.recue", { nom }), open: community("defis") };
      return { icon: "flag", text: t("commune.defis.recu", { nom }), open: community("defis") };
    }
    case "friend": return { icon: "userPlus", text: t("common.inbox.friend", { name: item.name }), detail: item.at ? capital(Format.relativeDay(item.at)) : undefined, open: community("amis") };
    case "challenge": return { icon: "flag", text: t("common.inbox.challenge", { title: item.title }), detail: item.at ? t("common.inbox.until", { date: day(item.at) }) : undefined, open: community("defis") };
    case "coach": return { icon: "group", text: t("common.inbox.coach", { coach: item.coach || t("common.nav.myCoach"), title: item.title }), detail: item.at ? t("common.inbox.planned", { date: day(item.at) }) : undefined, open: () => navigation.navigate("MyCoach") };
    case "message": return { icon: "group", text: messageOf(item), open: () => navigation.navigate(item.athletes ? "Coach" : "MyCoach") };
    case "match": return { icon: "layers", text: t("common.inbox.match", { count: item.count }), detail: t("common.inbox.matchHint"), open: () => navigation.navigate("SessionDetail", { id: item.log }) };
    case "beacon": return { icon: "compass", text: t("common.inbox.beacon", { chapter: item.chapter }), detail: localWorlds().find((w) => w.id === item.world)?.name ?? Codex.worlds.find((w) => w.id === item.world)?.name, open: () => navigation.navigate("World", { id: item.world }) };
    case "week": return { icon: "check", text: t(item.now ? "community.events.weekHeld" : "community.events.lastWeekHeld"), detail: t(pieces ? "common.inbox.weekPieces" : "common.inbox.week", { count: item.days, goal: item.goal, reward: item.reward }) };
    case "annonce": { const { titre, texte, lien } = item.annonce; return { icon: "info", text: titre, detail: texte, ...(lien && { open: () => ouvrirPageDeTitan(navigation, lien.href), label: lien.libelle }) }; }
    case "cheer": return { icon: "heart", text: t("common.inbox.cheers", { count: item.count, title: item.title }), detail: item.at ? capital(Format.relativeDay(item.at)) : undefined };
  }
}

export function InboxScreen({ navigation }: { navigation: Nav }) {
  useLocale();
  const owner = useOwner();
  const grand = useWindowDimensions().fontScale > LARGE;
  const qc = useQueryClient();
  const online = useOnline();
  const social = useSocial(), held = useHeldWeeks(owner);
  // Ce que la Cordée attend (N8) : seulement quand elle est ouverte, et une panne se dit comme les autres.
  const cordee = useAttente(owner);
  const message = useMessage();
  const { items } = useInbox();
  const [busy, setBusy] = useState<string | null>(null);
  const pieces = usePieces();
  const [problem, setProblem] = useState<string | null>(null);
  // The community could not be read, or only an old answer is here: « nothing is waiting » would be a guess, and a short list a partial one.
  const unread = held.failed || cordee.panne || (!social.isFetching && (social.isError || !social.data || (!online && social.isStale)));
  // A phone that knows a coach asks what they changed; without one, no call is added (L8).
  const coach = useCoachNews();
  useEffect(coach, [coach]);
  useWaitingMessages(owner);
  const again = () => { void social.refetch(); void held.refetch(); coach(); if (cordee.relire) void cordee.relire(); };

  const answering = useRef(false);
  const nommer = useNomAvant(owner);
  /** One answer at a time; the line leaves when the server, read again, no longer has it. */
  const answer = async (id: string, act: () => Promise<unknown>, queryKey: readonly unknown[], done: string, named = false) => {
    if (answering.current) return;
    if (!online) return setProblem(t("common.inbox.offline"));
    setProblem(null);
    answering.current = true;
    const nomme = named ? nommer() : true;
    if (nomme !== true && !(await nomme)) { answering.current = false; return; }
    setBusy(id);
    try {
      await act();
      await qc.invalidateQueries({ queryKey });
      message({ text: done });
    } catch (e) {
      // A refusal often means that another device moved first: the server is read again, and the line shows where things are now.
      void qc.invalidateQueries({ queryKey });
      setProblem(String((e as Error)?.message).includes("WEEK_ALREADY_CLAIMED") ? t(pieces ? "common.inbox.alreadyPieces" : "common.inbox.already") : errorMessage(e));
    } finally {
      answering.current = false;
      setBusy(null);
    }
  };

  const accept = (user: string, name: string) => answer(user, () => api.friendRespond(user, true), keys.social(owner), t("common.inbox.accepted", { name }), true);
  const collect = (week: string, reward: number) => answer(week, () => api.cadenceClaim(owner, week), cadenceKey(owner), t(pieces ? "community.events.creditsToastPieces" : "community.events.creditsToast", { reward }));

  return (
    <Screen refreshing={social.isRefetching && !busy} onRefresh={again}>
      {problem ? <Txt tone="attention" accessibilityLiveRegion="polite">{problem}</Txt> : null}
      {unread ? <View style={styles.unread}><Txt>{t(items.length ? "common.inbox.partly" : "common.inbox.unread")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={again} testID="inbox-retry" /></View> : null}
      {!items.length ? (
        unread ? null : <Txt>{t(social.data && !held.loading ? "common.inbox.empty" : "common.loading")}</Txt>
      ) : (
        <View>
          {items.map((item, i) => {
            const line = lineOf(item, navigation, pieces);
            const words = (
              <>
                {item.kind === "friend" ? <Avatar id={item.avatar} person={item.user} size={40} /> : <View style={styles.mark}><Icon name={line.icon} size={24} color={colors.tx2} /></View>}
                <View style={styles.words}>
                  <Txt as="row" beside={54}>{line.text}</Txt>
                  {line.detail ? <Txt as="secondary" beside={54}>{line.detail}</Txt> : null}
                </View>
              </>
            );
            return (
              <View key={item.id} testID={`inbox-${item.id}`} style={[styles.line, i < items.length - 1 && styles.rule]}>
                {item.kind === "friend"
                  ? <Tap onPress={line.open} accessibilityLabel={t("common.inbox.friendSee", { name: item.name })} style={[styles.main, grand && styles.seul]}>{words}</Tap>
                  : <View style={[styles.main, grand && styles.seul]} accessible>{words}</View>}
                {item.kind === "friend"
                  ? <Button label={t("common.inbox.accept")} accessibilityLabel={t("common.inbox.acceptA11y", { name: item.name })} loading={busy === item.user} onPress={() => accept(item.user, item.name)} style={styles.action} />
                  : item.kind === "week" ? <Button label={t("common.inbox.collect")} accessibilityLabel={pieces ? t("community.events.claimCreditsPieces", { reward: item.reward }) : t("community.events.claimCredits", { reward: item.reward })} loading={busy === item.week} onPress={() => collect(item.week, item.reward)} style={styles.action} />
                  : line.open ? <Button kind="secondary" label={line.label ?? t("common.inbox.see")} accessibilityLabel={line.label ? `${line.label}, ${line.text}` : t("common.inbox.seeA11y", { what: line.text })} onPress={line.open} style={styles.action} /> : null}
              </View>
            );
          })}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 12, minHeight: layout.row, paddingVertical: 10 },
  rule: { borderBottomWidth: 1, borderBottomColor: colors.line2 },
  // The sentence keeps at least half a small screen: with a large text the button goes under it instead of squeezing it.
  // Un grand texte : le bouton passe sous la nouvelle, qui se lit sur toute la largeur.
  seul: { flexBasis: "100%" },
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minHeight: TARGET, flexDirection: "row", alignItems: "center", gap: 14 },
  mark: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  words: { flex: 1, minWidth: 0, gap: 2 },
  unread: { gap: 16, alignItems: "flex-start" },
  action: { minHeight: TARGET, paddingHorizontal: 14 },
});
