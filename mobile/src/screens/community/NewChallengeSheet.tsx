/* Launching a challenge in one sheet: with whom, what, how much (already written), how long. « Ensemble » adds up, « Face à face »
   compares, « Par lien » is for somebody who is not a friend yet; the server keeps the same challenge for the three. The objective
   follows the choices until it is written by hand. */
import { useEffect, useState } from "react";
import { Share, StyleSheet, View } from "react-native";
import { ChoisirNom } from "../../components/ChoisirNom";
import { Sports } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { challengeInviteMessage, challengeInviteUrl } from "../../lib/invite";
import { Button } from "../../ui/Button";
import { Chip, MeasureField } from "../../ui/Controls";
import { sheetsClosed } from "../../ui/modalTurn";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { Chips, Group, Mark, useLast } from "./parts";
import { useAct } from "./useAct";
import { amount, DISTANCE_SPORTS, METRICS, type Metric } from "./words";

export type ChallengeKind = "ensemble" | "face" | "lien";
/** For seven days and one person; the server's limits are its own. */
const START: Record<Metric, number> = { effort_minutes: 300, active_days: 4, sessions: 4, distance_km: 30 };
const DAYS = ["7", "14", "30"] as const;
const FIRST_FRIENDS = 8;

const goalFor = (metric: Metric, days: number, people: number) => {
  const step = metric === "effort_minutes" ? 10 : metric === "distance_km" ? 5 : 1;
  const top = metric === "active_days" && days ? days * people : 100_000;
  return Math.max(1, Math.min(top, Math.round((START[metric] * (days / 7) * people) / step) * step || step));
};
const read = (text: string) => Number(text.replace(/\s/g, "").replace(",", "."));

/* i18n-dynamic: "community.metric." i18n-dynamic: "community.most." i18n-dynamic: "community.sum." i18n-dynamic: "community.unit." i18n-dynamic: "community.new." */
export function challengeName(kind: ChallengeKind, metric: Metric, goal: number, sport: string): string {
  const value = metric === "distance_km" ? t("community.new.ofSport", { value: amount(metric, goal), sport: Sports.label(sport).toLowerCase() }) : amount(metric, goal);
  return (kind === "ensemble" ? t("community.new.nameTogether", { value }) : metric === "distance_km" ? value : t(`community.most.${metric}`)).replace(/\s+/g, " ").slice(0, 60);
}

type Props = { kind: ChallengeKind | null; /** Already chosen, from their page. */ friend?: string; onClose: () => void; onInvite?: () => void; /** The two other ways of moving forward together, when they are open. */ onDuo?: () => void; onCordee?: () => void; onKind?: (kind: ChallengeKind) => void };

export function NewChallengeSheet(props: Props) {
  const kind = useLast(props.kind);
  if (!kind) return null;
  return <Form key={`${kind}-${props.friend ?? ""}`} {...props} kind={kind} visible={!!props.kind} />;
}

