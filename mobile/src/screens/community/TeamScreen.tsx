/* The conversation of the team: the messages of the last 72 hours, the field, nothing above it (COM-11); what the team sees and how long
   the messages live are in its settings. A message of somebody else can be reported to TITAN and its author blocked (App Store, rule 1.2),
   both behind the server flag guild_report_v1: closed, the iPhone shows no message at all. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQueryClient } from "@tanstack/react-query";
import { useLayoutEffect, useRef, useState } from "react";
import { type ScrollView, StyleSheet, View } from "react-native";
import { Alert } from "../../components/Dialog";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { Format } from "../../core";
import type * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useSocial } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { blockGuildAuthor, GUILD_REPORT_REASONS, reportGuildMessage, type GuildReportReason } from "../../lib/community";
import { type GuildMessage, postGuildMessage } from "../../lib/nativeConnections";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider, useSpace } from "../../theme/space";
import { colors, layout, radius } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Chip, TextField } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { Empty, ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Chips, Face, Failed, useLast } from "./parts";
import { blocksKey, chatKey, refusal, useBlocked, useTeam, useTeamChat } from "./reads";
import { TeamSettingsSheet, useConversation } from "./Team";
import { useAct } from "./useAct";
import { portraitOf } from "./words";

type Props = NativeStackScreenProps<RootParams, "Team">;
const LAST = 30;

/** The refusals of the report function, in words. */
function reportRefusal(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? "");
  if (raw.includes("MESSAGE_NOT_FOUND")) return t("community.guildChat.reportGone");
  if (raw.includes("CANNOT_REPORT_SELF")) return t("community.guildChat.reportSelf");
  if (raw.includes("RATE_LIMITED")) return t("community.guildChat.reportLimit");
  return refusal(e);
}

export function TeamScreen({ navigation }: Props) {
  useLocale();
  const owner = useOwner();
  const social = useSocial();
  const week = social.data?.guild ?? null;
  const team = useTeam(owner, week?.guild_id ?? null).data;
  const [settings, setSettings] = useState(false);
  const back = () => navigation.navigate("Tabs", { screen: "Community", params: { vue: "clubs" } });
  const name = team?.name || t("community.team.chat"), known = !!week;
  useLayoutEffect(() => {
    navigation.setOptions({ title: name, headerRight: () => (known ? <SpaceProvider space="cercle"><IconButton icon="settings" label={t("community.team.settings")} onPress={() => setSettings(true)} testID="team-settings-open" /></SpaceProvider> : null) });
  }, [navigation, name, known]);
  if (!week) {
    return (
      <Screen padded={false} space="cercle"><View style={styles.page}>
        {social.data ? <Empty sentence={t("community.team.create1")} action={t("community.views.clubs")} onAction={back} /> : social.isError ? <ErrorState title={t("community.team.error")} error={social.error} onRetry={() => { void social.refetch(); }} /> : <Skeleton rows={5} />}
      </View></Screen>
    );
  }
  return (
    <>
      <Conversation key={`${owner}-${week.guild_id}`} owner={owner} team={week.guild_id} />
      <SpaceProvider space="cercle"><TeamSettingsSheet owner={owner} week={week} visible={settings} onClose={() => setSettings(false)} onLeft={back} /></SpaceProvider>
    </>
  );
}

