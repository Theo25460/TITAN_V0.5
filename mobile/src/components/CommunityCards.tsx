/* Lot 8 « communauté » on the QG — the circle is visible where the day starts:
   C1 « Ton cercle » (requests, encouragements received, challenges in progress), C8 the guild's week and its shared celebration,
   C10 the duo pact, C2 friends' moments with one-tap encouragement, C5 today's intentions (mine and my friends'). */
import { useNavigation } from "@react-navigation/native";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { View } from "react-native";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { useServerFlag } from "../data/flags";
import { keys, useSocial } from "../data/hooks";
import { t, useLocale } from "../i18n";
import { dayKey } from "../lib/habits";
import { errorMessage } from "../lib/errors";
import { useOnline } from "../lib/network";
import { space } from "../theme/tokens";
import { Button } from "./Button";
import { Card } from "./Card";
import { Chip } from "./Chip";
import { PlayerSafetyButton } from "./PlayerSafety";
import { Field } from "./Field";
import { ProgressBar } from "./Progress";
import { T } from "./Text";
import { useToast } from "./Toast";

/** C1 + C8 + C10: one card that says what the circle is doing for you right now. */
export function CircleCard() {
  useLocale();
  const navigation = useNavigation();
  const owner = useOwner();
  const s = useSocial().data;
  const duo = useQuery({ queryKey: ["duo", owner], queryFn: () => api.fetchDuo(owner).catch(() => null), staleTime: 60_000 });
  if (!s) return null;
  const weekAgo = Date.now() - 7 * 86_400_000;
  const cheers = s.moments.filter((m) => m.mine && new Date(m.created_at).getTime() >= weekAgo).reduce((n, m) => n + (m.cheers || 0), 0);
  const challenges = s.challenges.filter((c) => c.status === "active" && c.my_status === "joined").length;
  const invited = s.challenges.filter((c) => c.status === "active" && c.my_status === "invited").length;
  const g = s.guild;
  const guildDone = !!g && g.minutes >= g.target;
  const d = duo.data && duo.data.status === "active" ? duo.data : null;
  const lines = [
    s.requests_in.length ? t("community.circle.requests", { count: s.requests_in.length }) : null,
    cheers ? t("community.circle.cheers", { count: cheers }) : null,
    invited ? t("community.circle.invited", { count: invited }) : null,
    challenges ? t("community.circle.challenges", { count: challenges }) : null,
    d ? t("community.circle.duo", { name: d.partner.name, together: t("community.circle.together", { count: d.together }), left: t("community.circle.left", { count: d.daysLeft }) }) : null,
  ].filter(Boolean) as string[];
  if (!lines.length && !g) return null;
  return (
    <Card onPress={() => navigation.navigate("Tabs", { screen: "Community" })} tone={guildDone ? "amber" : "ruled"} style={{ gap: 6 }} accessibilityLabel={t("community.circle.a11y", { lines: lines.join(". ") })} testID="qg-circle">
      <T variant="title" tone={guildDone ? "amber" : "default"}>{t("community.circle.title")}</T>
      {lines.map((l) => <T key={l} variant="small">{l}</T>)}
      {g ? (
        <View style={{ gap: 4 }}>
          <T variant="small" tone={guildDone ? "amber" : undefined} testID="qg-guild">
            {guildDone ? t("community.circle.guildDone", { minutes: g.minutes, goal: g.target }) : t("community.circle.guildWeek", { minutes: g.minutes, goal: g.target })}
          </T>
          <ProgressBar value={g.minutes / Math.max(1, g.target)} height={5} accessibilityLabel={t("community.circle.guildProgress")} />
        </View>
      ) : null}
    </Card>
  );
}

