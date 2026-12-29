/* « Ton équipe »: the week of the team in one block, the part of each member (they see each other here, unlike a club), then its
   conversation and its settings. Everything is counted by the server; the bar of a person compares them to the most active one. */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Platform, Share, StyleSheet, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Alert } from "../../components/Dialog";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { Format } from "../../core";
import * as api from "../../data/api";
import { useServerFlag } from "../../data/flags";
import { keys, useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { GUILD_REPORT_FLAG } from "../../lib/community";
import { guildInviteMessage } from "../../lib/invite";
import { Button, IconButton } from "../../ui/Button";
import { TextField } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { Block, ListRow, Progress } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Figure, Txt } from "../../ui/Txt";
import { Face, Failed, Mark, Notes, PartRow, useMyFace } from "./parts";
import { useBlocked, useTeam, useTeamChat } from "./reads";
import { useAct } from "./useAct";
import { firstName, portraitOf } from "./words";

export type Week = NonNullable<api.GuildWeek>;
type Mate = Week["members"][number];
/** iPhone: no text written by others without a way to report it and to block its author (App Store, rule 1.2). */
export function useConversation() {
  const moderation = useServerFlag(GUILD_REPORT_FLAG);
  return { moderation, open: Platform.OS !== "ios" || moderation };
}
export const spent = (minutes: number) => (minutes >= 1 ? Format.duration(minutes) : "0 min");

/** The four first members; I am always one of them. */
function shown(all: Mate[], owner: string): Mate[] {
  const four = all.slice(0, 4), mine = all.find((m) => m.id === owner);
  return mine && !four.includes(mine) ? [...four.slice(0, 3), mine] : four;
}

function Part({ m, owner, best, small, name, last }: { m: Mate; owner: string; best: number; small: boolean; name: string; last: boolean }) {
  const mine = m.id === owner, face = useMyFace(owner), friends = useSocial().data?.friends ?? [];
  const id = mine ? face : portraitOf(m.id, friends), who = mine ? t("community.common.you") : name, label = t("community.team.partOf", { name: mine ? t("community.common.you") : m.name });
  if (!small) return <PartRow testID={`team-member-${m.id}`} face={<Face id={id} who={m.id} name={m.name} />} name={who} detail={m.role === "owner" ? t("community.team.owner") : undefined} value={m.minutes} max={best} amount={spent(m.minutes)} label={label} mine={mine} last={last}
    control={mine ? undefined : <PlayerSafetyButton target={{ userId: m.id, name: m.name, where: "guild_member" }} testID={`safety-member-${m.id}`} />} />;
  return (
    <View style={styles.part} accessible accessibilityLabel={`${who}, ${spent(m.minutes)}`}>
      <Face id={id} who={m.id} name={m.name} size={28} />
      <Txt style={styles.who} numberOfLines={1}>{who}</Txt>
      <View style={styles.bar}><Progress value={m.minutes} max={best} label={label} tone={mine ? "space" : "other"} /></View>
      <Txt as="secondary">{spent(m.minutes)}</Txt>
    </View>
  );
}

export function TeamBlock({ owner, week, onOpen, onSettings }: { owner: string; week: Week; onOpen: () => void; onSettings: () => void }) {
  const [all, setAll] = useState(false);
  const { open } = useConversation();
  const team = useTeam(owner, week.guild_id);
  const chat = useTeamChat(owner, week.guild_id, open);
  const blocked = useBlocked(owner);
  const friends = useSocial().data?.friends ?? [];
  const face = useMyFace(owner);
  const members = week.members.filter((m) => !blocked.has(m.id)), best = Math.max(1, ...members.map((m) => m.minutes));
  /** A first name is enough here, unless two members share it. */
  const short = (m: Mate) => (members.filter((x) => firstName(x.name) === firstName(m.name)).length > 1 ? m.name : firstName(m.name));
  const last = [...(chat.data?.messages ?? [])].filter((m) => !blocked.has(m.sender_id)).pop(), mine = last?.sender_id === owner;
  return (
    <View style={styles.section} testID="team">
      <View style={styles.head}>
        <View style={styles.grow}><Txt as="section">{team.data?.name || t("community.team.name")}</Txt><Txt as="secondary">{team.data?.name ? t("community.team.detail", { count: week.members.length }) : t("community.common.persons", { count: week.members.length })}</Txt></View>
        <IconButton icon="settings" label={t("community.team.settings")} onPress={onSettings} testID="team-settings-open" />
      </View>
      <Block>
        <Txt>{t("community.team.goal")}</Txt>
        <Figure value={spent(week.minutes)} unit={t("community.team.of", { goal: spent(week.target) })} size="big" />
        <Progress value={week.minutes} max={Math.max(1, week.target)} label={t("community.team.bar")} tone="space" />
        <View style={styles.parts}>{shown(members, owner).map((m) => <Part key={m.id} m={m} owner={owner} best={best} small name={short(m)} last />)}</View>
        {members.length > 1 ? <Button kind="text" label={t("community.team.all", { count: members.length })} onPress={() => setAll(true)} testID="team-members-open" style={styles.start} /> : null}
      </Block>
      {team.failed ? <Failed text={t("community.team.error")} onRetry={() => { void team.refetch(); }} /> : null}
      <ListRow visual={last ? <Face id={mine ? face : portraitOf(last.sender_id, friends)} who={mine ? owner : last.sender_id} name={last.sender_name} /> : <Mark icon="send" />} title={last ? (mine ? t("community.common.you") : last.sender_name || t("community.common.somebody")) : t("community.team.chat")}
        detail={last ? last.content.replace(/\s+/g, " ").slice(0, 90) : open && chat.data ? t("community.team.noMessage") : undefined} onPress={onOpen} last testID="team-open" />
      <LocalSheet visible={all} tall onClose={() => setAll(false)} title={t("community.team.members")}><View>{members.map((m, i) => <Part key={m.id} m={m} owner={owner} best={best} small={false} name={m.name} last={i === members.length - 1} />)}</View></LocalSheet>
    </View>
  );
}

