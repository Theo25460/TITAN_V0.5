/* One person: what they share, challenge them, remove, block, report. The only place where these gestures are, for a friend as for
   someone read in the feed. What a friend did not choose to show is not mentioned. */
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View, StyleSheet } from "react-native";
import { Alert } from "../../components/Dialog";
import { usePlayerSafety, type SafetyTarget } from "../../components/PlayerSafety";
import { Format } from "../../core";
import * as api from "../../data/api";
import { COMMUNE_FLAG, communeKey, type Fil, useSansCompte } from "../../data/commune";
import { useServerFlag } from "../../data/flags";
import { useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { blockPlayer } from "../../lib/community";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { ProfilDe } from "../commune/Profil";
import { type Proposer, ProposerSheet } from "../commune/Sorties";
import { Face, useLast } from "./parts";
import { useAct } from "./useAct";
import { lower } from "./words";

const AUCUN: api.Friend[] = [];
export type Person = { id: string; name: string; avatar?: string | null; /** What was read when the sheet opened: that content is reported. */ about?: Pick<SafetyTarget, "kind" | "targetId" | "where"> };

export function PersonSheet({ person, onClose, onChallenge }: { person: Person | null; onClose: () => void; onChallenge?: (id: string) => void }) {
  const safety = usePlayerSafety();
  const { act, busy } = useAct(safety.owner);
  const qc = useQueryClient();
  const social = useSocial().data, amis = useSansCompte(safety.owner, social?.friends ?? AUCUN);
  const commune = useServerFlag(COMMUNE_FLAG), [proposer, setProposer] = useState<Proposer>(null);
  const p = useLast(person);
  if (!p) return null;
  const friend = amis.find((f) => f.id === p.id);
  const shares = (social?.moments ?? []).filter((m) => !m.mine && m.author.id === p.id).slice(0, 3);
  const where = p.about?.where ?? "friends";
  // A question is asked once the sheet has left: iPhone shows one window at a time.
  const after = (next: () => void) => async () => { onClose(); await sheetsClosed(); next(); };
  /** Ses partages quittent aussi les pages du Fil déjà ouvertes, avant toute relecture (N8). */
  const partie = <T extends { ok: boolean }>(r: T) => {
    if (!commune || !r.ok) return r;
    qc.setQueriesData<Fil>({ queryKey: communeKey(safety.owner, "fil") }, (v) => (v ? { ...v, moments: v.moments.filter((m) => m.mine || m.author.id !== p.id) } : v));
    void qc.invalidateQueries({ queryKey: communeKey(safety.owner) });
    return r;
  };
  const remove = after(() => Alert.alert(t("community.person.removeTitle", { name: p.name }), t("community.person.removeText"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("community.person.removeYes"), style: "destructive", onPress: () => act("remove", () => api.friendRemove(p.id), { done: t("community.person.removed", { name: p.name }) }).then(partie) },
  ]));
  const everything = () => qc.invalidateQueries();
  const block = after(() => Alert.alert(t("community.person.blockTitle", { name: p.name }), t("community.person.blockText"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("community.person.block"), style: "destructive", onPress: () => act("block", () => blockPlayer(safety.owner, p.id, where), {
      done: t("community.person.blocked", { name: p.name }),
      undo: { label: t("community.person.unblock"), onPress: () => { void act("unblock", () => api.unblockUser(safety.owner, p.id), { done: t("community.person.unblocked") }).then(everything); } },
    }).then(partie).then(everything) },
  ]));
  const active = friend && friend.week_days !== null && friend.week_days !== undefined ? t("community.person.week", { days: t("common.days", { count: friend.week_days }) }) : friend?.last_active ? t("community.person.active", { when: lower(Format.relativeDay(friend.last_active)) }) : "";
  return (
    <>
    <LocalSheet visible={!!person} onClose={onClose} title={p.name}>
      <View style={styles.body} testID={`person-${p.id}`}>
        <View style={styles.who}>
          <Face id={friend?.avatar ?? p.avatar} who={p.id} name={p.name} size={64} />
          <View style={styles.main}>
            {friend?.level ? <Txt>{t("community.person.level", { n: friend.level })}</Txt> : null}
            {active ? <Txt as="secondary">{active}</Txt> : null}
          </View>
        </View>
        {friend && onChallenge ? <Button label={t("community.person.challenge")} accessibilityLabel={t("community.person.challengeA11y", { name: p.name })} icon="bolt" onPress={after(() => onChallenge(p.id))} testID="person-challenge" /> : null}
        {friend && commune ? <ProfilDe owner={safety.owner} qui={p.id} onProposer={(sport) => { void after(() => setProposer({ id: p.id, name: p.name, sport }))(); }} /> : null}
        {shares.length ? (
          <Section title={t("community.person.shares")} first>
            <View>{shares.map((m, i) => <ListRow key={m.id} title={m.title} detail={[m.detail, Format.relativeDay(m.created_at)].filter(Boolean).join(", ")} last={i === shares.length - 1} />)}</View>
          </Section>
        ) : null}
        <View>
          {friend ? <ListRow title={t("community.person.remove")} chevron={false} onPress={busy ? undefined : remove} testID="person-remove" /> : null}
          {safety.canReport ? <ListRow title={t("community.person.report")} chevron={false} onPress={after(() => safety.report({ userId: p.id, name: p.name, where, ...p.about }))} testID="person-report" /> : null}
          <ListRow title={t("community.person.block")} danger chevron={false} last onPress={busy ? undefined : block} testID="person-block" />
        </View>
      </View>
    </LocalSheet>
    {commune ? <ProposerSheet owner={safety.owner} qui={proposer} onClose={() => setProposer(null)} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  body: { gap: 20, paddingTop: 8 },
  who: { flexDirection: "row", alignItems: "center", gap: 16 },
  main: { flex: 1, gap: 4 },
});
