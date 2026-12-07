/* The guild chat (titan_list_guild_messages / titan_send_guild_message). C2 (App Store rule 1.2, iOS anomaly P1-1, owner decision A7):
   text written by other members can be reported to the TITAN team (titan_guild_message_report_v1) and its author blocked (the existing
   titan_block_user, listed and undone in « Comptes bloqués »); a blocked author's messages leave the chat on this phone at once.
   Both actions sit behind the server flag guild_report_v1 (absent = closed): the app never calls a report function the server does not
   have. Until the owner opens it, iOS shows a neutral line instead of the chat; Android keeps the chat exactly as before. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { ask } from "./Dialog";
import { Field } from "./Field";
import { Sheet } from "./Sheet";
import { T } from "./Text";
import { fetchBlocks } from "../data/api";
import { useOwner } from "../data/auth";
import { useServerFlag } from "../data/flags";
import { keys } from "../data/hooks";
import { t, useLocale } from "../i18n";
import { blockGuildAuthor, GUILD_REPORT_FLAG, GUILD_REPORT_REASONS, reportGuildMessage, type GuildReportReason } from "../lib/community";
import { errorMessage } from "../lib/errors";
import { loadGuildChat, postGuildMessage, type GuildMessage } from "../lib/nativeConnections";
import { useOnline } from "../lib/network";
import { space } from "../theme/tokens";

type Chat = { owner: string; messages: GuildMessage[]; maxLength: number; cost: number };

export function GuildChat() {
  useLocale();
  const moderation = useServerFlag(GUILD_REPORT_FLAG);
  // iOS: no user-generated text without « Signaler » and « Bloquer » (rule 1.2). No date is promised.
  if (Platform.OS === "ios" && !moderation) {
    return (
      <Card testID="guild-chat-unavailable">
        <T variant="small" tone="muted">{t("community.guildChat.unavailableIos")}</T>
      </Card>
    );
  }
  return <GuildChatOpen moderation={moderation} />;
}

/** The server's refusal codes of the report function, in words; anything else is the generic error text. */
function reportError(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? "");
  if (raw.includes("MESSAGE_NOT_FOUND")) return t("community.guildChat.reportGone");
  if (raw.includes("CANNOT_REPORT_SELF")) return t("community.guildChat.reportSelf");
  if (raw.includes("RATE_LIMITED")) return t("community.guildChat.reportLimit");
  return errorMessage(e);
}

