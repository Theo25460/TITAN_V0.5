/* One cordée: a route walked together, each with their own sport (behind screens.cordee). How far, who, then what can be done. The server
   counts (titan_cordees_v1); somebody I do not know is « Membre de la cordée », without a figure. One full button on the page. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useLayoutEffect, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { Format } from "../../core";
import { Cordee, type CordeeState, type CordeeSuiteAction, type CordeeTurn } from "../../core/cordee";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { COMMUNE_FLAG } from "../../data/commune";
import { useServerFlag } from "../../data/flags";
import { useSocial } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { memberName } from "../../i18n/cordee";
import { challengeInviteUrl } from "../../lib/invite";
import type { RootParams } from "../../navigation/types";
import { useSpace } from "../../theme/space";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Lac } from "../../ui/Lac";
import { Empty, Progress, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { cordeeRefusal, HandoverSheet, Landscape, pitches, plain, ProposeSheet, RulesSheet, StorySheet } from "./CordeeSheets";
import { Face, PartRow, useMyFace } from "./parts";
import { cordeeKey, useCordees, useFlagsState } from "./reads";
import { useAct } from "./useAct";
import { days, left, longDay, portraitOf } from "./words";

type Props = NativeStackScreenProps<RootParams, "Cordee">;
type Say = { title: string; message: string };

export function CordeeScreen({ route, navigation }: Props) {
  useLocale();
  const owner = useOwner();
  const cordees = useCordees(owner), flags = useFlagsState(owner);
  const c = cordees.list.find((x) => x.id === route.params.id) ?? null;
  const name = c ? Cordee.explain(c).route.name : t("community.cordee.name");
  useLayoutEffect(() => { navigation.setOptions({ title: name }); }, [navigation, name]);
  const back = () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "defis" } });
  return (
    <Screen padded={false} space="cercle" refreshing={false} onRefresh={() => { void cordees.refetch(); }}>
      <View style={styles.page}>
        {c ? <Page key={c.id} c={c} owner={owner} onLeft={back} />
          : cordees.failed || flags.failed ? <ErrorState title={t("community.cordee.error")} error={cordees.error} onRetry={() => { void (flags.failed ? flags : cordees).refetch(); }} />
          : cordees.loading || flags.loading ? <Skeleton rows={5} />
          : <Empty image={<Lac />} sentence={t("community.cordee.gone")} action={t("community.views.defis")} onAction={back} />}
      </View>
    </Screen>
  );
}

function Page({ c, owner, onLeft }: { c: CordeeState; owner: string; onLeft: () => void }) {
  const say = useMessage();
  const { act, busy, notice, forget } = useAct(owner, cordeeRefusal);
  const [sheet, setSheet] = useState<"story" | "rules" | "propose" | "handover" | null>(null);
  const commune = useServerFlag(COMMUNE_FLAG);
  // Once the shared Cordée (N8) is open, these routes go to their end and no new one starts: the structure takes over.
  const suiteOn = useServerFlag("screens.cordee_suite") && !commune;
  const words = Cordee.explain(c), active = c.status === "active", inside = c.myStatus === "joined", relay = Cordee.relay(c), suite = active ? null : Cordee.suite(c);
  const close = () => setSheet(null);
  /** The gesture, then what the server's answer means, in the module's words. */
  const run = async (id: string, fn: () => Promise<unknown>, options: { done?: string; words?: (r: never) => Say; sheet?: boolean; named?: boolean } = {}) => {
    const r = await act(id, fn, { done: options.done, social: false, read: [cordeeKey(owner)], sheet: options.sheet, named: options.named });
    const said = r.ok ? options.words?.(r.value as never) : null;
    if (said) say({ text: [said.title, said.message].filter(Boolean).join(". ") });
    return r;
  };
  const respond = (action: "join" | "decline", done: string) => run("respond", () => api.challengeRespond(c.id, action), { done, named: action === "join" });
  const turn = (action: CordeeTurn, to: string | null = null) => run("relay", () => api.cordeeRelayTurn(owner, c.id, action, to), { words: (r) => Cordee.turnResult(r, action), sheet: action === "handover" });
  const leave = () => Alert.alert(t("community.cordee.leaveTitle"), Cordee.LEAVE, [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("community.cordee.leaveYes"), style: "destructive", onPress: async () => { const r = await run("leave", () => api.challengeRespond(c.id, "leave"), { done: t("community.cordee.left") }); if (r.ok) onLeft(); } },
  ]);
  const link = () => run("link", async () => {
    const r = await api.challengeLinkCreate(c.id);
    await Share.share({ message: t("community.share.cordee", { url: challengeInviteUrl(r.token) }) }).catch(() => {});
  }, { named: true });
  const share = () => run("share", () => api.momentShare({ kind: "challenge", title: t("community.cordee.shareTitle", { route: words.route.name }), detail: t("community.cordee.shareDetail", { n: c.joined, total: c.total }), visibility: "friends" }), { done: t("community.cordee.shared"), named: true });

  // The flag closed: only my own open proposal can still be taken back.
  const proposals = !suite ? [] : suiteOn ? suite.proposals : suite.proposals.filter((p) => p.actions.some((a) => a.action === "withdraw"));
  const firstYes = proposals.find((p) => p.actions.some((a) => a.action === "accept"));
  const suiteShown = !!suite && (suiteOn || proposals.length > 0);
  const answer = (id: string, action: CordeeSuiteAction) => run("suite", () => api.cordeeSuite(owner, c.id, action, { suite: id }), { words: (r) => Cordee.suiteResult(r, action), named: action === "accept" });
  const full = suiteShown && (!!firstYes || (suiteOn && suite!.can));
  return (
    <>
      <View testID={`cordee-${c.id}`} style={styles.sections}>
        <Landscape route={c.route} wide />
        {active && c.myStatus === "invited" ? (
          <ButtonRow buttons={[
            { label: t("community.cordee.join"), loading: busy === "respond", onPress: () => respond("join", t("community.cordee.joined")), testID: `cordee-join-${c.id}` },
            { label: t("community.cordee.refuse"), kind: "secondary", disabled: !!busy, onPress: () => respond("decline", t("community.challenge.refused")), testID: `cordee-decline-${c.id}` },
          ]} />
        ) : null}

        <View style={styles.group}>
          <View style={styles.head}><Txt as="section" style={styles.grow}>{pitches(c)}</Txt><Txt as="secondary">{c.status === "summited" ? t("community.cordee.summit") : active ? left(days(c.endsAt)) : t("community.cordee.ended")}</Txt></View>
          <Progress value={c.total} max={Math.max(1, c.target)} label={t("community.cordee.progress")} tone="space" />
          {active ? <><Txt>{words.goal}</Txt><Txt testID={`cordee-mine-${c.id}`}>{words.mine}</Txt></> : null}
          {words.kept ? <Txt as="secondary" testID={`cordee-kept-${c.id}`}>{words.kept}</Txt> : null}
          {words.together ? <Txt as="secondary" testID={`cordee-alone-${c.id}`}>{words.together}</Txt> : null}
          <Camps c={c} names={words.route.camps.map(([name]) => name)} />
        </View>

        {suiteShown ? (
          <Section title={t("community.cordee.suite")}>
            <View style={styles.group} testID={`cordee-suite-${c.id}`}>
              {suiteOn ? <Txt testID={`cordee-suite-hint-${c.id}`}>{plain(suite!.hint)}</Txt> : null}
              {suiteOn && suite!.choice ? <Txt testID={`cordee-suite-choice-${c.id}`}>{plain(suite!.choice)}</Txt> : null}
              {proposals.map((p) => (
                <View key={p.id} style={styles.proposal} testID={`cordee-proposal-${p.id}`}>
                  <Txt as="row">{plain(p.title)}</Txt>
                  <Txt as="secondary">{plain(p.by)}</Txt>
                  <Txt as="secondary" testID={`cordee-proposal-counts-${p.id}`}>{plain(p.counts)}</Txt>
                  {p.accepted ? <Txt as="secondary" testID={`cordee-proposal-accepted-${p.id}`}>{plain(p.accepted)}</Txt> : null}
                  {p.mine ? <Txt as="secondary" testID={`cordee-proposal-mine-${p.id}`}>{plain(p.mine)}</Txt> : null}
                  {p.expiresAt ? <Txt as="secondary">{t("community.cordee.openUntil", { date: longDay(p.expiresAt) })}</Txt> : null}
                  {p.actions.length ? <ButtonRow buttons={p.actions.map((a) => ({ label: a.label, kind: a.action === "accept" && p === firstYes ? "primary" as const : "secondary" as const, disabled: !!busy, onPress: () => answer(p.id, a.action), testID: `cordee-proposal-${a.action}-${p.id}` }))} /> : null}
                </View>
              ))}
              {suiteOn && suite!.can ? <Button kind={firstYes ? "secondary" : "primary"} label={suite!.label} disabled={!!busy} onPress={() => { forget(); setSheet("propose"); }} testID={`cordee-suite-propose-${c.id}`} /> : null}
            </View>
          </Section>
        ) : null}

        {c.status === "summited" && c.earned ? (
          <View style={styles.group}>
            <Button kind={full ? "secondary" : "primary"} icon="share" label={t("community.cordee.share")} loading={busy === "share"} onPress={share} testID={`cordee-share-${c.id}`} />
            <Button kind="secondary" icon="medal" label={t("community.cordee.wear", { title: words.title })} loading={busy === "wear"} onPress={() => run("wear", () => api.wearTitle(owner, `cordee:${c.route}`), { done: t("community.cordee.worn") })} testID={`cordee-wear-${c.id}`} />
          </View>
        ) : null}

        <Section title={t("community.cordee.members")}>
          <Members c={c} owner={owner} />
          {active && inside && c.mine ? <Button kind="secondary" icon="link" label={t("community.links.invite")} loading={busy === "link"} onPress={link} testID={`cordee-link-${c.id}`} /> : null}
        </Section>

        {relay ? (
          <Section title={relay.name}>
            <View style={styles.group} testID={`cordee-relay-${c.id}`}>
              <Txt testID={`cordee-relay-shared-${c.id}`}>{relay.shared}</Txt>
              {relay.holder ? <Txt testID={`cordee-relay-holder-${c.id}`}>{relay.holder}</Txt> : null}
              {relay.handover ? <Txt testID={`cordee-relay-handover-${c.id}`}>{relay.handover}</Txt> : null}
              <Txt as="secondary" testID={`cordee-relay-mine-${c.id}`}>{relay.mine}</Txt>
              {relay.turns.some((x) => x.action === "take") ? <Txt as="secondary" testID={`cordee-relay-optional-${c.id}`}>{t("community.cordee.optional", { hours: Cordee.RULE.holdHours })}</Txt> : null}
              {relay.can && relay.label ? <Button label={relay.label} loading={busy === "relay"} disabled={!!busy} onPress={() => run("relay", () => api.cordeeRelay(owner, c.id, relay.can!), { words: (r) => Cordee.relayResult(r, relay.can!) })} testID={`cordee-relay-${relay.can}-${c.id}`} /> : null}
              {relay.turns.map((x) => <Button key={x.action} kind="secondary" label={x.label} disabled={!!busy} testID={`cordee-turn-${x.action}-${c.id}`} onPress={() => { if (x.action === "handover") { forget(); setSheet("handover"); return undefined; } return turn(x.action); }} />)}
            </View>
          </Section>
        ) : null}

        <View>
          {!active && Cordee.story(c).length ? <Button kind="text" label={t("community.cordee.story")} onPress={() => setSheet("story")} testID={`cordee-story-open-${c.id}`} style={styles.start} /> : null}
          <Button kind="text" label={t("community.cordee.count")} onPress={() => setSheet("rules")} testID="cordee-rules-open" style={styles.start} />
          {active && inside ? <Button kind="text" label={t("community.cordee.leave")} disabled={!!busy} onPress={leave} testID={`cordee-leave-${c.id}`} style={styles.start} /> : null}
        </View>
      </View>
      <StorySheet c={c} visible={sheet === "story"} onClose={close} />
      <RulesSheet c={c} visible={sheet === "rules"} onClose={close} />
      <ProposeSheet owner={owner} c={c} visible={sheet === "propose"} onClose={close} />
      <HandoverSheet id={c.id} choices={relay?.choices ?? []} visible={sheet === "handover"} busy={busy === "relay"} notice={notice} onClose={close} onSubmit={(to) => { void turn("handover", to).then((r) => { if (r.ok) close(); }); }} />
    </>
  );
}

