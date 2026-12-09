import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { useQuery } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Alert } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { ProgressBar } from "../../components/Progress";
import { Sheet } from "../../components/Sheet";
import { T } from "../../components/Text";
import * as api from "../../data/api";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { colors, space, TOUCH } from "../../theme/tokens";

export const duoKey = (owner: string) => ["duo", owner] as const;

export function DuoCard({ owner, online }: { owner: string; online: boolean }) {
  useLocale();
  const q = useQuery({ queryKey: duoKey(owner), queryFn: () => api.fetchDuo(owner), enabled: online, networkMode: "online", retry: false, staleTime: 0, gcTime: 0 });
  const [choosing, setChoosing] = useState(false);
  const [friend, setFriend] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const inFlight = useRef(false);
  const data = q.data;

  async function act(action: () => Promise<unknown>) {
    if (inFlight.current || !online) return;
    inFlight.current = true;
    setBusy(true);
    setNotice("");
    try {
      await action();
      setChoosing(false);
    } catch (error) {
      setNotice(errorMessage(error));
    } finally {
      await q.refetch();
      inFlight.current = false;
      setBusy(false);
    }
  }

  if (!data) return null;
  if (!online || q.isError || (q.isFetching && !busy)) return (
    <Card style={styles.card}>
      <T variant="h3">TITAN Duo</T>
      <T variant="small">{!online ? t("community.duo.offline") : q.isError ? t("community.duo.error") : t("community.duo.checking")}</T>
      {online && q.isError ? <Button small kind="secondary" label={t("community.duo.refresh")} onPress={() => q.refetch()} /> : null}
    </Card>
  );

  return (
    <Card style={styles.card}>
      <T variant="h3">TITAN Duo</T>
      {data.status === "none" ? (
        <>
          {data.last ? (
            <>
              <T variant="bodyStrong" testID="duo-last">{data.last.reached ? t("community.duo.lastReached", { name: data.last.partner?.name ?? t("community.duo.formerPartner") }) : t("community.duo.lastEnded", { name: data.last.partner?.name ?? t("community.duo.formerPartner") })}</T>
              <T variant="small">{data.last.reached ? t("community.duo.lastTotals", { together: data.last.together, goal: data.last.target, mine: data.last.myDays }) : t("community.duo.lastTotalsKept", { together: data.last.together, goal: data.last.target, mine: data.last.myDays })}</T>
              {data.last.partner && data.friends.some((f) => f.id === data.last?.partner?.id) ? (
                <Button small label={t("community.duo.again", { name: data.last.partner.name })} disabled={busy} testID="duo-again" onPress={() => { const id = data.last?.partner?.id; if (id) void act(() => api.duoInvite(owner, id)); }} />
              ) : null}
            </>
          ) : null}
          <T variant="small">{data.friends.length ? t("community.duo.propose") : t("community.duo.noFriend")}</T>
          {data.friends.length ? <Button small label={t("community.duo.chooseFriend")} disabled={busy} onPress={() => { setFriend(null); setNotice(""); setChoosing(true); }} /> : null}
          <Sheet visible={choosing} onClose={() => setChoosing(false)} title={t("community.duo.chooseFriend")} footer={<Button label={t("community.duo.sendInvite")} loading={busy} disabled={!friend || !data.friends.some((item) => item.id === friend)} onPress={() => friend ? act(() => api.duoInvite(owner, friend)) : undefined} />}>
            <T variant="small">{t("community.duo.inviteHint")}</T>
            {data.friends.map((item) => (
              <Tap key={item.id} style={styles.choice} accessibilityRole="radio" accessibilityLabel={item.name} accessibilityState={{ checked: friend === item.id, disabled: busy }} disabled={busy} onPress={() => setFriend(item.id)}>
                <Icon name={friend === item.id ? "check" : "user"} color={friend === item.id ? colors.cy : colors.tx3} size={18} />
                <T variant="bodyStrong" style={styles.choiceLabel}>{item.name}</T>
              </Tap>
            ))}
            {notice ? <T variant="small" accessibilityLiveRegion="polite">{notice}</T> : null}
          </Sheet>
        </>
      ) : data.status === "pending" && data.role === "invitee" ? (
        <>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <T style={{ flex: 1 }}>{t("community.duo.invited", { name: data.partner.name })}</T>
            <PlayerSafetyButton target={{ userId: data.partner.id, name: data.partner.name, where: "duo_invite" }} testID="safety-duo-invite" />
          </View>
          <Button small label={t("community.duo.accept")} disabled={busy} onPress={() => act(() => api.duoRespond(owner, data.id, true))} />
          <Button small kind="secondary" label={t("community.duo.decline")} disabled={busy} onPress={() => act(() => api.duoRespond(owner, data.id, false))} />
        </>
      ) : data.status === "pending" ? (
        <>
          <T>{t("community.duo.sent", { name: data.partner.name })}</T>
          <Button small kind="secondary" label={t("community.duo.cancelInvite")} disabled={busy} onPress={() => act(() => api.duoEnd(owner, data.id))} />
        </>
      ) : (
        <>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <T variant="bodyStrong" style={{ flex: 1 }}>{t("community.duo.with", { name: data.partner.name })}</T>
            <PlayerSafetyButton target={{ userId: data.partner.id, name: data.partner.name, where: "duo" }} testID="safety-duo" />
          </View>
          <T variant="small">{t("community.duo.daysLeft", { count: data.daysLeft })}</T>
          <ProgressBar value={data.together / Math.max(1, data.target)} accessibilityLabel={t("community.duo.progressLabel")} />
          <T variant="small">{t("community.duo.totals", { together: data.together, goal: data.target, mine: data.myDays, name: data.partner.name, theirs: data.partnerDays })}</T>
          {data.together >= data.target ? <T variant="small" tone="ok">{t("community.duo.reached")}</T> : null}
          {data.nudgesReceived > 0 ? <T variant="small">{data.nudgesReceived > 1 ? t("community.duo.nudgedTimes", { name: data.partner.name, n: data.nudgesReceived }) : t("community.duo.nudged", { name: data.partner.name })}</T> : null}
          <Button small label={data.nudgedToday ? t("community.duo.nudgeSent") : t("community.duo.nudge", { name: data.partner.name })} disabled={busy || data.nudgedToday} onPress={() => act(() => api.duoNudge(owner, data.id))} />
          <Button small kind="secondary" label={t("community.duo.stop")} disabled={busy} onPress={() => Alert.alert(t("community.duo.stopTitle"), t("community.duo.stopText"), [{ text: t("common.cancel"), style: "cancel" }, { text: t("community.duo.stopConfirm"), style: "destructive", onPress: () => act(() => api.duoEnd(owner, data.id)) }])} />
        </>
      )}
      {!choosing && notice ? <T variant="small" accessibilityLiveRegion="polite">{notice}</T> : null}
      <T variant="small">{t("community.duo.rule")}</T>
      <T variant="caption">{t("community.duo.privacy")}</T>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: space.s2 },
  choice: { minHeight: TOUCH, flexDirection: "row", alignItems: "center", gap: space.s2, paddingHorizontal: space.s3 },
  choiceLabel: { flex: 1 },
});