/** C2: the latest moments of friends, with one-tap encouragement. */
export function FriendsFeedCard() {
  useLocale();
  const owner = useOwner();
  const qc = useQueryClient();
  const online = useOnline();
  const toast = useToast();
  const s = useSocial().data;
  const cheer = useMutation({
    mutationFn: (id: string) => api.momentCheer(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: keys.social(owner) }),
    onError: (e) => toast({ kind: "err", title: t("community.feed.cheerFailed"), message: errorMessage(e) }),
  });
  const items = (s?.moments ?? []).filter((m) => !m.mine).slice(0, 3);
  if (!items.length) return null;
  return (
    <Card tone="ruled" style={{ gap: space.s2 }} testID="qg-feed">
      <T variant="title">{t("community.feed.title")}</T>
      {items.map((m) => (
        <View key={m.id} style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
          <View style={{ flex: 1 }}>
            <T variant="bodyStrong" numberOfLines={1}>{m.author.name}</T>
            <T variant="small" numberOfLines={2}>{m.title}</T>
          </View>
          <Chip label={m.cheered ? t("community.feed.cheered") : t("community.feed.cheer")} icon="heart" selected={m.cheered} onPress={() => { if (!m.cheered && online) cheer.mutate(m.id); }} />
          <PlayerSafetyButton target={{ userId: m.author.id, name: m.author.name, kind: "moment", targetId: m.id, where: "qg_feed" }} testID={`safety-feed-${m.id}`} />
        </View>
      ))}
    </Card>
  );
}

/** C5: today's intention (« Ce soir : 30 min de vélo »), shared with friends if wanted, and friends' intentions to encourage.
    FF-05: behind the server flag screens.intents, closed by default as on the website (rendez-vous.js): closed, nothing is read. */
export function IntentCard({ now = new Date() }: { now?: Date }) {
  return useServerFlag("screens.intents") ? <IntentCardOpen now={now} /> : null;
}

function IntentCardOpen({ now }: { now: Date }) {
  useLocale();
  const owner = useOwner();
  const qc = useQueryClient();
  const online = useOnline();
  const toast = useToast();
  const day = dayKey(now);
  const q = useQuery({ queryKey: ["intents", owner, day], queryFn: () => api.fetchIntents(owner, day).catch(() => null), staleTime: 60_000 });
  const [text, setText] = useState("");
  const [share, setShare] = useState(true);
  const act = useMutation({
    mutationFn: async (fn: () => Promise<unknown>) => {
      if (!online) throw new Error(t("community.common.offline"));
      return fn();
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["intents", owner, day] }),
    onError: (e) => toast({ kind: "err", title: t("community.common.actionFailed"), message: errorMessage(e) }),
  });
  if (q.data === null) return null;
  const mine = q.data?.mine;
  const friends = q.data?.friends ?? [];
  return (
    <Card tone="ruled" style={{ gap: space.s2 }} testID="qg-intent">
      <T variant="title">{t("community.intent.title")}</T>
      {mine ? (
        <View style={{ gap: 4 }}>
          <T variant="bodyStrong">{mine.done ? "✓ " : ""}{mine.intent}</T>
          <T variant="caption" tone="muted">{mine.visibility === "friends" ? (mine.cheers ? t("community.intent.sharedCheers", { cheers: t("community.main.cheers", { count: mine.cheers }) }) : t("community.intent.shared")) : t("community.intent.private")}</T>
          {!mine.done ? <Button small kind="ghost" label={t("community.intent.done")} onPress={() => act.mutate(() => api.intentDone(owner, day, true))} testID="intent-done" /> : null}
        </View>
      ) : (
        <View style={{ gap: 6 }}>
          <Field value={text} onChangeText={setText} maxLength={80} placeholder={t("community.intent.placeholder")} testID="intent-text" />
          <View style={{ flexDirection: "row", gap: 6, alignItems: "center" }}>
            <Chip label={t("community.intent.shareFriends")} selected={share} onPress={() => setShare(!share)} />
            <View style={{ flex: 1 }} />
            <Button small label={t("community.intent.announce")} disabled={text.trim().length < 3} loading={act.isPending} onPress={() => act.mutate(() => api.intentSet(owner, day, text.trim(), share))} testID="intent-set" />
          </View>
          <T variant="caption" tone="faint">{t("community.intent.hint")}</T>
        </View>
      )}
      {friends.slice(0, 4).map((f) => (
        <View key={f.userId} style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
          <T variant="small" style={{ flex: 1 }}>{f.done ? "✓ " : ""}{t("community.intent.friend", { name: f.name, intent: f.intent })}</T>
          <Chip label={f.cheered ? t("community.feed.cheered") : t("community.intent.go")} selected={f.cheered} onPress={() => act.mutate(() => api.intentCheer(owner, f.userId, day, !f.cheered))} />
          {/* E3-12: a friend's intent is their own text: the player can be reported or blocked from here too. */}
          <PlayerSafetyButton target={{ userId: f.userId, name: f.name, where: "intent" }} testID={`safety-intent-${f.userId}`} />
        </View>
      ))}
    </Card>
  );
}