function Camps({ c, names }: { c: CordeeState; names: string[] }) {
  const space = useSpace();
  return (
    <View accessibilityLabel={t("community.cordee.camps")} testID={`cordee-camps-${c.id}`}>
      {names.map((name, i) => {
        const reached = i < c.camps, at = Math.ceil((c.target * (i + 1)) / names.length);
        return (
          <View key={name} accessible accessibilityLabel={[name, reached ? t("community.cordee.reached") : "", Format.number(at)].filter(Boolean).join(", ")} style={styles.camp}>
            <View style={[styles.mark, reached && { backgroundColor: space.accent }]}>
              {reached ? <Icon name="check" size={18} color={space.ink} strokeWidth={2} /> : i === names.length - 1 ? <Icon name="flag" size={18} color={colors.tx2} /> : <Txt as="label">{String(i + 1)}</Txt>}
            </View>
            <Txt style={styles.grow} tone={reached || i === c.camps ? "default" : "secondary"}>{name}</Txt>
            <Txt as="secondary">{Format.number(at)}</Txt>
          </View>
        );
      })}
    </View>
  );
}

function Members({ c, owner }: { c: CordeeState; owner: string }) {
  const friends = useSocial().data?.friends ?? [];
  const mine = useMyFace(owner);
  return (
    <View testID="cordee-members">
      {c.members.map((m, i) => {
        const name = m.me ? t("community.common.you") : memberName(m.name, t("community.cordee.somebody")), known = m.status === "joined" && m.pitches !== null && m.pitches !== undefined;
        return <PartRow key={m.id ?? `someone-${i}`} face={<Face id={m.me ? mine : portraitOf(m.id, friends)} who={m.me ? owner : m.id} name={name} />} name={name} detail={m.status === "invited" ? t("community.challenge.invited") : undefined}
          value={known ? m.pitches : null} max={Math.max(1, c.share)} amount={known ? Format.number(m.pitches!) : undefined} label={t("community.challenge.progressOf", { name })} mine={m.me} last={i === c.members.length - 1}
          control={!m.me && m.id ? <PlayerSafetyButton target={{ userId: m.id, name: m.name, where: "cordee" }} testID={`safety-cordee-${m.id}`} /> : undefined} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 8 },
  sections: { gap: 24 },
  group: { gap: 12 },
  head: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12 },
  grow: { flex: 1 },
  proposal: { gap: 4, paddingTop: 8 },
  camp: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 40 },
  mark: { width: 28, height: 28, borderRadius: radius.r1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
  start: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
