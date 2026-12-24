/* The ranking between friends who agreed: regularity and progress, never the volume. The server computes, sorts and decides who is in
   it; nobody appears in it, nor sees the others, without having asked. Behind screens.ranking. */
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import * as api from "../../data/api";
import { t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Failed, Notes } from "./parts";
import { useAct } from "./useAct";

export const rankingKey = (owner: string) => ["ranking", owner] as const;

export function Ranking({ owner }: { owner: string }) {
  const online = useOnline();
  const q = useQuery({ queryKey: rankingKey(owner), queryFn: () => api.fetchRanking(owner), enabled: online, retry: false, staleTime: 60_000 });
  const { act, busy } = useAct(owner);
  const [open, setOpen] = useState(false);
  const set = (on: boolean) => act("ranking", () => api.rankingSet(owner, on), { social: false, read: [rankingKey(owner)] });
  if (!q.data) return q.isError || !online ? <Failed text={t("community.ranking.error")} onRetry={() => { void q.refetch(); }} /> : <Skeleton rows={3} />;
  if (!q.data.optedIn) return (
    <View style={styles.body} testID="ranking">
      <Txt>{t("community.ranking.intro")}</Txt>
      <Button kind="secondary" label={t("community.ranking.join")} loading={busy === "ranking"} onPress={() => set(true)} testID="ranking-join" />
    </View>
  );
  const entries = q.data.entries ?? [];
  const leave = async () => {
    setOpen(false);
    await sheetsClosed();
    Alert.alert(t("community.ranking.leaveTitle"), t("community.ranking.leaveText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("community.ranking.leave"), style: "destructive", onPress: () => set(false) },
    ]);
  };
  return (
    <View testID="ranking">
      {entries.length ? entries.map((e, i) => {
        const days = t("common.days", { count: Number(e.activeDays) || 0 });
        return (
          <ListRow key={`${e.rank}-${i}`} visual={<Txt as="figureRow" style={styles.rank}>{`${e.rank}.`}</Txt>} title={e.me ? t("community.common.you") : e.name}
            detail={e.progressPct === null || e.progressPct === undefined ? days : t("community.ranking.detail", { days, n: Number(e.progressPct) })} value={String(e.score)} last={i === entries.length - 1} testID={e.me ? "ranking-me" : undefined} />
        );
      }) : <Txt>{t("community.ranking.empty")}</Txt>}
      <Button kind="text" label={t("community.ranking.how")} onPress={() => setOpen(true)} testID="ranking-how" />
      <LocalSheet visible={open} onClose={() => setOpen(false)} title={t("community.ranking.how")}>
        <View style={styles.body}>
          <Notes lines={[t("community.ranking.how1"), t("community.ranking.how2"), t("community.ranking.how3"), t("community.ranking.how4"), t("community.ranking.how5")]} testID="ranking-rules" />
          <Button kind="secondary" label={t("community.ranking.leave")} onPress={leave} testID="ranking-leave" />
        </View>
      </LocalSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { gap: 16, paddingTop: 8 },
  rank: { minWidth: 32 },
});
