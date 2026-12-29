/* Le Fil avec une Cordée (N8) : une ligne pour l'ouvrage, la prochaine sortie, ce qu'on me propose, puis les séances partagées, dans l'ordre du
   temps. Sous chacune, trois gestes : répondre, encourager, proposer une séance. La suite vient toute seule (components/FilContinu.tsx). */
import { useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { FilAVenir } from "../../components/AVenir";
import { Bande, CorpsPartage, PartageExemple, Recus, SignePartage } from "../../components/Partage";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Tap } from "../../components/Pressable";
import { useFilContinu } from "../../components/FilContinu";
import { Screen } from "../../components/Screen";
import { Format } from "../../core";
import { Commune } from "../../core/commune";
import * as api from "../../data/api";
import { communeKey, type Fil, filAvant, type Partage, type Reponse, type useCordeeCommune, useFil, useGeste, usePropositions, useSorties } from "../../data/commune";
import { useTracesFil } from "../../data/tracesAmis";
import { t } from "../../i18n";
import { useSpace } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton, TARGET } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { Empty, ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { CircleDigestCard } from "../community/CircleDigestCard";
import { plain } from "../community/CordeeSheets";
import { MySheet, ShowMyWeek, when } from "../community/Feed";
import { Failed, Mark, useLast } from "../community/parts";
import type { Person } from "../community/PersonSheet";
import { useBlocked } from "../community/reads";
import { emptyFeed, useMoved, WeekOfFriends } from "../community/WeekOfFriends";
import { LigneOuvrage } from "./Cordee";
import { nomDe } from "./mots";
import { ADeux, Visage } from "./pieces";
import { ProchaineSortie, Propositions, type Proposer, ProposerSheet } from "./Sorties";

type Props = { owner: string; social: api.SocialOverview; lue: ReturnType<typeof useCordeeCommune>; refreshing: boolean; onRefresh: () => void; navigation: { navigate: (name: string, params?: object) => void }; onPerson: (p: Person) => void; onInvite: () => void; onClubs: () => void };

export function FilCommun({ owner, social, lue, refreshing, onRefresh, navigation, onPerson, onInvite, onClubs }: Props) {
  const qc = useQueryClient(), cle = communeKey(owner, "fil"), fil = useFil(owner), bloques = useBlocked(owner);
  const { geste, act, busy } = useGeste(owner), sorties = useSorties(owner), propositions = usePropositions(owner);
  const [repondre, setRepondre] = useState<string | null>(null), [sien, setSien] = useState<string | null>(null), [proposer, setProposer] = useState<Proposer>(null);
  const lue_ = fil.data?.moments, liste = useMemo(() => (lue_ ?? []).filter((m) => m.mine || !m.author.id || !bloques.has(m.author.id)), [lue_, bloques]);
  const dessus = (sorties.data ?? []).some((s) => !s.cancelled && !s.started) || (propositions.data ?? []).some((p) => !p.mine && p.status === "pending");
  // Une sortie ou une proposition au-dessus prend la place d'un partage : le Fil s'ouvre court.
  const bouge = useMoved(owner, social.friends).filter((a) => !bloques.has(a.id));
  const seul = !social.friends.length && lue.lue && !lue.cordee && !lue.invitations.length && fil.lue && !liste.length;
  const changer = (id: string, x: Partial<Partage>) => qc.setQueryData<Fil | null>(cle, (f) => (f ? { ...f, moments: f.moments.map((m) => (m.id === id ? { ...m, ...x } : m)) } : f));

  const suite = useFilContinu({ lus: liste.length, premiers: 3 - (dessus ? 1 : 0) - (bouge.length ? 1 : 0), suite: !!fil.data?.next, prevoir: (a, b) => traces.prevoir(liste.slice(a, b)), demander: async () => {
    const page = await filAvant(owner, fil.data!.next!);
    if (!page) return false;
    await traces.prevoir(page.moments); // Leurs tracés (F41) arrivent avec eux.
    qc.setQueryData<Fil | null>(cle, (f) => { const deja = new Set((f?.moments ?? []).map((m) => m.id)); return { moments: [...(f?.moments ?? []), ...page.moments.filter((m) => !deja.has(m.id))], next: page.next }; });
    return true;
  } });
  const traces = useTracesFil(owner, useMemo(() => liste.slice(0, suite.montres), [liste, suite.montres]));
  const encourager = async (m: Partage) => {
    const r = await geste<{ cheered?: boolean; count?: number }>(`encourager-${m.id}`, "titan_moment_cheer", { p_id: m.id }, null, { nomme: true });
    if (r.ok) changer(m.id, { cheered: r.value?.cheered === true, cheers: Number(r.value?.count) || 0 });
  };
  const retirer = async (m: Partage, r: Reponse) => { const x = await geste<Reponse[]>(`reponse-${r.id}`, "titan_reply_v1", { p_moment: m.id, p_body: null, p_delete: r.id }, null, { dit: t("commune.reponse.retiree") }); if (x.ok && Array.isArray(x.value)) changer(m.id, { replies: x.value }); };
  const reponses = (m: Partage) => (m.replies ?? []).filter((r) => r.who.me || !r.who.id || !bloques.has(r.who.id));

  const partage = (m: Partage) => {
    const nom = m.mine ? t("community.common.you") : m.author.name, date = when(m.created_at), dit = plain(m.title), rep = reponses(m), ami = !m.mine && social.friends.some((f) => f.id === m.author.id), beside = (m.sport ? 46 : 0) + 58 + (m.mine ? 0 : 44);
    const qui = <><Visage p={{ id: m.author.id, name: m.author.name, me: m.mine }} /><View style={styles.main}><Txt as="row" beside={beside}>{nom}</Txt><Txt as="secondary" beside={beside}>{date}</Txt></View></>;
    return (
      <Bande key={m.id} testID={`partage-${m.id}`}>
        <View style={styles.tete}>
          {m.mine || m.author.id ? <Tap style={styles.qui} accessibilityLabel={`${nom}, ${date}`} testID={`partage-qui-${m.id}`} onPress={() => (m.mine ? setSien(m.id) : onPerson({ id: m.author.id, name: m.author.name, avatar: m.author.avatar, about: { kind: "moment", targetId: m.id, where: "moment" } }))}>{qui}</Tap> : <View style={styles.qui}>{qui}</View>}
          <SignePartage m={m} />
          {m.mine ? null : <PlayerSafetyButton target={{ userId: m.author.id, name: m.author.name, kind: "moment", targetId: m.id, where: "moment" }} testID={`safety-partage-${m.id}`} />}
        </View>
        <CorpsPartage m={m} geste={m.mine && m.cheers ? <Recus mot={t("commune.fil.recus", { count: m.cheers })} testID={`recus-${m.id}`} /> : null} />
        {rep.length > 2 ? <Button kind="text" label={t("commune.reponse.toutes", { count: rep.length })} onPress={() => setRepondre(m.id)} style={styles.debut} testID={`reponses-toutes-${m.id}`} /> : null}
        {rep.slice(-2).map((r) => <LigneReponse key={r.id} r={r} onRetirer={() => { void retirer(m, r); }} />)}
        <View style={styles.actions}>
          <Geste principal label={t("commune.fil.repondre")} accessibilityLabel={`${t("commune.fil.repondre")}, ${dit}`} onPress={() => setRepondre(m.id)} testID={`repondre-${m.id}`} />
          {m.mine ? null : <Geste label={m.cheers ? t("commune.fil.encourages", { n: Format.number(m.cheers) }) : t("commune.fil.encourager")} accessibilityLabel={`${t("commune.fil.encourager")}, ${dit}`} selected={m.cheered} onPress={busy ? undefined : () => { void encourager(m); }} testID={`encourager-${m.id}`} />}
          {ami ? <Geste label={t("commune.fil.proposer")} accessibilityLabel={`${t("commune.fil.proposer")}, ${nom}`} onPress={() => setProposer({ id: m.author.id, name: m.author.name, sport: m.sport })} testID={`proposer-${m.id}`} /> : null}
        </View>
      </Bande>
    );
  };
  const relire = () => { onRefresh(); traces.relire(); void lue.relire(); void fil.relire(); void sorties.relire(); void propositions.relire(); };
  return (
    <Screen tab padded={false} refreshing={refreshing} onRefresh={relire} testID="community-feed" {...suite.defiler}
      longue={!seul && fil.lue && liste.length && traces.pret ? { lignes: traces.lignes, cle: (m: Partage) => m.id, rendre: (m: Partage) => <View style={styles.un}>{partage(m)}</View>, pied: suite.pied } : null}>
      <View style={styles.body}>
        {seul ? (
          <>
            <Section title={t("community.shares.title")} first>
              <Txt>{t("community.shares.invite")}</Txt>
              <PartageExemple />
              <Button icon="userPlus" label={t("community.friends.inviteSomebody")} onPress={onInvite} testID="invite-somebody" />
            </Section>
            <ADeux />
            {/* Seul, toute l'histoire se joue : aucun écran ne dépend de quelqu'un d'autre. */}
            <ListRow visual={<Mark icon="compass" />} title={t("commune.aventure")} detail={t("commune.aventureSeul")} onPress={() => navigation.navigate("Tabs", { screen: "Adventure" })} last testID="fil-aventure" />
          </>
        ) : (
          <>
            <WeekOfFriends owner={owner} friends={social.friends} moved={bouge} refreshing={refreshing} onPerson={onPerson} onInvite={onInvite} />
            <View style={styles.haut}>
              <LigneOuvrage lue={lue} navigation={navigation} onClubs={onClubs} onInviter={onInvite} />
              {lue.lue ? null : lue.panne ? <Failed text={t("commune.erreur")} onRetry={() => { void lue.relire(); }} /> : null}
              <ProchaineSortie owner={owner} navigation={navigation} />
              <Propositions owner={owner} />
              <CircleDigestCard owner={owner} navigation={navigation} />
            </View>
            {!fil.lue ? (fil.panne ? <Failed text={t("community.error")} onRetry={() => { void fil.relire(); }} /> : <Skeleton rows={3} />)
              : liste.length ? (traces.pret ? null : <Skeleton rows={3} />)
              : <><Empty sentence={emptyFeed(bouge, social.friends)} action={t("community.shares.shareSession")} onAction={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions" } })} /><ShowMyWeek owner={owner} navigation={navigation} />{bouge.length ? null : <FilAVenir moi={owner} />}</>}
          </>
        )}
      </View>
      <MySheet owner={owner} moment={traces.lignes.find((m) => m.id === sien) ?? null} onClose={() => setSien(null)} onRemoved={(id) => qc.setQueryData<Fil | null>(cle, (f) => (f ? { ...f, moments: f.moments.filter((m) => m.id !== id) } : f))} />
      <ReponsesSheet owner={owner} moment={liste.find((m) => m.id === repondre) ?? null} liste={reponses} onRetirer={retirer} onClose={() => setRepondre(null)} onReponses={(id, replies) => changer(id, { replies })} />
      <ProposerSheet owner={owner} qui={proposer} onClose={() => setProposer(null)} />
    </Screen>
  );
}

function LigneReponse({ r, onRetirer }: { r: Reponse; onRetirer: () => void }) {
  return (
    <View style={styles.reponse} testID={`reponse-${r.id}`}>
      <Visage p={r.who} size={28} />
      <View style={styles.main}><Txt as="secondary">{`${nomDe(r.who)}, ${Format.relativeDay(r.at)}`}</Txt><Txt selectable>{r.text}</Txt></View>
      {r.who.me ? <IconButton icon="close" label={t("commune.reponse.retirer")} onPress={onRetirer} testID={`reponse-retirer-${r.id}`} />
        : <PlayerSafetyButton target={{ userId: r.who.id, name: nomDe(r.who), kind: "reply", targetId: r.id, where: "reply" }} testID={`safety-reponse-${r.id}`} />}
    </View>
  );
}

/** Les réponses d'un partage, et de quoi répondre. */
function ReponsesSheet({ owner, moment, liste, onRetirer, onClose, onReponses }: { owner: string; moment: Partage | null; liste: (m: Partage) => Reponse[]; onRetirer: (m: Partage, r: Reponse) => void; onClose: () => void; onReponses: (id: string, r: Reponse[]) => void }) {
  const { geste, busy, notice, forget } = useGeste(owner), m = useLast(moment), [mots, setMots] = useState("");
  if (!m) return null;
  const fermer = () => { setMots(""); forget(); onClose(); };
  const envoyer = async () => {
    const r = await geste<Reponse[]>("repondre", "titan_reply_v1", { p_moment: m.id, p_body: mots.trim(), p_delete: null }, null, { feuille: true, nomme: true, dit: t("commune.reponse.envoyee") });
    if (!r.ok) return;
    if (Array.isArray(r.value)) onReponses(m.id, r.value);
    fermer();
  };
  return (
    <LocalSheet visible={!!moment} onClose={fermer} title={t("commune.reponse.titre")} footer={<Button label={t("commune.fil.repondre")} disabled={!mots.trim()} loading={busy === "repondre"} onPress={envoyer} testID="reponse-envoyer" />}>
      <View style={styles.feuille} testID="reponses">
        <Txt as="secondary">{`${m.mine ? t("community.common.you") : m.author.name}, ${plain(m.title)}`}</Txt>
        {liste(m).map((r) => <LigneReponse key={r.id} r={r} onRetirer={() => onRetirer(m, r)} />)}
        <TextField label={t("commune.reponse.champ")} value={mots} onChangeText={setMots} multiline maxLength={Commune.REGLES.reponseMax} error={notice || undefined} testID="reponse-champ" />
        <Txt as="secondary">{t("commune.reponse.voient")}</Txt>
      </View>
    </LocalSheet>
  );
}

/** Un geste sous un partage : son mot, sans cadre, dans une cible entière. Le premier porte la couleur, et l'encouragement une fois donné. */
function Geste({ label, accessibilityLabel, principal = false, selected = false, onPress, testID }: { label: string; accessibilityLabel: string; principal?: boolean; selected?: boolean; onPress?: () => void; testID: string }) {
  const espace = useSpace();
  return (
    <Tap style={styles.geste} onPress={onPress} accessibilityLabel={accessibilityLabel} accessibilityState={{ selected }} testID={testID}>
      <Txt as="label" color={principal || selected ? espace.accent : colors.tx}>{label}</Txt>
    </Tap>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 },
  haut: { gap: 20 },
  tete: { flexDirection: "row", alignItems: "center", gap: 2 },
  qui: { flex: 1, flexDirection: "row", alignItems: "center", gap: 14, minHeight: 52 },
  main: { flex: 1, gap: 2 },
  actions: { flexDirection: "row", flexWrap: "wrap", columnGap: 20, marginVertical: -6 },
  geste: { maxWidth: "100%", minHeight: TARGET, justifyContent: "center" },
  reponse: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  debut: { alignSelf: "flex-start", paddingHorizontal: 0 },
  un: { paddingHorizontal: layout.margin },
  feuille: { gap: 16, paddingTop: 8 },
});
