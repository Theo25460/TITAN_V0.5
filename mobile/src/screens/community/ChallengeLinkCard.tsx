/* A challenge or Grande Cordée invitation link opened on the phone (https://titan-app.fr/defi?t=…): the public preview, never a name, then
   one answer on an explicit tap. Nothing is written before it; the server checks the one-use token, the limits and the blocks. */
import { useQuery } from "@tanstack/react-query";
import { StyleSheet, View } from "react-native";
import { Sports } from "../../core";
import { Cordee, type CordeePace, type CordeeRouteId } from "../../core/cordee";
import * as api from "../../data/api";
import { formatDate, t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Failed, Notes } from "./parts";
import { cordeeKey } from "./reads";
import { useAct } from "./useAct";
import { amount, lower } from "./words";

const day = (iso?: string) => {
  const d = new Date(iso ?? "");
  return Number.isNaN(d.getTime()) ? "" : formatDate(d, { weekday: "long", day: "numeric", month: "long" });
};

export function ChallengeLinkCard({ owner, token, onDone }: { owner: string; token: string; onDone: () => void }) {
  const online = useOnline();
  const { act, busy } = useAct(owner);
  const preview = useQuery({ queryKey: ["challenge-link", owner, token], queryFn: () => api.challengeLinkPreview(token), enabled: online, retry: false, staleTime: Infinity });
  const p = preview.data;
  if (!p && !online) return <Txt as="secondary" testID="challenge-link-offline">{t("community.offline")}</Txt>;
  if (!p && !preview.isError) return <Skeleton rows={2} />;
  // A failed reading is not a finished challenge: it is said, and can be tried again.
  if (!p && preview.isError) return <View testID="challenge-link-failed"><Failed text={t("community.link.error")} onRetry={() => { void preview.refetch(); }} /></View>;
  if (!p?.valid) {
    return (
      <View style={styles.card} testID="challenge-link-invalid">
        <Txt as="section">{t("community.link.over")}</Txt>
        <Txt>{t("community.link.used")}</Txt>
        <Button kind="secondary" label={t("common.close")} onPress={onDone} testID="challenge-link-close" />
      </View>
    );
  }
  const cordee = p.kind === "cordee", route = cordee ? Cordee.ROUTES[p.route as CordeeRouteId] : null, pace = cordee ? Cordee.PACES[p.pace as CordeePace] : null;
  const people = Math.max(1, Number(p.participants) || 0), date = day(p.endsAt);
  const goal = cordee
    ? t(pace ? "community.link.pitchesPace" : "community.link.pitches", { n: p.target ?? 0, day: date, pace: pace ? lower(pace.label) : "" })
    : t(p.sport ? "community.link.goalSport" : "community.link.goal", { value: amount(p.metric, p.target), sport: p.sport ? lower(Sports.label(p.sport)) : "", day: date });
  const join = async () => {
    const r = await act("link", () => api.challengeLinkAccept(owner, token), { done: t(cordee ? "community.cordee.joined" : "community.challenge.accepted"), read: [cordeeKey(owner)], named: true });
    if (r.ok) onDone();
  };
  return (
    <View style={styles.card} testID="challenge-link-card">
      <Txt as="section">{t(cordee ? "community.link.cordeeTitle" : "community.link.title")}</Txt>
      <Txt as="row">{route?.name ?? p.title}</Txt>
      {route ? <Txt>{route.intro}</Txt> : null}
      <Txt>{goal}</Txt>
      <Txt as="secondary">{t(cordee ? "community.link.roped" : "community.link.people", { count: people })}</Txt>
      <Notes lines={[t("community.link.after"), p.metric === "effort_minutes" && t("community.common.ninety"), cordee && t("community.cordee.count1", { minutes: Cordee.RULE.oneLongueur }), cordee && t("community.cordee.count2", { minutes: Cordee.RULE.twoLongueurs }),
        cordee && p.route === Cordee.RELAY.route && t("community.link.relay", { name: Cordee.RELAY.name }), t(cordee ? "community.link.seenCordee" : "community.link.seen")]} />
      <Button label={t(cordee ? "community.link.joinCordee" : "community.link.join")} loading={busy === "link"} onPress={join} testID="challenge-link-join" />
      <Button kind="text" label={t("common.later")} disabled={!!busy} onPress={onDone} testID="challenge-link-later" />
    </View>
  );
}

const styles = StyleSheet.create({ card: { gap: 12 } });