function Conversation({ owner, team }: { owner: string; team: string }) {
  const { moderation, open } = useConversation();
  const chat = useTeamChat(owner, team, open);
  const blocked = useBlocked(owner, moderation);
  const { act, busy, online } = useAct(owner, reportRefusal);
  const qc = useQueryClient();
  const list = useRef<ScrollView>(null);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const [about, setAbout] = useState<GuildMessage | null>(null);
  const [reporting, setReporting] = useState<GuildMessage | null>(null);
  const messages = (chat.data?.messages ?? []).filter((m) => !moderation || !blocked.has(m.sender_id)).slice(-LAST);
  if (!open) return <Screen padded={false} space="cercle"><View style={styles.page}><Txt testID="guild-chat-unavailable">{t("community.guildChat.unavailableIos")}</Txt></View></Screen>;
  const send = async () => {
    if (!text.trim() || !chat.data) return;
    setError("");
    const r = await act("send", () => postGuildMessage(owner, text, chat.data!.maxLength).catch(() => { throw new Error("CHAT_UNCONFIRMED"); }), { social: false, sheet: true, read: [chatKey(owner, team)] });
    if (r.ok) setText("");
    else setError(online ? t("community.guildChat.sendError") : t("community.offline"));
  };
  const nameOf = (m: GuildMessage) => m.sender_name || t("community.guildChat.someone");
  const after = (next: () => void) => async () => { setAbout(null); await sheetsClosed(); next(); };
  // Gone at once, whatever the next reading says.
  const hide = (m: GuildMessage) => qc.setQueryData<api.BlockedAccount[]>(blocksKey(owner), (l) => [...(l ?? []), { id: m.sender_id, name: m.sender_name, at: new Date().toISOString() }]);
  const block = (m: GuildMessage) => Alert.alert(t("community.guildChat.blockTitle", { name: nameOf(m) }), t("community.guildChat.blockText"), [
    { text: t("common.cancel"), style: "cancel" },
    { text: t("community.guildChat.blockConfirm"), style: "destructive", onPress: () => { void act("block", () => blockGuildAuthor(owner, m.sender_id).then((r) => { hide(m); return r; }), { done: t("community.guildChat.blocked", { name: nameOf(m) }), read: [blocksKey(owner)] }); } },
  ]);
  const cost = chat.data?.cost ?? 0;
  return (
    <>
      <Screen ref={list} padded={false} space="cercle" keyboard refreshing={false} onRefresh={() => { void chat.refetch(); }} onContentSizeChange={() => list.current?.scrollToEnd({ animated: false })}
        footer={
          <View style={styles.write}>
            <View style={styles.field}>
              <TextField label={t("community.team.message")} value={text} onChangeText={setText} multiline maxLength={chat.data?.maxLength ?? 280} editable={busy !== "send"} error={error || undefined} testID="guild-message" />
              {cost ? <Txt as="secondary">{t("community.guildChat.cost", { count: cost })}</Txt> : null}
            </View>
            <IconButton icon="send" label={t("community.team.send")} disabled={!chat.data || !text.trim() || busy === "send"} onPress={() => { void send(); }} testID="guild-send" />
          </View>
        }>
        <View style={styles.page}>
          {messages.length ? <Messages owner={owner} list={messages} moderation={moderation} onOptions={setAbout} />
            : chat.failed ? <Failed text={t("community.guildChat.loadError")} onRetry={() => { void chat.refetch(); }} />
            : chat.data ? <Txt testID="no-message">{t("community.team.noMessage")}</Txt> : <Skeleton rows={4} />}
        </View>
      </Screen>
      <SpaceProvider space="cercle">
        <LocalSheet visible={!!about} onClose={() => setAbout(null)} title={about ? nameOf(about) : ""}>
          {about ? <View>
            <ListRow title={t("community.guildChat.report")} onPress={after(() => setReporting(about))} chevron={false} testID={`guild-report-${about.id}`} />
            <ListRow title={t("community.guildChat.block")} danger onPress={after(() => block(about))} chevron={false} last testID={`guild-block-${about.id}`} />
          </View> : null}
        </LocalSheet>
        <ReportSheet owner={owner} message={reporting} onClose={() => setReporting(null)} />
      </SpaceProvider>
    </>
  );
}

