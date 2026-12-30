/* Défis: what waits for my answer first, then what I am in, « Avec tout TITAN », how to launch one, and what is over. One block at most
   (the duo, or what we do together and ends first), the rest in rows of two figures; each opens its sheet or its page. */
import { type ReactNode, useState } from "react";
import { StyleSheet, View } from "react-native";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Screen } from "../../components/Screen";
import { Cordee, type CordeeState } from "../../core/cordee";
import * as api from "../../data/api";
import { useQueryClient } from "@tanstack/react-query";
import { COMMUNE_FLAG } from "../../data/commune";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { useRangCairn } from "../commune/Cairn";
import { useVueDefis } from "../commune/Defis";
import { useVueMemes } from "../commune/Memes";
import { ChallengeLinkCard } from "./ChallengeLinkCard";
import { ChallengeSheet, togetherSentence } from "./ChallengeSheet";
import { CordeeFormSheet, cordeeRefusal, Landscape, pitches } from "./CordeeSheets";
import { DuoInviteSheet, DuoSheet, duoActs, duoWords } from "./Duo";
import { NewChallengeSheet, type ChallengeKind } from "./NewChallengeSheet";
import { Answer, Face, Failed, GroupBlock, Mark, type Received, useMyFace } from "./parts";
import type { Person } from "./PersonSheet";
import { cordeeKey, duoKey, useCordees, useDuo, useShared } from "./reads";
import { sharedLine, sharedOnes, SharedRow, type Expedition, type Shared } from "./TogetherSheet";
import { useAct } from "./useAct";
import { amount, days, firstName, goalOf, isTogether, joined, left, lower, me, others, portraitOf, togetherName, total, until } from "./words";

/* i18n-dynamic: "community.new." (the three ways of launching a challenge) */
const FIRST = 3;
type Row = { id: string; el: (last: boolean, open: (next: () => void) => void) => ReactNode };
type SheetName = "all" | "over" | "duo" | "duo-invite" | "cordee" | null;
type Props = {
  owner: string; social: api.SocialOverview; refreshing: boolean; onRefresh: () => Promise<unknown> | void; navigation: { navigate: (name: string, params?: object) => void };
  /** The code of a challenge's link, opened from outside. */ token: string | null; onToken: () => void;
  onPerson: (p: Person) => void; onInvite: () => void; onTogether: () => void;
};

/** Is there somebody to set off again with? A finished cordée whose group is choosing its next route stays among those in progress. */
const choosing = (c: CordeeState, suiteOn: boolean) => c.status !== "active" && suiteOn && !!Cordee.suite(c)?.proposals.some((p) => p.actions.some((a) => a.action === "accept"));

