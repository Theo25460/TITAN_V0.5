/* One challenge: its goal, what has been done together, everybody's part, then the answers or the ways out. The server names a member only
   to themselves, their friends and the other player of an invitation link: anybody else is « Participant », without a figure. */
import { useEffect } from "react";
import { Share, StyleSheet, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Alert } from "../../components/Dialog";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { challengeInviteMessage } from "../../lib/invite";
import { Button, ButtonRow } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Face, PartRow, Steps, useLast, useMyFace } from "./parts";
import { useAct } from "./useAct";
import { amount, goalOf, isTogether, me, nameOf, others, partial, portraitOf, total, until } from "./words";

/** What is still missing, in one sentence. */
export function togetherSentence(c: api.Challenge, owner: string): string {
  const done = total(c);
  if (done >= c.target) return t("community.challenge.reached");
  if (partial(c)) return t("community.challenge.atLeast", { value: amount(c.metric, done) });
  if (!others(c, owner).length) return t("community.challenge.nobodyYet");
  return t("community.challenge.missing", { value: amount(c.metric, c.target - done) });
}

export function ChallengeSheet({ owner, friends, challenge, onClose }: { owner: string; friends: api.Friend[]; challenge: api.Challenge | null; onClose: () => void }) {
  const { act, busy, notice, forget } = useAct(owner);
  const linksOn = useServerFlag("screens.duels");
  const face = useMyFace(owner);
  const c = useLast(challenge);
  const id = challenge?.id;
  useEffect(() => { if (id) forget(); }, [id, forget]);
  if (!c) return null;
  const running = c.status === "active", list = [...c.members].sort((a, b) => Number(b.id === owner) - Number(a.id === owner) || (Number(b.progress) || 0) - (Number(a.progress) || 0));
  const respond = (action: "join" | "decline" | "leave", done: string) => act(c.id, () => api.challengeRespond(c.id, action), { sheet: action !== "leave", done, named: action === "join" });
  const answer = (action: "join" | "decline", done: string) => async () => { const r = await respond(action, done); if (r.ok) onClose(); };
  const leave = async () => {
    onClose();
    await sheetsClosed();
    Alert.alert(t("community.challenge.leaveTitle", { title: c.title }), t("community.challenge.leaveText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("community.challenge.leaveYes"), style: "destructive", onPress: () => { void respond("leave", t("community.challenge.left")); } },
    ]);
  };
  // The link is shown once by the server and handed to the sharing window of the phone.
  const link = () => act(`link-${c.id}`, async () => {
    const r = await api.challengeLinkCreate(c.id);
    await Share.share({ message: challengeInviteMessage(c.title, r.token) }).catch(() => {});
  }, { sheet: true, social: false, named: true });
  return (
    <LocalSheet visible={!!challenge} onClose={onClose} title={c.title}>
      <View style={styles.body} testID={`challenge-${c.id}`}>
        <View style={styles.goal}>
          <Txt style={styles.grow}>{running ? `${goalOf(c)}, ${until(c.ends_at)}` : goalOf(c)}</Txt>
          {c.mine ? null : <PlayerSafetyButton target={{ name: c.title, kind: "challenge", targetId: c.id, where: "challenge" }} testID={`safety-challenge-${c.id}`} />}
        </View>
        {isTogether(c) ? <View style={styles.together}><Steps value={total(c)} max={c.target} label={t("community.challenge.progressTogether")} /><Txt>{togetherSentence(c, owner)}</Txt></View> : null}
        <View>
          {list.map((m, i) => {
            const mine = m.id === owner, known = m.status === "joined" && m.progress !== null && m.progress !== undefined;
            return <PartRow key={m.id ?? `someone-${i}`} testID={`member-${m.id ?? i}`} face={<Face id={mine ? face : portraitOf(m.id, friends)} who={mine ? owner : m.id} name={nameOf(m, owner)} />} name={nameOf(m, owner)} detail={m.status === "invited" ? t("community.challenge.invited") : undefined}
              value={known ? m.progress : null} max={c.target} amount={known ? amount(c.metric, m.progress) : undefined} label={t("community.challenge.progressOf", { name: nameOf(m, owner) })} mine={mine} last={i === list.length - 1} />;
          })}
        </View>
        {running && c.my_status === "invited" ? (
          <ButtonRow buttons={[
            { label: t("community.challenge.accept"), loading: busy === c.id, onPress: answer("join", t("community.challenge.accepted")), testID: `sheet-accept-${c.id}` },
            { label: t("community.challenge.refuse"), kind: "secondary", disabled: !!busy, onPress: answer("decline", t("community.challenge.refused")), testID: `sheet-refuse-${c.id}` },
          ]} />
        ) : null}
        {running && c.mine && linksOn ? <Button kind="secondary" icon="share" label={t("community.links.invite")} loading={busy === `link-${c.id}`} onPress={link} testID={`challenge-link-${c.id}`} /> : null}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
        {running && c.my_status === "joined" && me(c, owner) ? <Button kind="text" label={t("community.challenge.leave")} disabled={!!busy} onPress={() => { void leave(); }} testID={`leave-${c.id}`} /> : null}
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingTop: 8 },
  goal: { flexDirection: "row", alignItems: "center", gap: 8 },
  grow: { flex: 1 },
  together: { gap: 10 },
});