function GuildChatOpen({ moderation }: { moderation: boolean }) {
  const owner = useOwner(); const online = useOnline();
  const qc = useQueryClient();
  const [chat, setChat] = useState<Chat | null>(null);
  const [text, setText] = useState(""); const [busy, setBusy] = useState(false); const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [reporting, setReporting] = useState<GuildMessage | null>(null);
  const [hidden, setHidden] = useState<{ owner: string; ids: string[] }>({ owner, ids: [] });
  const sending = useRef(false); const generation = useRef(0); const blocking = useRef(false);
  // The account's own blocks (the list of « Comptes bloqués »): their messages never show, on any visit.
  const blocks = useQuery({ queryKey: ["blocks", owner], queryFn: () => fetchBlocks(owner), enabled: moderation && online, retry: false, staleTime: 60_000 });
  async function reload(epoch = generation.current) {
    try { const result = await loadGuildChat(owner); if (epoch === generation.current) { setChat({ ...result, owner }); setError(null); } }
    catch { if (epoch === generation.current) setError(t("community.guildChat.loadError")); }
  }
  useEffect(() => { const epoch = ++generation.current; setText(""); setChat(null); setNotice(null); setReporting(null); setHidden({ owner, ids: [] }); reload(epoch); return () => { generation.current++; }; }, [owner]);
  async function send() {
    if (sending.current || !online || chat?.owner !== owner) return;
    const epoch = generation.current; sending.current = true; setBusy(true); setError(null);
    try {
      await postGuildMessage(owner, text, chat.maxLength);
      if (epoch !== generation.current) return;
      setText(""); await reload(epoch);
    } catch { if (epoch === generation.current) setError(t("community.guildChat.sendError")); }
    finally { sending.current = false; if (epoch === generation.current) setBusy(false); }
  }
  async function block(m: GuildMessage) {
    if (blocking.current) return;
    if (!online) return setNotice(t("community.guildChat.offline"));
    const name = m.sender_name || t("community.guildChat.someone");
    const ok = await ask(t("community.guildChat.blockTitle", { name }), t("community.guildChat.blockText"), { confirmLabel: t("community.guildChat.blockConfirm"), cancelLabel: t("common.cancel") });
    if (!ok) return;
    blocking.current = true;
    try {
      await blockGuildAuthor(owner, m.sender_id);
      setHidden((h) => ({ owner, ids: h.owner === owner ? [...h.ids, m.sender_id] : [m.sender_id] }));
      setNotice(t("community.guildChat.blocked", { name }));
      await Promise.all([qc.invalidateQueries({ queryKey: ["blocks", owner] }), qc.invalidateQueries({ queryKey: keys.social(owner) })]);
    } catch (e) {
      setNotice(errorMessage(e));
    } finally {
      blocking.current = false;
    }
  }
  const current = chat?.owner === owner ? chat : null;
  const blockedIds = new Set([...(blocks.data ?? []).map((b) => b.id), ...(hidden.owner === owner ? hidden.ids : [])]);
  const messages = (current?.messages ?? []).filter((m) => !moderation || !blockedIds.has(m.sender_id));
  return <Card>
    <T variant="bodyStrong">{t("community.guildChat.title")}</T>
    <T variant="caption" tone="muted">{t("community.guildChat.intro")}</T>
    {messages.map((m) => {
      const other = moderation && !!m.sender_id && m.sender_id !== owner;
      const name = m.sender_name || t("community.guildChat.someone");
      return <Card key={m.id} testID={`guild-msg-${m.id}`}>
        <T variant="small">{m.sender_name}</T><T>{m.content}</T>
        {other ? <View style={styles.actions}>
          <Button small kind="ghost" icon="flag" label={t("community.guildChat.report")} accessibilityHint={t("community.guildChat.reportHint", { name })} onPress={() => { setNotice(null); setReporting(m); }} testID={`guild-report-${m.id}`} />
          <Button small kind="ghost" icon="lock" label={t("community.guildChat.block")} accessibilityHint={t("community.guildChat.blockHint", { name })} onPress={() => block(m)} testID={`guild-block-${m.id}`} />
        </View> : null}
      </Card>;
    })}
    {current && !messages.length ? <T tone="muted">{t("community.guildChat.empty")}</T> : null}
    <Field label={t("community.guildChat.field")} value={text} onChangeText={setText} multiline maxLength={current?.maxLength ?? 280} editable={!busy} testID="guild-message" />
    <Button label={current?.cost ? t("community.guildChat.sendCost", { cost: current.cost }) : t("community.guildChat.send")} disabled={!current || !text.trim() || !online} loading={busy} onPress={send} testID="guild-send" />
    <Button small kind="ghost" label={t("community.guildChat.refresh")} onPress={() => reload()} disabled={busy} />
    {moderation ? <T variant="caption" tone="faint">{t("community.guildChat.moderationNote")}</T> : null}
    {notice ? <T variant="small" accessibilityRole="alert" accessibilityLiveRegion="polite" testID="guild-notice">{notice}</T> : null}
    {error ? <T tone="warn" accessibilityRole="alert">{error}</T> : null}
    {reporting ? <ReportSheet owner={owner} online={online} message={reporting} onClose={() => setReporting(null)} onDone={(n) => { setReporting(null); setNotice(n); }} /> : null}
  </Card>;
}

/** « Signaler » one message: a short reason, an optional word (300 characters), then the server call. Nothing is sent before the tap. */
function ReportSheet({ owner, online, message, onClose, onDone }: { owner: string; online: boolean; message: GuildMessage; onClose: () => void; onDone: (notice: string) => void }) {
  const [reason, setReason] = useState<GuildReportReason | null>(null);
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const lock = useRef(false);
  async function submit() {
    if (lock.current || !reason) return;
    if (!online) return setError(t("community.guildChat.offline"));
    lock.current = true; setBusy(true); setError(null);
    try {
      await reportGuildMessage(owner, message.id, reason, details);
      onDone(t("community.guildChat.reported"));
    } catch (e) {
      setError(reportError(e));
    } finally {
      lock.current = false; setBusy(false);
    }
  }
  return (
    <Sheet visible onClose={onClose} title={t("community.guildChat.reportTitle")}
      footer={<View style={{ gap: space.s2 }}>
        {error ? <T variant="small" tone="err" accessibilityRole="alert" testID="guild-report-error">{error}</T> : null}
        <Button label={t("community.guildChat.reportSend")} disabled={!reason} loading={busy} onPress={submit} testID="guild-report-send" />
      </View>}>
      <T variant="small" tone="muted">{t("community.guildChat.reportIntro", { name: message.sender_name || t("community.guildChat.someone") })}</T>
      <T variant="small" numberOfLines={3}>{t("community.guildChat.quoted", { text: message.content })}</T>
      <T variant="bodyStrong">{t("community.guildChat.reasonTitle")}</T>
      {/* i18n-dynamic: "community.guildChat.reason." (one chip per reason the server accepts) */}
      <View style={styles.reasons} accessibilityRole="radiogroup">
        {GUILD_REPORT_REASONS.map((r) => <Chip key={r} label={t(`community.guildChat.reason.${r}`)} selected={reason === r} onPress={() => setReason(r)} testID={`guild-reason-${r}`} />)}
      </View>
      <Field label={t("community.guildChat.detailsLabel")} value={details} onChangeText={setDetails} multiline maxLength={300} testID="guild-report-details" />
      <T variant="caption" tone="faint">{t("community.guildChat.reportPrivacy")}</T>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  reasons: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
});
