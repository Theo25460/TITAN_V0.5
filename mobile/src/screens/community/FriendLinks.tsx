/* Social lot A — the friend paths that do not require being findable.
   InvitationCard: an opened personal link (https://titan-app.fr/social?invitation=…) shows who invites, then Accept or Ignore; nothing is
   written before « Accepter ». FriendLinkCard: create a one-use link (7 days) and send it through the system share sheet.
   BlockedAccounts: one's own blocks, with « Débloquer » (unblocking never restores the friendship). The server checks everything. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { Avatar } from "../../components/Avatar";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Sheet } from "../../components/Sheet";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format } from "../../core";
import * as api from "../../data/api";
import { keys } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { friendLinkMessage } from "../../lib/invite";
import { space } from "../../theme/tokens";

/* i18n-dynamic: "community.friendLink.error." (one sentence per server refusal code) */
const LINK_CODES = ["LINK_INVALID", "LINK_OWN", "LINK_LIMIT_5", "SOCIAL_RATE_LIMIT"] as const;
const linkText = (code: (typeof LINK_CODES)[number]) => t(`community.friendLink.error.${code}`);
export function linkMessage(error: unknown): string {
  const raw = String((error as { message?: string })?.message ?? error ?? "");
  const key = LINK_CODES.find((k) => raw.includes(k));
  return key ? linkText(key) : errorMessage(error);
}

export function InvitationCard({ owner, token, online, onDone }: { owner: string; token: string; online: boolean; onDone: () => void }) {
  useLocale();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const preview = useQuery({ queryKey: ["friend-link", owner, token], queryFn: () => api.friendLinkPreview(owner, token), enabled: online, retry: false, staleTime: Infinity });
  const p = preview.data;
  if (!online) return <Card><T variant="small">{t("community.invite.offlineInvitation")}</T></Card>;
  if (preview.isLoading) return <Card><T variant="small">{t("community.invite.reading")}</T></Card>;
  if (preview.isError || !p?.valid) return <Card testID="invitation-invalid"><T variant="small">{linkText("LINK_INVALID")}</T><Button small kind="ghost" label={t("common.close")} onPress={onDone} /></Card>;
  if (p.own) return <Card><T variant="small">{linkText("LINK_OWN")}</T><Button small kind="ghost" label={t("common.close")} onPress={onDone} /></Card>;
  if (p.friends) return <Card><T variant="small">{t("community.friendLink.alreadyFriends", { name: p.inviter?.name ?? t("community.friendLink.thisPerson") })}</T><Button small kind="ghost" label={t("common.close")} onPress={onDone} /></Card>;
  async function accept() {
    setBusy(true);
    try {
      const r = await api.friendLinkAccept(owner, token);
      toast({ kind: "ok", title: t("community.friendLink.nowFriends", { name: r.name }), message: t("community.friendLink.nowFriendsText") });
      await qc.invalidateQueries({ queryKey: keys.social(owner) });
      onDone();
    } catch (e) {
      toast({ kind: "err", title: t("community.friendLink.acceptFailed"), message: linkMessage(e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={{ gap: space.s3 }} testID="invitation-card">
      <View style={styles.row}>
        <Avatar id={p.inviter?.avatar ?? "scout"} size={44} />
        <T variant="bodyStrong" style={{ flex: 1 }}>{t("community.friendLink.invites", { name: p.inviter?.name ?? t("community.friendLink.anAthlete") })}</T>
      </View>
      <T variant="small">{t("community.friendLink.acceptHint")}</T>
      <View style={styles.row}>
        <Button small label={t("community.main.accept")} loading={busy} onPress={accept} testID="invitation-accept" />
        <Button small kind="ghost" label={t("community.friendLink.ignore")} disabled={busy} onPress={onDone} testID="invitation-ignore" />
      </View>
    </Card>
  );
}

export function FriendLinkCard({ owner, online }: { owner: string; online: boolean }) {
  useLocale();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  async function create() {
    if (!online) return toast({ kind: "warn", title: t("community.common.connectionRequired"), message: t("community.friendLink.createOffline") });
    setBusy(true);
    try {
      const r = await api.friendLinkCreate(owner);
      await Share.share({ message: friendLinkMessage(r.token) }).catch(() => {});
    } catch (e) {
      toast({ kind: "err", title: t("community.friendLink.notCreated"), message: linkMessage(e) });
    } finally {
      setBusy(false);
    }
  }
  return (
    <Card style={{ gap: space.s2 }} testID="friend-link-card">
      <T variant="bodyStrong">{t("community.friendLink.title")}</T>
      <T variant="small">{t("community.friendLink.hint")}</T>
      <Button small icon="share" label={t("community.friendLink.create")} loading={busy} onPress={create} testID="friend-link-create" />
    </Card>
  );
}

export function BlockedAccounts({ owner, online }: { owner: string; online: boolean }) {
  useLocale();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const q = useQuery({ queryKey: ["blocks", owner], queryFn: () => api.fetchBlocks(owner), enabled: open && online, retry: false, staleTime: 0 });
  const [busy, setBusy] = useState<string | null>(null);
  async function unblock(id: string) {
    setBusy(id);
    try {
      await api.unblockUser(owner, id);
      toast({ kind: "ok", title: t("community.blocked.unblocked") });
      await q.refetch();
    } catch (e) {
      toast({ kind: "err", title: t("community.common.actionFailed"), message: errorMessage(e) });
    } finally {
      setBusy(null);
    }
  }
  const list = q.data ?? [];
  return (
    <>
      <Button small kind="ghost" icon="lock" label={t("community.blocked.title")} onPress={() => setOpen(true)} testID="blocked-open" />
      <Sheet visible={open} onClose={() => setOpen(false)} title={t("community.blocked.title")}>
        {!online ? <T variant="small">{t("community.blocked.offline")}</T>
          : q.isLoading ? <T variant="small">{t("common.loading")}</T>
          : q.isError ? <T variant="small">{errorMessage(q.error)}</T>
          : !list.length ? <T variant="small">{t("community.blocked.none")}</T>
          : (
            <View style={{ gap: space.s3 }}>
              <T variant="caption" tone="muted">{t("community.blocked.hint")}</T>
              {list.map((b) => (
                <View key={b.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{b.name}</T>
                    <T variant="caption" tone="faint">{t("community.blocked.when", { when: Format.relativeDay(b.at) })}</T>
                  </View>
                  <Button small kind="secondary" label={t("community.blocked.unblock")} loading={busy === b.id} onPress={() => unblock(b.id)} testID={`unblock-${b.id}`} />
                </View>
              ))}
            </View>
          )}
      </Sheet>
    </>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: space.s3, flexWrap: "wrap" } });
