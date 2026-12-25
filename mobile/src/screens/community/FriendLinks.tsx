/* A personal invitation link that was opened (https://titan-app.fr/social?invitation=…): who invites, then two answers. Nothing is
   written before « Accepter ». And the accounts I blocked, with the way back: unblocking never gives the friendship back. */
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { Format } from "../../core";
import * as api from "../../data/api";
import { t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Answer, Face, Failed } from "./parts";
import { blocksKey, duoKey, refusal } from "./reads";
import { useAct } from "./useAct";
import { lower } from "./words";

/** A sentence and « Fermer »: an invitation that cannot be answered. */
const Said = ({ text, onDone, testID }: { text: string; onDone: () => void; testID?: string }) => (
  <View style={styles.said} testID={testID}>
    <Txt accessibilityLiveRegion="polite" style={styles.main}>{text}</Txt>
    <Button kind="text" label={t("common.close")} onPress={onDone} />
  </View>
);

export function InvitationCard({ owner, token, onDone, onSee }: { owner: string; token: string; onDone: () => void; /** The feed, where a new friend's shares are. */ onSee: () => void }) {
  const online = useOnline();
  const say = useMessage();
  const { act, busy } = useAct(owner);
  const q = useQuery({ queryKey: ["friend-link", owner, token], queryFn: () => api.friendLinkPreview(owner, token), enabled: online, retry: false, staleTime: Infinity });
  const p = q.data;
  if (!p && !online) return <Txt as="secondary" testID="invitation-offline">{t("community.offline")}</Txt>;
  if (!p && q.isError) return <Failed text={refusal(q.error)} onRetry={() => { void q.refetch(); }} />;
  if (!p) return <Skeleton rows={1} />;
  if (!p.valid) return <Said text={t("community.refusal.LINK_INVALID")} onDone={onDone} testID="invitation-invalid" />;
  if (p.own) return <Said text={t("community.refusal.LINK_OWN")} onDone={onDone} testID="invitation-own" />;
  const name = p.inviter?.name ?? t("community.invitation.somebody");
  if (p.friends) return <Said text={t("community.invitation.already", { name })} onDone={onDone} testID="invitation-friends" />;
  const accept = async () => {
    const r = await act("accept", () => api.friendLinkAccept(owner, token), { read: [duoKey(owner)], named: true });
    if (!r.ok) return;
    onDone();
    say({ text: t("community.invitation.done", { name: r.value!.name }), action: { label: t("community.invitation.see"), onPress: onSee } });
  };
  return (
    <Answer testID="invitation-card" first busy={!!busy} item={{
      id: token, face: <Face id={p.inviter?.avatar} name={name} />, title: t("community.invitation.title", { name }), detail: t("community.invitation.text"),
      yes: { label: t("community.friends.accept"), onPress: accept, testID: "invitation-accept" },
      no: { label: t("community.invitation.ignore"), onPress: async () => onDone(), testID: "invitation-ignore" },
    }} />
  );
}

export function BlockedSheet({ owner, visible, onClose }: { owner: string; visible: boolean; onClose: () => void }) {
  const online = useOnline();
  const { act, busy, notice } = useAct(owner);
  const q = useQuery({ queryKey: blocksKey(owner), queryFn: () => api.fetchBlocks(owner), enabled: visible && online, retry: false, staleTime: 0 });
  const list = q.data ?? [];
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.blocked.title")}>
      <View style={styles.body} testID="blocked-sheet">
        {!q.data && !online ? <Txt>{t("community.offline")}</Txt>
          : !q.data && q.isError ? <Failed text={refusal(q.error)} onRetry={() => { void q.refetch(); }} />
          : !q.data ? <Skeleton rows={2} />
          : !list.length ? <Txt>{t("community.blocked.none")}</Txt>
          : (
            <>
              <Txt as="secondary">{t("community.blocked.hint")}</Txt>
              <View>
                {list.map((b, i) => (
                  <ListRow key={b.id} title={b.name} detail={t("community.blocked.when", { when: lower(Format.relativeDay(b.at)) })} last={i === list.length - 1}
                    control={<Button kind="secondary" label={t("community.person.unblock")} accessibilityLabel={t("community.blocked.unblockA11y", { name: b.name })} loading={busy === b.id}
                      onPress={() => act(b.id, () => api.unblockUser(owner, b.id), { sheet: true, read: [blocksKey(owner)] })} testID={`unblock-${b.id}`} />} />
                ))}
              </View>
            </>
          )}
        {notice ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite">{notice}</Txt> : null}
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  said: { flexDirection: "row", alignItems: "center", gap: 12, paddingBottom: 16 },
  main: { flex: 1 },
  body: { gap: 12, paddingTop: 8 },
});
