import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Icon } from "../../components/Icon";
import { Screen } from "../../components/Screen";
import { EmptyState } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Sports } from "../../core";
import { useOwner } from "../../data/auth";
import { describeSync } from "../../data/history";
import { storedUnitLabel as unitLabel } from "../../core/sportMetrics";
import { t } from "../../i18n";
import { syncNow } from "../../data/hooks";
import { discard, retryItem, useQueue } from "../../data/queue";
import { useOnline } from "../../lib/network";
import type { RootParams } from "../../navigation/types";
import { colors, space } from "../../theme/tokens";

/** Sessions kept on this phone and not confirmed by the server yet. Nothing disappears silently. */
export function PendingScreen() {
  const owner = useOwner();
  const qc = useQueryClient();
  const queue = useQueue();
  const online = useOnline();
  const toast = useToast();
  const navigation = useNavigation<NativeStackNavigationProp<RootParams>>();
  const items = queue.items;

  async function sendAll() {
    for (const i of items) if (i.status === "error") await retryItem(owner, i.key);
    const r = await syncNow(qc, owner);
    toast(r.remaining ? { kind: "warn", title: t("session.pending.partial", { sent: t("session.pending.sent", { count: r.sent }), remaining: t("session.pending.remaining", { count: r.remaining }) }) } : { kind: "ok", title: t("session.pending.allSynced") });
  }

  return (
    <Screen>
      {!items.length ? (
        <EmptyState icon="cloud" title={t("session.pending.emptyTitle")} text={t("session.pending.emptyText")} />
      ) : (
        <>
          <T tone="muted">{t("session.pending.intro")}</T>
          <Button label={queue.sending ? t("session.pending.sending") : t("session.pending.sendNow")} icon="upload" loading={queue.sending} disabled={!online} onPress={sendAll} />
          {!online ? <T variant="caption" tone="warn">{t("session.pending.offline")}</T> : null}
          {items.map((i) => {
            // V1.6.1: the state, the last attempt and the recovery in the words of the session sheet and of the website.
            const view = describeSync({ item: i, sending: queue.sending, online });
            const canCorrect = view.actions.some((a) => a.id === "correct");
            return (
            <Card key={i.key} style={{ gap: space.s2 }} testID={`pending-${i.payload.details.client_event_id}`}>
              <View style={{ flexDirection: "row", gap: space.s3, alignItems: "center" }}>
                <Icon name={i.status === "error" ? "alert" : "offline"} color={i.status === "error" ? colors.err : colors.warn} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{Sports.label(i.payload.sport)}</T>
                  <T variant="caption" tone="faint">
                    {Format.longDate(i.payload.date)} · {Format.number(i.payload.val, 1)} {unitLabel(i.payload.unit)}
                  </T>
                </View>
              </View>
              <T variant="small" tone={view.tone}>{view.label}</T>
              {view.facts.filter((f) => f.id !== "ref").map((f) => <T key={f.id} variant="caption" tone={(f.id === "reason" || f.id === "refusalReason") && i.status === "error" ? "err" : "muted"}>{t("session.pending.fact", { label: f.label, value: f.value })}</T>)}
              {canCorrect ? <Button small kind="primary" icon="edit" label={t("session.pending.correct")} onPress={() => navigation.navigate("SessionForm", { sport: i.payload.sport, duplicateOf: i.payload.details.client_event_id!, replaces: i.key })} testID="pending-correct" /> : null}
              <View style={{ flexDirection: "row", gap: space.s2 }}>
                {i.status === "error" && !canCorrect ? <Button small kind="secondary" label={t("common.retry")} style={{ flex: 1 }} onPress={() => retryItem(owner, i.key).then(() => syncNow(qc, owner))} /> : null}
                <Button
                  small
                  kind="danger"
                  label={t("common.delete")}
                  style={{ flex: 1 }}
                  // While the queue is sending, this item may already be on its way: deleting it here would not stop the server
                  // from recording it, and the athlete would believe it gone.
                  disabled={queue.sending}
                  onPress={() =>
                    Alert.alert(t("session.pending.deleteTitle"), t("session.pending.deleteText"), [
                      { text: t("session.syncCard.keep"), style: "cancel" },
                      { text: t("common.delete"), style: "destructive", onPress: () => discard(owner, i.key) },
                    ])
                  }
                />
              </View>
            </Card>
            );
          })}
        </>
      )}
    </Screen>
  );
}