function Messages({ owner, list, moderation, onOptions }: { owner: string; list: GuildMessage[]; moderation: boolean; onOptions: (m: GuildMessage) => void }) {
  const space = useSpace();
  const friends = useSocial().data?.friends ?? [];
  let day = "";
  return (
    <View style={styles.list} testID="guild-messages">
      {list.map((m, i) => {
        const mine = m.sender_id === owner, today = Format.relativeDay(m.created_at), first = today !== day, follows = !first && list[i - 1]?.sender_id === m.sender_id, name = m.sender_name || t("community.guildChat.someone");
        day = today;
        return (
          <View key={m.id} style={follows ? undefined : styles.start}>
            {first ? <Txt as="secondary" center style={styles.day}>{today.charAt(0).toUpperCase() + today.slice(1)}</Txt> : null}
            <View style={[styles.line, mine && styles.mine]} testID={`guild-msg-${m.id}`}>
              {mine ? null : <View style={styles.face}>{follows ? null : <Face id={portraitOf(m.sender_id, friends)} size={28} />}</View>}
              <View style={[styles.words, mine && styles.right]}>
                {follows ? null : <Txt as="secondary">{`${mine ? t("community.common.you") : name}, ${Format.time(m.created_at).replace(/^0/, "")}`}</Txt>}
                <View style={[styles.bubble, mine && { borderColor: space.accent, borderWidth: 1 }]}><Txt selectable>{m.content}</Txt></View>
              </View>
              {moderation && !mine && m.sender_id ? <IconButton icon="more" color={colors.tx2} label={t("community.guildChat.optionsOf", { name })} onPress={() => onOptions(m)} testID={`guild-options-${m.id}`} /> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** « Signaler » one message: a short reason, an optional word (300 characters), then the server call. Nothing is sent before the tap. */
function ReportSheet({ owner, message, onClose }: { owner: string; message: GuildMessage | null; onClose: () => void }) {
  const { act, busy, notice, forget } = useAct(owner, reportRefusal);
  const [reason, setReason] = useState<GuildReportReason | null>(null);
  const [details, setDetails] = useState("");
  const m = useLast(message);
  const close = () => { setReason(null); setDetails(""); forget(); onClose(); };
  const submit = async () => {
    if (!m || !reason) return;
    const r = await act("report", () => reportGuildMessage(owner, m.id, reason, details), { sheet: true, social: false, done: t("community.guildChat.reported") });
    if (r.ok) close();
  };
  return (
    <LocalSheet visible={!!message} onClose={close} title={t("community.guildChat.reportTitle")} footer={
      <View style={styles.foot}>
        {notice ? <Txt as="secondary" tone="error" accessibilityRole="alert" testID="guild-report-error">{notice}</Txt> : null}
        <Button label={t("community.guildChat.reportSend")} disabled={!reason} loading={busy === "report"} onPress={submit} testID="guild-report-send" />
      </View>
    }>
      <View style={styles.sheet}>
        <Txt numberOfLines={3}>{t("community.guildChat.quoted", { text: m?.content ?? "" })}</Txt>
        <Txt as="row">{t("community.guildChat.reasonTitle")}</Txt>
        {/* i18n-dynamic: "community.guildChat.reason." (one chip per reason the server accepts) */}
        <Chips>{GUILD_REPORT_REASONS.map((r) => <Chip key={r} label={t(`community.guildChat.reason.${r}`)} selected={reason === r} onPress={() => setReason(r)} testID={`guild-reason-${r}`} />)}</Chips>
        <TextField label={t("community.guildChat.detailsLabel")} value={details} onChangeText={setDetails} multiline maxLength={300} testID="guild-report-details" />
        <Txt as="secondary">{t("community.guildChat.reportPrivacy")}</Txt>
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  page: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 },
  list: { gap: 4 },
  start: { marginTop: 12 },
  day: { paddingVertical: 8 },
  line: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
  mine: { justifyContent: "flex-end" },
  face: { width: 28 },
  words: { flexShrink: 1, maxWidth: "80%", gap: 4 },
  right: { alignItems: "flex-end" },
  bubble: { backgroundColor: colors.bg2, borderRadius: radius.r3, paddingHorizontal: 14, paddingVertical: 10 },
  write: { flexDirection: "row", alignItems: "flex-end", gap: 4 },
  field: { flex: 1 },
  sheet: { gap: 16, paddingTop: 8 },
  foot: { gap: 8 },
});