function Form({ kind, visible, friend, onClose, onInvite, onDuo, onCordee, onKind }: Props & { kind: ChallengeKind; visible: boolean }) {
  const owner = useOwner();
  const friends = useSocial().data?.friends ?? [];
  const { act, busy, notice, forget } = useAct(owner);
  const [who, setWho] = useState<string[]>([]);
  const [metric, setMetric] = useState<Metric>("effort_minutes");
  const [sport, setSport] = useState<string>("running");
  const [days, setDays] = useState<string>("7");
  const [free, setFree] = useState("10");
  const [written, setWritten] = useState<string | null>(null);
  const [everybody, setEverybody] = useState(false);
  const [error, setError] = useState("");
  const [link, setLink] = useState<{ title: string; token: string } | null>(null);
  useEffect(() => {
    if (!visible) return;
    setWho(friend ? [friend] : []); setMetric("effort_minutes"); setSport("running"); setDays("7"); setFree("10"); setWritten(null); setError(""); setLink(null); forget();
  }, [visible, friend, forget]);
  const length = days === "other" ? Math.round(read(free)) || 0 : Number(days);
  const people = kind === "ensemble" ? who.length + 1 : 1;
  const goal = written ?? String(goalFor(metric, length, people));
  const byLink = kind === "lien";
  const after = (next?: () => void) => async () => { onClose(); await sheetsClosed(); next?.(); };

  async function launch() {
    const target = read(goal);
    const wrong = !byLink && !who.length ? t("community.new.errFriend") : who.length > 10 ? t("community.new.errTen") : !(target > 0) ? t("community.new.errGoal") : length < 1 || length > 31 ? t("community.new.errDays") : "";
    setError(wrong);
    if (wrong) return;
    const p = { title: challengeName(kind, metric, target, sport), metric, sport: metric === "distance_km" ? sport : null, target, days: length };
    if (byLink) {
      const r = await act("launch", () => api.challengeOpenCreate(p), { sheet: true, named: true });
      // The link is shown once by the server: the sheet keeps it, even when the sharing is given up.
      if (r.ok && r.value?.token) { setLink({ title: p.title, token: r.value.token }); send(p.title, r.value.token); } else if (r.ok) onClose();
      return;
    }
    const r = await act("launch", () => api.challengeCreate({ ...p, invitees: who }), { sheet: true, done: t("community.new.launched"), named: true });
    if (r.ok) onClose();
  }
  const send = (title: string, token: string) => { Share.share({ message: challengeInviteMessage(title, token) }).catch(() => {}); };

  if (link) return (
    <LocalSheet visible={visible} onClose={onClose} title={t("community.new.lien")}>
      <View style={styles.body} testID="challenge-link-ready">
        <Txt accessibilityLiveRegion="polite">{t("community.links.ready")}</Txt>
        <Txt as="secondary" selectable>{challengeInviteUrl(link.token)}</Txt>
        <Button icon="share" label={t("community.links.send")} onPress={() => send(link.title, link.token)} testID="challenge-link-send" />
      </View>
    </LocalSheet>
  );
  if (!byLink && !friends.length) return (
    <LocalSheet visible={visible} onClose={onClose} title={t(`community.new.${kind}`)}>
      <View style={styles.body}>
        <Txt>{t("community.new.noFriend")}</Txt>
        {onInvite ? <Button icon="userPlus" label={t("community.friends.inviteSomebody")} onPress={after(onInvite)} testID="challenge-invite" /> : null}
        {onKind ? <Button kind="secondary" icon="link" label={t("community.new.lien")} onPress={() => onKind("lien")} testID="challenge-by-link" /> : null}
      </View>
    </LocalSheet>
  );
  const listed = everybody || friends.findIndex((f) => f.id === friend) >= FIRST_FRIENDS ? friends : friends.slice(0, FIRST_FRIENDS);
  const said = error || notice;
  return (
    <LocalSheet visible={visible} tall onClose={onClose} title={t(`community.new.${kind}`)} footer={
      <View style={styles.foot}>
        {said ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID="challenge-error">{said}</Txt> : null}
        <Button label={byLink ? t("community.new.create") : t("community.new.launch")} loading={busy === "launch"} onPress={launch} testID="challenge-submit" />
      </View>
    }>
      <View style={styles.body} testID={`new-challenge-${kind}`}>
        {byLink ? null : (
          <Group title={t(kind === "face" ? "community.new.against" : "community.new.with")}>
            <Chips>
              {listed.map((f) => <Chip key={f.id} label={f.name} selected={who.includes(f.id)} onPress={() => { setError(""); setWho((l) => (l.includes(f.id) ? l.filter((x) => x !== f.id) : [...l, f.id])); }} testID={`challenge-friend-${f.id}`} />)}
            </Chips>
            {listed.length < friends.length ? <Button kind="text" label={t("community.friends.all", { count: friends.length })} onPress={() => setEverybody(true)} /> : null}
          </Group>
        )}
        <Group title={t("community.new.what")}>
          <Chips>{METRICS.map((m) => <Chip key={m} label={t(kind === "ensemble" ? `community.sum.${m}` : `community.metric.${m}`)} selected={metric === m} onPress={() => { setMetric(m); setWritten(null); }} testID={`challenge-metric-${m}`} />)}</Chips>
        </Group>
        {metric === "distance_km" ? (
          <Group title={t("community.new.sport")}>
            <Chips>{DISTANCE_SPORTS.map((id) => <Chip key={id} label={Sports.label(id)} selected={sport === id} onPress={() => setSport(id)} testID={`challenge-sport-${id}`} />)}</Chips>
          </Group>
        ) : null}
        <MeasureField label={t("community.new.goal")} unit={t(`community.unit.${metric}`)} value={goal} onChangeText={(v) => { setError(""); setWritten(v); }} keyboardType={metric === "distance_km" ? "decimal-pad" : "number-pad"} testID="challenge-goal" />
        <Group title={t("community.new.during")}>
          <Chips>{[...DAYS, "other"].map((d) => <Chip key={d} label={d === "other" ? t("community.new.other") : t("common.days", { count: Number(d) })} selected={days === d} onPress={() => { setError(""); setDays(d); }} testID={`challenge-days-${d}`} />)}</Chips>
          {days === "other" ? <MeasureField label={t("community.new.howLong")} unit={t("community.unit.active_days")} value={free} onChangeText={(v) => { setError(""); setFree(v); }} keyboardType="number-pad" testID="challenge-days" /> : null}
        </Group>
        {metric === "effort_minutes" ? <Txt as="secondary">{t("community.common.ninety")}</Txt> : null}
        {kind === "ensemble" && (onDuo || onCordee) ? (
          <Group title={t("community.new.pace")}>
            <View>
              {onDuo ? <ListRow visual={<Mark icon="group" />} title={t("community.duo.name")} detail={t("community.duo.detail")} onPress={after(onDuo)} last={!onCordee} testID="open-duo" /> : null}
              {onCordee ? <ListRow visual={<Mark icon="route" />} title={t("community.cordee.name")} detail={t("community.cordee.detail")} onPress={after(onCordee)} last testID="cordee-new" /> : null}
            </View>
          </Group>
        ) : null}
      </View>
      <ChoisirNom />
    </LocalSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: 20, paddingTop: 8, paddingBottom: 8 },
  foot: { gap: 8 },
});
