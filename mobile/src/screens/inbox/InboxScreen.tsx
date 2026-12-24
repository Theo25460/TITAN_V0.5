/* The list behind the bell (NAV-24): a portrait or a mark, one sentence, the day, and one action on the right. What needs more than a
   touch (declining, reporting, answering a coach) opens the screen that already does it. Nothing new is asked to the server: the
   community is read again on opening, as on its own tab, the rest is what the phone already holds. */
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Codex, Format } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { keys, useSocial } from "../../data/hooks";
import { useInbox, type InboxItem } from "../../data/inbox";
import { formatDate, t, useLocale } from "../../i18n";
import { localWorlds } from "../../lib/adventureAccess";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { colors, layout } from "../../theme/tokens";
import { Button, TARGET } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Txt } from "../../ui/Txt";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };
type Line = { icon: IconName; text: string; detail?: string; open?: () => void };

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const day = (iso: string) => formatDate(iso.length === 10 ? `${iso}T12:00:00` : iso, { weekday: "long", day: "numeric", month: "long" });

/** The words of a line and where it leads. A friend request has its own answer, below. */
function lineOf(item: InboxItem, navigation: Nav): Line {
  const community = (view: "friends" | "challenges") => () => navigation.navigate("Tabs", { screen: "Community", params: { view } });
  switch (item.kind) {
    case "friend": return { icon: "userPlus", text: t("common.inbox.friend", { name: item.name }), detail: item.at ? capital(Format.relativeDay(item.at)) : undefined, open: community("friends") };
    case "challenge": return { icon: "flag", text: t("common.inbox.challenge", { title: item.title }), detail: item.at ? t("common.inbox.until", { date: day(item.at) }) : undefined, open: community("challenges") };
    case "coach": return { icon: "group", text: t("common.inbox.coach", { coach: item.coach || t("common.nav.myCoach"), title: item.title }), detail: item.at ? t("common.inbox.planned", { date: day(item.at) }) : undefined, open: () => navigation.navigate("MyCoach") };
    case "match": return { icon: "layers", text: t("common.inbox.match", { count: item.count }), detail: t("common.inbox.matchHint"), open: () => navigation.navigate("SessionDetail", { id: item.log }) };
    case "beacon": return { icon: "compass", text: t("common.inbox.beacon", { chapter: item.chapter }), detail: localWorlds().find((w) => w.id === item.world)?.name ?? Codex.worlds.find((w) => w.id === item.world)?.name, open: () => navigation.navigate("World", { id: item.world }) };
    case "cheer": return { icon: "heart", text: t("common.inbox.cheers", { count: item.count, title: item.title }), detail: item.at ? capital(Format.relativeDay(item.at)) : undefined };
  }
}

export function InboxScreen({ navigation }: { navigation: Nav }) {
  useLocale();
  const owner = useOwner();
  const qc = useQueryClient();
  const online = useOnline();
  const social = useSocial();
  const message = useMessage();
  const { items } = useInbox();
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  // The community could not be read, or only an old answer is here: « nothing is waiting » would be a guess, and a short list a partial one.
  const unread = !social.isFetching && (social.isError || !social.data || (!online && social.isStale));

  const accept = async (user: string, name: string) => {
    if (busy) return;
    if (!online) return setProblem(t("common.inbox.offline"));
    setProblem(null);
    setBusy(user);
    try {
      await api.friendRespond(user, true);
      await qc.invalidateQueries({ queryKey: keys.social(owner) });
      message({ text: t("common.inbox.accepted", { name }) });
    } catch (e) {
      setProblem(errorMessage(e));
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen refreshing={social.isRefetching && !busy} onRefresh={() => social.refetch()}>
      {problem ? <Txt tone="attention" accessibilityLiveRegion="polite">{problem}</Txt> : null}
      {unread ? <View style={styles.unread}><Txt>{t(items.length ? "common.inbox.partly" : "common.inbox.unread")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => void social.refetch()} testID="inbox-retry" /></View> : null}
      {!items.length ? (
        unread ? null : <Txt>{t(social.data ? "common.inbox.empty" : "common.loading")}</Txt>
      ) : (
        <View>
          {items.map((item, i) => {
            const line = lineOf(item, navigation);
            const words = (
              <>
                {item.kind === "friend" ? <Avatar id={item.avatar} size={40} /> : <View style={styles.mark}><Icon name={line.icon} size={24} color={colors.tx2} /></View>}
                <View style={styles.words}>
                  <Txt as="row">{line.text}</Txt>
                  {line.detail ? <Txt as="secondary">{line.detail}</Txt> : null}
                </View>
              </>
            );
            return (
              <View key={item.id} testID={`inbox-${item.id}`} style={[styles.line, i < items.length - 1 && styles.rule]}>
                {item.kind === "friend"
                  ? <Tap onPress={line.open} accessibilityLabel={t("common.inbox.friendSee", { name: item.name })} style={styles.main}>{words}</Tap>
                  : <View style={styles.main} accessible>{words}</View>}
                {item.kind === "friend"
                  ? <Button label={t("common.inbox.accept")} accessibilityLabel={t("common.inbox.acceptA11y", { name: item.name })} loading={busy === item.user} onPress={() => accept(item.user, item.name)} style={styles.action} />
                  : line.open ? <Button kind="secondary" label={t("common.inbox.see")} accessibilityLabel={t("common.inbox.seeA11y", { what: line.text })} onPress={line.open} style={styles.action} /> : null}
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
  main: { flexGrow: 1, flexShrink: 1, flexBasis: 200, minHeight: TARGET, flexDirection: "row", alignItems: "center", gap: 14 },
  mark: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  words: { flex: 1, minWidth: 0, gap: 2 },
  unread: { gap: 16, alignItems: "flex-start" },
  action: { minHeight: TARGET, paddingHorizontal: 14 },
});