/** No team yet: one sentence, two ways in. */
export function NoTeam({ onCreate, onJoin }: { onCreate: () => void; onJoin: () => void }) {
  return (
    <View style={styles.section} testID="no-team">
      <Txt as="section">{t("community.team.name")}</Txt>
      <Txt>{t("community.team.create1")}</Txt>
      <View style={styles.two}>
        <Button label={t("community.team.create")} onPress={onCreate} testID="team-create" />
        <Button kind="secondary" label={t("community.team.haveCode")} onPress={onJoin} testID="team-join" />
      </View>
    </View>
  );
}

/** Creating a team, or joining one with its code (typed, or brought by a link). */
export function TeamFormSheet({ owner, mode, code = "", onClose }: { owner: string; mode: "create" | "join" | null; code?: string; onClose: () => void }) {
  const { act, busy, notice, forget } = useAct(owner);
  const [text, setText] = useState("");
  const [shownMode, setShown] = useState(mode);
  useEffect(() => { if (mode) { setShown(mode); setText(mode === "join" ? code : ""); forget(); } }, [mode, code, forget]);
  const joining = shownMode === "join", ready = joining ? !!text.trim() : text.trim().length >= 3;
  const submit = async () => {
    if (!ready) return;
    const r = await act("team", () => (joining ? api.guildJoin(text.trim().toUpperCase()) : api.guildCreate(text.trim(), "")), { sheet: true, done: t(joining ? "community.team.welcome" : "community.team.created"), named: true });
    if (r.ok) onClose();
  };
  return (
    <LocalSheet visible={!!mode} onClose={onClose} title={t(joining ? "community.team.haveCode" : "community.team.create")}
      footer={<Button label={t(joining ? "community.team.join" : "community.team.createYes")} disabled={!ready} loading={busy === "team"} onPress={submit} testID="team-submit" />}>
      <View style={styles.sheet} testID={`team-form-${shownMode ?? "create"}`}>
        {joining ? null : <Txt>{t("community.team.create1")}</Txt>}
        <TextField label={t(joining ? "community.team.codeField" : "community.team.nameField")} value={text} onChangeText={setText} maxLength={joining ? 16 : 28} autoCapitalize={joining ? "characters" : "sentences"} autoCorrect={!joining} placeholder={joining ? "G-AB12" : undefined} error={notice || undefined} testID="team-field" />
        <Txt as="secondary">{t("community.team.seen")}</Txt>
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

/** The code, how long the messages live, what the team sees, the last weeks, and leaving. */
export function TeamSettingsSheet({ owner, week, visible, onClose, onLeft }: { owner: string; week: Week | null; visible: boolean; onClose: () => void; onLeft?: () => void }) {
  const { act } = useAct(owner);
  const { open } = useConversation();
  const id = week?.guild_id ?? null;
  const team = useTeam(owner, visible ? id : null).data;
  const past = useQuery({ queryKey: ["guild-history", owner, id], queryFn: () => api.fetchGuildHistory(owner).catch(() => null), enabled: visible && !!id, staleTime: 30 * 60_000 }).data;
  const leave = async () => {
    onClose();
    await sheetsClosed();
    Alert.alert(team?.name ? t("community.team.leaveTitle", { name: team.name }) : t("community.team.leave"), t("community.team.leaveText"), [
      { text: t("common.cancel"), style: "cancel" },
      { text: t("community.team.leaveYes"), style: "destructive", onPress: async () => { const r = await act("leave", () => api.guildLeave(), { done: t("community.team.left"), read: [keys.social(owner)] }); if (r.ok) onLeft?.(); } },
    ]);
  };
  return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.team.settings")}>
      <View style={styles.sheet} testID="team-settings">
        <View style={styles.head} testID="guild-invite">
          <View style={styles.grow}><Txt as="secondary">{t("community.team.code")}</Txt><Txt as="figureRow" selectable testID="team-code">{team?.code || "—"}</Txt></View>
          <IconButton icon="share" label={t("community.team.invite")} disabled={!team?.code} onPress={() => { if (team?.code) Share.share({ message: guildInviteMessage(team.name, team.code) }).catch(() => {}); }} testID="team-invite" />
        </View>
        <Notes testID="team-notes" lines={[open && t("community.team.kept"), t("community.team.seen")]} />
        {past?.weeks.length ? <Txt testID="guild-chronicle">{t("community.team.held", { count: past.held, n: past.weeks.length })}</Txt> : null}
        <Button kind="text" label={t("community.team.leave")} onPress={() => { void leave(); }} testID="team-leave" style={styles.start} />
      </View>
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  section: { gap: 12 },
  head: { flexDirection: "row", alignItems: "center", gap: 12 },
  grow: { flex: 1, gap: 2 },
  parts: { gap: 10, marginTop: 16 },
  part: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 32 },
  who: { width: 88 },
  bar: { flex: 1 },
  two: { gap: 8 },
  sheet: { gap: 16, paddingTop: 8 },
  start: { alignSelf: "flex-start", paddingHorizontal: 0 },
});
