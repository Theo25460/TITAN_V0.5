/* The Fil: what my friends and I shared, newest first. Everything opens on a person or on my own share; « Bravo » is the only answer, the
   same word everywhere. Nobody yet: one sentence, one button, then a challenge that is open now. */
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Bande, Bravo, CorpsPartage, PartageExemple, Recus, SignePartage } from "../../components/Partage";
import { Tap } from "../../components/Pressable";
import { useFilContinu } from "../../components/FilContinu";
import { Screen } from "../../components/Screen";
import { Format } from "../../core";
import * as api from "../../data/api";
import { keys } from "../../data/hooks";
import { retirerTrace, useTracesFil } from "../../data/tracesAmis";
import { t } from "../../i18n";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { FilAVenir } from "../../components/AVenir";
import { sheetsClosed } from "../../ui/modalTurn";
import { Empty, ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { CircleDigestCard } from "./CircleDigestCard";
import { Face, Mark, useLast, useMyFace } from "./parts";
import { plain } from "./CordeeSheets";
import type { Person } from "./PersonSheet";
import { sharedLine, sharedOnes, useShareds, type Expedition } from "./TogetherSheet";
import { useAct } from "./useAct";
import { emptyFeed, useMoved, WeekOfFriends } from "./WeekOfFriends";
import { capital } from "./words";

const FIRST = 3;
/** « Hier, 15:28 », then the day alone when it is older than a week. */
export function when(iso: string): string {
  const days = Format.daysSince(iso), day = capital(Format.relativeDay(iso));
  return days !== null && days < 7 ? `${day}, ${Format.time(iso).replace(/^0/, "")}` : day;
}

type Props = {
  owner: string; social: api.SocialOverview; refreshing: boolean; onRefresh: () => void; navigation: { navigate: (name: string, params?: object) => void };
  onPerson: (p: Person) => void; onInvite: () => void; onByLink: () => void; onTogether: () => void;
};

export function Feed({ owner, social, refreshing, onRefresh, navigation, onPerson, onInvite, onByLink, onTogether }: Props) {
  const qc = useQueryClient();
  const { act, busy } = useAct(owner);
  const myFace = useMyFace(owner);
  const [mine, setMine] = useState<string | null>(null);
  const list = social.moments, moved = useMoved(owner, social.friends);
  // The week of my friends takes the place of one share.
  const suite = useFilContinu({ lus: list.length, premiers: FIRST - (moved.length ? 1 : 0), prevoir: (a, b) => traces.prevoir(list.slice(a, b)) });
  const traces = useTracesFil(owner, useMemo(() => list.slice(0, suite.montres), [list, suite.montres]));

  async function cheer(m: api.Moment) {
    const r = await act(m.id, () => api.momentCheer(m.id), { social: false });
    if (!r.ok) return;
    // The server says the new total: the feed is not read again for one tap.
    const v = r.value;
    if (typeof v?.count !== "number") return void qc.invalidateQueries({ queryKey: keys.social(owner) });
    qc.setQueryData<api.SocialOverview>(keys.social(owner), (s) => (s ? { ...s, moments: s.moments.map((x) => (x.id === m.id ? { ...x, cheered: v.cheered === true, cheers: v.count! } : x)) } : s));
  }

  const share = (m: api.Moment) => {
    const name = m.mine ? t("community.common.you") : m.author.name;
    const date = m.visibility === "private" ? t("community.shares.private", { when: when(m.created_at) }) : when(m.created_at);
    const known = m.mine || !!m.author.id, beside = 58 + 46;
    const who = (
      <>
        <Face id={m.mine ? m.author.avatar ?? myFace : m.author.avatar} who={m.mine ? owner : m.author.id} name={m.author.name} />
        <View style={styles.main}><Txt as="row" beside={beside}>{name}</Txt><Txt as="secondary" beside={beside}>{date}</Txt></View>
        <SignePartage m={m} />
      </>
    );
    return (
      <Bande key={m.id} testID={`moment-${m.id}`}>
        {known ? (
          <Tap style={styles.who} accessibilityLabel={`${name}, ${date}`} testID={`moment-who-${m.id}`}
            onPress={() => (m.mine ? setMine(m.id) : onPerson({ id: m.author.id, name: m.author.name, avatar: m.author.avatar, about: { kind: "moment", targetId: m.id, where: "moment" } }))}>{who}</Tap>
        ) : <View style={styles.who}>{who}</View>}
        <CorpsPartage m={m} geste={m.mine ? (m.cheers ? <Recus mot={t("community.shares.received", { count: m.cheers })} testID={`moment-cheers-${m.id}`} /> : null)
          : <Bravo nombre={m.cheers ? Format.number(m.cheers) : ""} donne={m.cheered} titre={plain(m.title)} onPress={busy === m.id ? undefined : () => { void cheer(m); }} testID={`cheer-${m.id}`} />} />
      </Bande>
    );
  };

  return (
    <Screen tab padded={false} refreshing={refreshing} onRefresh={() => { onRefresh(); traces.relire(); }} testID="community-feed" {...suite.defiler}
      longue={list.length && traces.pret ? { lignes: traces.lignes, cle: (m: api.Moment) => m.id, rendre: (m: api.Moment) => <View style={styles.un}>{share(m)}</View>, pied: suite.pied } : null}>
      <View style={styles.body}>
        <WeekOfFriends owner={owner} friends={social.friends} moved={moved} refreshing={refreshing} onPerson={onPerson} onInvite={onInvite} />
        <CircleDigestCard owner={owner} navigation={navigation} />
        {list.length ? (traces.pret ? null : <Skeleton rows={3} />) : social.friends.length ? (
          <>
            <Empty sentence={emptyFeed(moved, social.friends)} action={t("community.shares.shareSession")} onAction={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions" } })} />
            <ShowMyWeek owner={owner} navigation={navigation} />
            {moved.length ? null : <FilAVenir moi={owner} />}
          </>
        ) : (
          <>
            <Section title={t("community.shares.title")} first>
              <Txt>{t("community.shares.invite")}</Txt>
              <PartageExemple />
              <Button icon="userPlus" label={t("community.friends.inviteSomebody")} onPress={onInvite} testID="invite-somebody" />
            </Section>
            <OpenToAll owner={owner} expedition={social.expedition as Expedition} onOpen={onTogether} onByLink={onByLink} />
          </>
        )}
      </View>
      <MySheet owner={owner} moment={traces.lignes.find((m) => m.id === mine) ?? null} onClose={() => setMine(null)} />
    </Screen>
  );
}

/** An empty feed, and my friends do not see my week: where to change that. Said only when this phone knows my choice. */
export function ShowMyWeek({ owner, navigation }: { owner: string; navigation: Props["navigation"] }) {
  const privacy = useQueryClient().getQueryData<{ privacy?: Record<string, boolean> } | null>(keys.profile(owner))?.privacy;
  return privacy?.showStats === false ? <View><Button kind="text" label={t("community.week.showMine")} onPress={() => navigation.navigate("Privacy")} style={styles.showMine} testID="week-show-mine" /><Txt as="secondary">{t("community.week.showWhat")}</Txt></View> : null;
}

/** Without a friend: a challenge that can be joined at once, else one to send by link. */
function OpenToAll({ owner, expedition, onOpen, onByLink }: { owner: string; expedition: Expedition; onOpen: () => void; onByLink: () => void }) {
  const { take, busy } = useShareds(owner);
  const x = sharedOnes(null, null, expedition).find((k) => k.open);
  if (!x) return <Section title={t("community.challenge.launch")}><ListRow visual={<Mark icon="link" framed={false} />} title={t("community.new.lien")} detail={t("community.challenge.byLinkDetail")} onPress={onByLink} last testID="launch-lien" /></Section>;
  return (
    <Section title={t("community.shares.open")}>
      <ListRow visual={<Mark icon="globe" />} title={x.title} detail={sharedLine(x)} onPress={onOpen} last testID="open-to-all" />
      {x.joined ? null : <Button kind="secondary" label={t("community.together.join")} loading={busy === x.id} onPress={() => take(x, true, false)} testID="join-open" />}
    </Section>
  );
}

/** My own share: what it says, taking its track back when it shows one (F41), and taking it back. */
export function MySheet({ owner, moment, onClose, onRemoved }: { owner: string; moment: (api.Moment & { trace?: unknown }) | null; onClose: () => void; /** N8 : le fil de la Cordée se lit à part. */ onRemoved?: (id: string) => void }) {
  const { act, busy } = useAct(owner), qc = useQueryClient();
  const m = useLast(moment);
  if (!m) return null;
  const retirer = async () => { const r = await act(`trace-${m.id}`, () => retirerTrace(qc, owner, m.id), { social: false, done: t("community.shares.traceRemoved") }); if (r.ok) onClose(); };
  const remove = async () => {
    onClose();
    await sheetsClosed();
    Alert.alert(t("community.shares.removeTitle", { title: m.title }), t("community.shares.removeText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("community.shares.removeYes"), style: "destructive", onPress: async () => { const r = await act(`del-${m.id}`, () => api.momentDelete(m.id), { done: t("community.shares.removed") }); if (r.ok) onRemoved?.(m.id); } },
    ]);
  };
  return (
    <LocalSheet visible={!!moment} onClose={onClose} title={t("community.shares.mine")}>
      <View style={styles.sheet} testID="my-share">
        <View style={styles.said}><Txt as="section">{plain(m.title)}</Txt>{m.detail ? <Txt>{plain(m.detail)}</Txt> : null}</View>
        <Txt as="secondary">{[when(m.created_at), m.cheers ? t("community.shares.received", { count: m.cheers }) : ""].filter(Boolean).join(", ")}</Txt>
        <Txt as="secondary">{t(m.trace ? "community.shares.whoTrace" : "community.shares.who")}</Txt>
        {m.trace ? <ListRow title={t("community.shares.removeTrace")} chevron={false} onPress={busy ? undefined : () => { void retirer(); }} testID="remove-trace" /> : null}
        <ListRow title={t("community.shares.remove")} danger chevron={false} last onPress={() => { void remove(); }} testID="remove-share" />
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 },
  who: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52 },
  main: { flex: 1, gap: 2 },
  said: { gap: 4 },
  showMine: { alignSelf: "flex-start", paddingHorizontal: 0 },
  un: { paddingHorizontal: layout.margin },
  sheet: { gap: 16, paddingTop: 8 },
});
