/* Clubs: « Ton équipe » first, one, where each sees the others; then « Tes clubs », where a member never sees another.
   When the Cordée is open (N8), it takes the place of the team, with the outings below it. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Screen } from "../../components/Screen";
import * as api from "../../data/api";
import { communeKey, useCordeeCommune } from "../../data/commune";
import { t } from "../../i18n";
import { layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { BlocCordee } from "../commune/Cordee";
import { SectionSorties } from "../commune/Sorties";
import { Failed, Mark } from "./parts";
import { clubsKey, useClubs } from "./reads";
import { NoTeam, TeamBlock, TeamFormSheet, TeamSettingsSheet } from "./Team";
import { useAct } from "./useAct";

type Props = {
  owner: string; social: api.SocialOverview; refreshing: boolean; onRefresh: () => Promise<unknown> | void; navigation: { navigate: (name: string, params?: object) => void };
  /** The code of a team, brought by a link. */ code: string | null; onCode: () => void; /** What the link of a meeting says when it opens nothing. */ notice: string | null;
};

export function Clubs({ owner, social, refreshing, onRefresh, navigation, code, onCode, notice }: Props) {
  const clubs = useClubs(owner), lue = useCordeeCommune(owner), qc = useQueryClient();
  const [form, setForm] = useState<"create" | "join" | null>(null);
  const [settings, setSettings] = useState(false);
  const [join, setJoin] = useState(false);
  const week = social.guild;
  // The link of a team opens the form with its code; one tap is still theirs. Already in a team, nothing to join.
  useEffect(() => { if (code && !week && !lue.ouverte) setForm("join"); }, [code, week, lue.ouverte]);
  const close = () => { setForm(null); if (code) onCode(); };
  return (
    <Screen tab padded={false} refreshing={refreshing} onRefresh={() => { void onRefresh(); void clubs.refetch(); if (lue.ouverte) void qc.refetchQueries({ queryKey: communeKey(owner), type: "active" }); }} testID="community-clubs">
      <View style={styles.body}>
        {notice ? <Txt accessibilityRole="alert" testID="club-agenda-invite-notice">{notice}</Txt> : null}
        {!lue.ouverte && code && week ? <Txt accessibilityRole="alert" testID="team-already">{t("community.team.already")}</Txt> : null}
        {lue.ouverte ? (
          <>
            <BlocCordee owner={owner} lue={lue} navigation={navigation} code={code} onCode={onCode} />
            <SectionSorties owner={owner} navigation={navigation} cordee={lue.cordee} amis={social.friends.length} />
          </>
        ) : week ? <TeamBlock owner={owner} week={week} onOpen={() => navigation.navigate("Team")} onSettings={() => setSettings(true)} /> : <NoTeam onCreate={() => setForm("create")} onJoin={() => setForm("join")} />}
        {clubs.open ? (
          <View style={styles.section} testID="clubs">
            <View style={styles.head}>
              <Txt as="section" style={styles.grow}>{t("community.clubs.title")}</Txt>
              {clubs.list.length ? <Button kind="text" label={t("community.clubs.join")} onPress={() => setJoin(true)} testID="club-join-open" /> : null}
            </View>
            {clubs.failed ? <Failed text={t("community.clubs.error")} onRetry={() => { void clubs.refetch(); }} />
              : clubs.loading ? <Skeleton rows={2} />
              : clubs.list.length ? <View>{clubs.list.map((c, i) => <ListRow key={c.id} visual={<Mark icon="flag" />} title={c.name} detail={(c.announcements?.[0]?.body ?? "").replace(/\s+/g, " ").slice(0, 90) || t("community.clubs.members", { count: c.members })} onPress={() => navigation.navigate("Club", { id: c.id })} last={i === clubs.list.length - 1} testID={`club-${c.id}`} />)}</View>
              : <View style={styles.none}><Txt>{t("community.clubs.none")}</Txt><Button kind="secondary" label={t("community.clubs.joinOne")} onPress={() => setJoin(true)} testID="club-join-open" /></View>}
          </View>
        ) : null}
      </View>
      {lue.ouverte ? null : <><TeamFormSheet owner={owner} mode={form} code={code ?? ""} onClose={close} /><TeamSettingsSheet owner={owner} week={week} visible={settings} onClose={() => setSettings(false)} /></>}
      <JoinClubSheet owner={owner} visible={join} onClose={() => setJoin(false)} />
    </Screen>
  );
}

function JoinClubSheet({ owner, visible, onClose }: { owner: string; visible: boolean; onClose: () => void }) {
  const { act, busy, notice, forget } = useAct(owner);
  const [code, setCode] = useState("");
  useEffect(() => { if (visible) { setCode(""); forget(); } }, [visible, forget]);
  const ready = code.trim().length >= 4;
  const submit = async () => {
    if (!ready) return;
    const r = await act("club", () => api.clubJoin(owner, code.trim()), { sheet: true, social: false, read: [clubsKey(owner)], done: t("community.clubs.joined"), named: true });
    if (r.ok) onClose();
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.clubs.joinOne")} footer={<Button label={t("community.clubs.join")} disabled={!ready} loading={busy === "club"} onPress={submit} testID="club-join" />}>
      <View style={styles.none}><TextField label={t("community.clubs.code")} value={code} onChangeText={(v) => setCode(v.toUpperCase())} maxLength={12} autoCapitalize="characters" autoCorrect={false} error={notice || undefined} testID="club-code" /></View>
      <ChoisirNom />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 32 },
  section: { gap: 4 },
  head: { flexDirection: "row", alignItems: "center", minHeight: 44 },
  grow: { flex: 1 },
  none: { gap: 12, paddingTop: 8 },
});
