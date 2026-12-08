/* V1.8.1 — a challenge or Grande Cordée invitation link opened on Android (https://titan-app.fr/defi?t=…, claimed by the app since
   V1.8.1). Native counterpart of the website's /defi page: the public preview (rules, never a name), then « S’encorder » or « Rejoindre
   le défi » on an explicit tap. Nothing is written before the tap; the server checks the one-use token, the limits and blocks. */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Cordee, type CordeePace, type CordeeRouteId } from "../../core/cordee";
import * as api from "../../data/api";
import { keys } from "../../data/hooks";
import { formatDate, hasMessage, t, useLocale } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { space } from "../../theme/tokens";
import { cordeeKey } from "./CordeePanel";

/* i18n-dynamic: "community.link.error." (one sentence per server refusal code) */
const ERROR_CODES = ["LINK_INVALID", "LINK_OWN_CHALLENGE", "CHALLENGE_FULL", "ACCOUNT_SUSPENDED", "SOCIAL_RATE_LIMIT"] as const;
const errorText = (code: (typeof ERROR_CODES)[number]) => t(`community.link.error.${code}`);
const metricText = (metric?: string) => (metric && hasMessage(`community.metric.${metric}`) ? t(`community.metric.${metric as "sessions"}`) : metric ?? "");
const reason = (e: unknown) => {
  const raw = String((e as { message?: string })?.message ?? e ?? "");
  const k = ERROR_CODES.find((x) => raw.includes(x));
  return k ? errorText(k) : errorMessage(e);
};
const when = (iso?: string) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime()) ? "" : formatDate(d, { weekday: "long", day: "numeric", month: "long" });
};

export function ChallengeLinkCard({ owner, token, online, onDone }: { owner: string; token: string; online: boolean; onDone: () => void }) {
  useLocale();
  const qc = useQueryClient();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const preview = useQuery({ queryKey: ["challenge-link", owner, token], queryFn: () => api.challengeLinkPreview(token), enabled: online, retry: false, staleTime: Infinity });
  const p = preview.data;
  if (!online) return <Card testID="challenge-link-offline"><T variant="small">{t("community.invite.offlineInvitation")}</T></Card>;
  if (preview.isLoading) return <Card><T variant="small">{t("community.invite.reading")}</T></Card>;
  if (preview.isError || !p?.valid) {
    return (
      <Card style={{ gap: space.s2 }} testID="challenge-link-invalid">
        <T variant="bodyStrong">{t("community.link.unavailable")}</T>
        <T variant="small">{errorText("LINK_INVALID")}</T>
        <Button small kind="ghost" label={t("common.close")} onPress={onDone} />
      </Card>
    );
  }
  const cordee = p.kind === "cordee";
  const route = cordee ? Cordee.ROUTES[p.route as CordeeRouteId] : null;
  const pace = cordee ? Cordee.PACES[p.pace as CordeePace] : null;
  const participants = Number(p.participants) || 0;

  async function join() {
    if (busy) return;
    setBusy(true);
    try {
      await api.challengeLinkAccept(owner, token);
      toast({ kind: "ok", title: cordee ? t("community.cordee.joinedToast") : t("community.challenge.joined"), message: cordee ? t("community.link.cordeeJoinedText") : t("community.link.challengeJoinedText") });
      await Promise.all([qc.invalidateQueries({ queryKey: cordeeKey(owner) }), qc.invalidateQueries({ queryKey: keys.social(owner) })]);
      onDone();
    } catch (e) {
      toast({ kind: "err", title: t("community.link.joinFailed"), message: reason(e) });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={{ gap: space.s3 }} testID="challenge-link-card">
      <T variant="eyebrow" tone="accent">{cordee ? t("community.link.cordeeEyebrow") : t("community.link.challengeEyebrow")}</T>
      <T variant="title">{p.title}</T>
      {route ? <T variant="small" tone="muted">{route.intro}</T> : null}
      {cordee ? (
        <T variant="small">{pace ? t("community.link.cordeeGoalPace", { goal: p.target, pace: pace.label.toLowerCase(), date: when(p.endsAt) }) : t("community.link.cordeeGoal", { goal: p.target, date: when(p.endsAt) })}</T>
      ) : (
        <T variant="small">{t("community.link.challengeGoal", { goal: p.target, metric: metricText(p.metric), date: when(p.endsAt) })}</T>
      )}
      <View style={styles.facts}>
        <T variant="caption" tone="muted">{cordee ? (participants > 1 ? t("community.link.membersMany", { n: participants }) : t("community.link.membersOne")) : participants > 1 ? t("community.link.participantsMany", { n: participants }) : t("community.link.participantsOne")}</T>
        {cordee ? <T variant="caption" tone="muted">{t("community.cordee.rule", { one: Cordee.RULE.oneLongueur, two: Cordee.RULE.twoLongueurs })}</T> : null}
        {cordee && p.route === Cordee.RELAY.route ? <T variant="caption" tone="muted">{t("community.link.relay", { name: Cordee.RELAY.name.charAt(0).toLowerCase() + Cordee.RELAY.name.slice(1) })}</T> : null}
        <T variant="caption" tone="muted">{cordee ? t("community.link.noRewardCordee") : t("community.link.noReward")}</T>
      </View>
      <T variant="caption" tone="faint">
        {cordee ? t("community.link.privacyCordee") : t("community.link.privacyChallenge")}
      </T>
      <View style={styles.row}>
        <Button small label={cordee ? t("community.cordee.rope") : t("community.link.joinChallenge")} loading={busy} onPress={join} testID="challenge-link-join" />
        <Button small kind="ghost" label={t("common.later")} disabled={busy} onPress={onDone} testID="challenge-link-later" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.s2, flexWrap: "wrap" },
  facts: { gap: space.s1 },
});
