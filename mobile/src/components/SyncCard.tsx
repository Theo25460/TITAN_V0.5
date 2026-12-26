/* Une séance pas encore dans le compte : son état, la dernière tentative, le motif, et l'action qui la sort de là. Une séance confirmée
   n'a rien à dire : la fiche n'affiche pas ce bloc. L'état vient de la file de cet appareil (src/core/web/sync-state.js). */
import { useQueryClient } from "@tanstack/react-query";
import { Share, View } from "react-native";
import { type SyncActionId } from "../core";
import type { TrainingLog } from "../core/types";
import { useOwner } from "../data/auth";
import { describeSync } from "../data/history";
import { syncNow } from "../data/hooks";
import { discard, retryItem, useQueue, type QueueItem } from "../data/queue";
import { t } from "../i18n";
import { useOnline } from "../lib/network";
import { colors } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Block } from "../ui/Rows";
import { Txt } from "../ui/Txt";
import { Alert } from "./Dialog";
import { useToast } from "./Toast";

const KIND: Record<SyncActionId, "secondary" | "primary" | "text"> = { send: "primary", correct: "primary", discard: "text", export: "secondary" };

export function useSyncView(log: TrainingLog) {
  const queue = useQueue();
  const online = useOnline();
  const owner = useOwner();
  const eventId = log.client_event_id || log.details?.client_event_id || log.id;
  const item: QueueItem | null = queue.owner === owner ? queue.items.find((i) => i.payload.details.client_event_id === eventId) ?? null : null;
  return { view: describeSync({ log, item, sending: queue.sending, online }), item, sending: queue.sending, online };
}

export function SyncCard({ log, onCorrect, onRemoved, onPending }: { log: TrainingLog; onCorrect: (item: QueueItem) => void; onRemoved: () => void; onPending: () => void }) {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const { view, item, sending, online } = useSyncView(log);
  if (view.state === "confirmed") return null;

  async function act(id: SyncActionId) {
    if (id === "correct" && item) return onCorrect(item);
    if (id === "export" && item) return void Share.share({ message: JSON.stringify(item.payload, null, 2) }).catch(() => {});
    if (id === "discard" && item)
      return Alert.alert(t("session.syncCard.discardTitle"), t("session.syncCard.discardText"), [
        { text: t("session.syncCard.keep"), style: "cancel" },
        { text: t("session.syncCard.discard"), style: "destructive", onPress: () => void discard(owner, item.key).then(onRemoved) },
      ]);
    if (id === "send") {
      if (item?.status === "error") await retryItem(owner, item.key);
      const r = await syncNow(qc, owner).catch(() => null);
      toast(r && !r.remaining ? { kind: "ok", title: t("session.syncCard.sentTitle"), message: t("session.syncCard.sentText") } : { kind: "warn", title: t("session.syncCard.partialTitle"), message: t("session.syncCard.partialText") });
    }
  }

  return (
    <View testID="sync-card">
      <Block>
        <Txt as="row" color={view.state === "refused" ? colors.err : colors.tx} testID="sync-state">{view.label}</Txt>
        <Txt as="secondary">{view.text}</Txt>
        {view.facts.map((f) => <Txt as="secondary" key={f.id}>{t("session.pending.fact", { label: f.label, value: f.value })}</Txt>)}
        <View style={{ alignItems: "flex-start", gap: 4, marginTop: 8 }}>
          {view.actions.map((a) => <Button key={a.id} kind={KIND[a.id]} label={a.label} disabled={a.id === "send" && (!online || sending)} loading={a.id === "send" && sending} onPress={() => act(a.id)} testID={`sync-${a.id}`} />)}
          {item ? <Button kind="text" label={t("session.detail.seePending")} onPress={onPending} testID="sync-pending" /> : null}
        </View>
      </Block>
    </View>
  );
}