export function Challenges({ owner, social, refreshing, onRefresh, navigation, token, onToken, onPerson, onInvite, onTogether }: Props) {
  const qc = useQueryClient();
  const { act, busy } = useAct(owner, cordeeRefusal);
  const duo = useDuo(owner);
  const cordees = useCordees(owner);
  const commune = useServerFlag(COMMUNE_FLAG), neufs = useVueDefis(owner, navigation), cairn = useRangCairn(owner, navigation), memes = useVueMemes(owner, navigation);
  const shared = useShared(owner);
  // Quand la Cordée est ouverte (N8), ces routes vont à leur fin et aucune nouvelle ne part.
  const suiteOn = useServerFlag("screens.cordee_suite") && !commune;
  const myFace = useMyFace(owner);
  const [open, setOpen] = useState<string | null>(null);
  const [sheet, setSheet] = useState<SheetName>(null);
  const [kind, setKind] = useState<ChallengeKind | null>(null);
  const close = () => setSheet(null);
  /** From a sheet to the next: iPhone shows one window at a time. */
  const from = (next: () => void) => { close(); void sheetsClosed().then(next); };
  const now = (next: () => void) => next();
  const { friends } = social;
  const d = duo.data;
  const acts = duoActs(owner, act);

  /* ---------- What waits for an answer ---------- */
  const received: Received[] = commune ? [...neufs.recus, ...memes.recus] : [];
  if (d?.status === "pending" && d.role === "invitee") received.push({
    id: "duo", face: <Face id={portraitOf(d.partner.id, friends)} who={d.partner.id} name={d.partner.name} />, title: t("community.duo.invites", { name: firstName(d.partner.name) }), detail: t("community.duo.rules"),
    yes: { label: t("community.duo.accept"), onPress: () => acts.respond(d.id, true), testID: "duo-accept" }, no: { label: t("community.duo.refuse"), onPress: () => acts.respond(d.id, false), testID: "duo-refuse" },
    control: <PlayerSafetyButton target={{ userId: d.partner.id, name: d.partner.name, where: "duo_invite" }} testID="safety-duo-invite" />,
  });
  const respond = (id: string, action: "join" | "decline", done: string, cordee = false) => act(id, () => api.challengeRespond(id, action), { done, read: cordee ? [cordeeKey(owner)] : [], social: !cordee, named: action === "join" });
  for (const c of social.challenges.filter((x) => x.status === "active" && x.my_status === "invited")) {
    const by = others(c, owner)[0] ?? c.members.find((m) => m.id && m.id !== owner);
    received.push({
      id: c.id, face: by ? <Face id={portraitOf(by.id, friends)} who={by.id} name={by.name} /> : <Mark icon="flag" />, detail: `${goalOf(c)}, ${lower(left(days(c.ends_at)))}`,
      title: by ? t(isTogether(c) ? "community.challenge.invitesTogether" : "community.challenge.invites", { name: firstName(by.name) }) : t("community.challenge.invitesSomebody"),
      yes: { label: t("community.challenge.accept"), onPress: () => respond(c.id, "join", t("community.challenge.accepted")), testID: `accept-${c.id}` },
      no: { label: t("community.challenge.refuse"), onPress: () => respond(c.id, "decline", t("community.challenge.refused")), testID: `refuse-${c.id}` },
      control: c.mine ? undefined : <PlayerSafetyButton target={{ name: c.title, kind: "challenge", targetId: c.id, where: "challenge" }} testID={`safety-challenge-${c.id}`} />,
    });
  }
  for (const c of cordees.list.filter((x) => x.status === "active" && x.myStatus === "invited")) received.push({
    id: c.id, face: <Landscape route={c.route} />, title: t("community.cordee.invitation"), detail: `${Cordee.explain(c).route.name}, ${lower(left(days(c.endsAt)))}`,
    yes: { label: t("community.cordee.join"), onPress: () => respond(c.id, "join", t("community.cordee.joined"), true), testID: `cordee-join-${c.id}` },
    no: { label: t("community.cordee.refuse"), onPress: () => respond(c.id, "decline", t("community.challenge.refused"), true), testID: `cordee-decline-${c.id}` },
  });
  const waits = received.length > 0 || !!token;

  /* ---------- What I am in ---------- */
  const running = social.challenges.filter((c) => c.status === "active" && c.my_status === "joined").sort((a, b) => a.ends_at.localeCompare(b.ends_at));
  // Un duo commencé avant la Cordée garde sa place jusqu'à sa fin ; sinon le défi à deux passe devant, avec ses deux versants.
  // F18 : la même séance passe avant lui, trois jours durant.
  const meme = commune ? memes.carte : null, versants = commune && d?.status !== "active" && !waits && !meme ? neufs.devant : null;
  const first = d?.status === "active" || waits || commune ? null : running.find(isTogether) ?? null;
  const rows: Row[] = commune ? [...memes.rangs, ...neufs.rangs(!!versants)] : [];
  // « Pierre après pierre » (F15), derrière son propre drapeau : en tête une fois sa mesure choisie, sinon avec ce qui se lance.
  if (cairn?.enCours) rows.unshift({ id: "cairn", el: cairn.el });
  if (d?.status === "pending" && d.role !== "invitee") rows.push({ id: "duo", el: (last, to) => <ListRow key="duo" visual={<Face id={portraitOf(d.partner.id, friends)} who={d.partner.id} name={d.partner.name} />} title={t("community.duo.sent", { name: firstName(d.partner.name) })} detail={t("community.friends.waiting")} onPress={() => to(() => setSheet("duo"))} last={last} testID="duo-open" /> });
  const page = (id: string) => () => navigation.navigate("Cordee", { id });
  for (const c of cordees.list.filter((x) => (x.status === "active" && x.myStatus === "joined") || choosing(x, suiteOn))) rows.push({
    id: c.id, el: (last, to) => <ListRow key={c.id} visual={<Landscape route={c.route} />} title={Cordee.explain(c).route.name} detail={choosing(c, suiteOn) ? t("community.cordee.again") : `${pitches(c)}, ${lower(left(days(c.endsAt)))}`} onPress={() => to(page(c.id))} last={last} testID={`cordee-${c.id}`} />,
  });
  for (const c of running.filter((x) => x !== first)) {
    const best = others(c, owner).sort((a, b) => (Number(b.progress) || 0) - (Number(a.progress) || 0))[0], who = best ?? c.members.find((m) => m.id && m.id !== owner);
    const mine = `${t("community.common.you")} ${amount(c.metric, me(c, owner)?.progress)}`;
    const score = isTogether(c) ? t("community.challenge.score", { done: amount(c.metric, total(c)), goal: amount(c.metric, c.target) }) : best ? `${mine}, ${firstName(best.name)} ${amount(c.metric, best.progress)}` : mine;
    rows.push({ id: c.id, el: (last, to) => <ListRow key={c.id} visual={who ? <Face id={portraitOf(who.id, friends)} who={who.id} name={who.name} /> : <Mark icon="bolt" />} title={c.title} detail={score} onPress={() => to(() => setOpen(c.id))} last={last} testID={`challenge-open-${c.id}`} /> });
  }

  /* ---------- What is over ---------- */
  const over: (Row & { at: string })[] = social.challenges.filter((c) => c.status === "ended" && c.my_status === "joined").map((c) => {
    const done = isTogether(c) ? total(c) : Number(me(c, owner)?.progress) || 0, ok = done >= c.target;
    return { id: c.id, at: c.ends_at, el: (last, to) => <ListRow key={c.id} visual={<Mark icon={ok ? "trophy" : "flag"} />} title={ok ? t("community.challenge.won", { title: c.title }) : c.title} detail={t("community.challenge.result", { value: amount(c.metric, done), goal: amount(c.metric, c.target) })} onPress={() => to(() => setOpen(c.id))} last={last} testID={`challenge-open-${c.id}`} /> };
  });
  for (const c of cordees.list.filter((x) => x.status !== "active" && !choosing(x, suiteOn))) over.push({ id: c.id, at: c.endsAt, el: (last, to) => <ListRow key={c.id} visual={<Mark icon={c.status === "summited" ? "trophy" : "flag"} />} title={Cordee.explain(c).route.name} detail={c.status === "summited" ? t("community.cordee.summit") : pitches(c)} onPress={() => to(page(c.id))} last={last} testID={`cordee-${c.id}`} /> });
  if (commune) over.push(...neufs.finis, ...memes.finies);
  over.sort((a, b) => b.at.localeCompare(a.at));
  const past = d?.status === "none" ? d.last ?? null : null;
  if (past) {
    const name = past.partner?.name ? firstName(past.partner.name) : "", again = !commune && past.partner && d?.status === "none" && d.friends.some((f) => f.id === past.partner?.id) ? past.partner.id : null;
    over.unshift({ id: "duo-last", at: "", el: () => (
      <View key="duo-last" testID="duo-last">
        <ListRow visual={<Mark icon={past.reached ? "trophy" : "flag"} />} title={name ? t(past.reached ? "community.duo.wonWith" : "community.duo.overWith", { name }) : t(past.reached ? "community.duo.won" : "community.duo.over")} detail={t("community.challenge.result", { value: t("common.days", { count: past.together }), goal: String(past.target) })} last />
        {again ? <Button kind="secondary" label={t("community.duo.again", { name })} loading={busy === "duo"} onPress={() => acts.invite(again)} testID="duo-again" /> : null}
      </View>
    ) });
  }

  const tout = sharedOnes(shared.quest, shared.goal, social.expedition as Expedition), dedans = (k: Shared) => k.id === "expedition" && k.open && k.joined;
  // La quête commune et l'objectif mondial cèdent la place à l'ouvrage (N8) : une expédition déjà rejointe va à sa fin, les résultats restent.
  const all = commune ? tout.filter(dedans) : tout, archives = commune ? tout.filter((k) => k.joined && !dedans(k)) : [];
  const seen = rows.slice(0, FIRST), shown = d?.status === "active" || !!first || !!versants || !!meme;
  const refresh = () => { void onRefresh(); void qc.refetchQueries({ queryKey: duoKey(owner), type: "active" }); void cordees.refetch(); void shared.refetch(); if (commune) { void neufs.lue.relire(); if (memes.ouverte) void memes.lue.relire(); } };
  const starts: { kind: ChallengeKind; icon: "group" | "bolt" | "link"; detail: string }[] = [
    { kind: "ensemble", icon: "group", detail: t("community.challenge.togetherDetail") }, { kind: "face", icon: "bolt", detail: t("community.challenge.faceDetail") }, { kind: "lien", icon: "link", detail: t("community.challenge.byLinkDetail") },
  ];
  return (
    <Screen tab padded={false} refreshing={refreshing} onRefresh={refresh} testID="community-challenges">
      <View style={styles.body}>
        {token ? <ChallengeLinkCard owner={owner} token={token} onDone={onToken} /> : null}
        {received.length ? <View style={styles.received}>{received.map((r, i) => <Answer key={r.id} testID={`received-${r.id}`} item={r} first={i === 0 && !token} busy={!!busy || neufs.occupe || memes.occupe} />)}</View> : null}

        {commune && neufs.lue.panne ? <Failed text={t("commune.defis.erreur")} onRetry={() => { void neufs.lue.relire(); }} /> : commune && memes.lue.panne ? <Failed text={t("commune.meme.erreur")} onRetry={() => { void memes.lue.relire(); }} /> : null}
        <View style={styles.block}>
          {meme}
          {versants}
          {d?.status === "active" ? <GroupBlock testID="duo-open" title={duoWords(d).title} left={left(d.daysLeft)} faces={[{ id: myFace, who: owner }, { id: portraitOf(d.partner.id, friends), who: d.partner.id, name: d.partner.name }]} value={d.together} max={Math.max(1, d.target)} label={t("community.duo.bar")} sentence={duoWords(d).sentence} onPress={() => setSheet("duo")} />
            : first ? <GroupBlock testID={`challenge-open-${first.id}`} title={togetherName(first)} left={left(days(first.ends_at))} faces={joined(first).map((m) => ({ id: m.id === owner ? myFace : portraitOf(m.id, friends), who: m.id, name: m.name }))} value={total(first)} max={first.target} label={t("community.challenge.progressTogether")} sentence={togetherSentence(first, owner)} onPress={() => setOpen(first.id)} /> : null}
          {!shown && !rows.length && !waits && duo.known && !cordees.failed && !cordees.loading && !(commune && (neufs.lue.attend || neufs.lue.panne || memes.lue.attend || memes.lue.panne)) ? <Txt testID="no-challenge">{t(!commune ? "community.challenge.none" : friends.length ? "commune.defis.vide" : "commune.defis.videSeul")}</Txt> : null}
          <View>
            {seen.map((r, i) => r.el(i === seen.length - 1 && !all.length, now))}
            <SharedRow all={all} onPress={onTogether} last />
          </View>
          {duo.failed ? <Failed text={t("community.duo.error")} onRetry={() => { void duo.refetch(); }} /> : null}
          {cordees.failed ? <Failed text={t("community.cordee.error")} onRetry={() => { void cordees.refetch(); }} /> : null}
          {shared.failed && !all.length && !commune ? <Failed text={t("community.together.error")} onRetry={() => { void shared.refetch(); }} /> : null}
          {rows.length > seen.length ? <Button kind="text" label={t("community.challenge.all", { count: rows.length })} onPress={() => setSheet("all")} testID="challenges-all" /> : null}
        </View>

        <View style={styles.section}>
          <Txt as="section">{t("community.challenge.launch")}</Txt>
          {commune ? (<>
            {friends.length ? null : <Button kind="secondary" icon="userPlus" label={t("community.friends.inviteSomebody")} onPress={onInvite} testID="invite-somebody" />}
            <View>{cairn && !cairn.enCours ? cairn.el(!friends.length) : null}{friends.length ? <>{memes.entree}{neufs.formats}</> : null}</View>
          </>) : <View>{starts.map((s, i) => <ListRow key={s.kind} visual={<Mark icon={s.icon} framed={false} />} title={t(`community.new.${s.kind}`)} detail={s.detail} onPress={() => setKind(s.kind)} last={i === starts.length - 1} testID={`launch-${s.kind}`} />)}</View>}
        </View>

        {over.length || archives.length ? (
          <View style={styles.section}>
            <View style={styles.head}><Txt as="section" style={styles.grow}>{t("community.challenge.over")}</Txt><Button kind="text" label={t("community.challenge.seeAll")} onPress={() => setSheet("over")} testID="over-all" /></View>
            {waits ? null : over[0]?.el(true, now)}
          </View>
        ) : null}
      </View>

      <LocalSheet visible={sheet === "all"} tall onClose={close} title={t("community.challenge.yours")}><View>{rows.map((r, i) => r.el(i === rows.length - 1, from))}</View></LocalSheet>
      <LocalSheet visible={sheet === "over"} tall onClose={close} title={t("community.challenge.over")}><View>{over.map((r, i) => r.el(i === over.length - 1, from))}</View>{archives.length ? <Section title={t("commune.defis.archives")}><View testID="defis-archives">{archives.map((k, i) => <ListRow key={k.id} visual={<Mark icon="globe" />} title={k.title} detail={`${sharedLine(k)}. ${t("community.together.mine", { value: amount("effort_minutes", k.mine) })}`} last={i === archives.length - 1} testID={`archive-${k.id}`} />)}</View></Section> : null}</LocalSheet>
      <ChallengeSheet owner={owner} friends={friends} challenge={social.challenges.find((c) => c.id === open) ?? null} onClose={() => setOpen(null)} />
      <DuoSheet owner={owner} duo={d} visible={sheet === "duo"} onClose={close} onPerson={onPerson} />
      {commune ? <>{neufs.feuilles}{memes.feuilles}</> : <><DuoInviteSheet owner={owner} friends={d?.status === "none" ? d.friends : []} visible={sheet === "duo-invite"} onClose={close} />
      <CordeeFormSheet owner={owner} friends={friends} visible={sheet === "cordee"} onClose={close} />
      <NewChallengeSheet kind={kind} onClose={() => setKind(null)} onInvite={onInvite} onKind={setKind} onDuo={d?.status === "none" ? () => setSheet("duo-invite") : undefined} onCordee={cordees.open ? () => setSheet("cordee") : undefined} /></>}
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 20 },
  received: { gap: 8 },
  block: { gap: 12 },
  section: { gap: 4, marginTop: 8 },
  head: { flexDirection: "row", alignItems: "center" },
  grow: { flex: 1 },
});
