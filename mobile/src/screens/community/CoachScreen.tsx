/* B2 P0-4 (A-3), minimal native coach space: what the coach has to decide and the athletes followed, with the places of the offer, read
   from the server's existing answers (titan_coach_portal snapshot; titan_coach_followup_v1 queue, behind screens.coach_followup, as on
   the website). Read-only: every decision opens the website's coaching space (/coaching), where the full workspace lives. Reached from
   Communauté › Mes suivis de coaching only when the account has a Coach offer or follows at least one athlete. Like the rest of the
   coaching data, nothing here is stored on the phone. */
import { useEffect, useState } from "react";
import { Linking, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { Sports } from "../../core";
import { CoachFollowup } from "../../core/coachFollowup";
import { coachFollowup, ownerRpc } from "../../data/api";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { useOnline } from "../../lib/network";
import { webUrl } from "../../lib/webHub";
import { space } from "../../theme/tokens";

export type CoachLink = { id: string; athlete_id: string; athlete_name: string; coach_id: string; coach_name: string; paused: boolean; sport?: string | null };
export type CoachSnapshot = { owner: string; capacity?: number; seatsUsed?: number; plan?: { plan: "coach" | "coach_pro"; seats?: number } | null; links: CoachLink[] };
type QueueRow = { id: string; athlete_name?: string; title: string; sport: string; state: string; coach_next?: string };
type Queue = { owner: string; rows: QueueRow[]; paused?: number };
type ForCoach = (row: QueueRow) => { label: string; text: string; next: string; nextLabel: string };
const forCoach = (CoachFollowup as unknown as { forCoach: ForCoach }).forCoach;

export const COACHING_URL = webUrl("/coaching");

/** Who sees the coach space: an account with a Coach offer, or following at least one athlete whose share is active. */
export const isCoach = (owner: string, s: CoachSnapshot | null | undefined) => !!s && (!!s.plan || s.links.some((l) => l.coach_id === owner && !l.paused));

/** « 4 / 5 places · 1 en pause »: the athletes followed against the places of the offer, paused ones said apart. */
export function placesLine(owner: string, s: CoachSnapshot) {
  const mine = s.links.filter((l) => l.coach_id === owner);
  const paused = mine.filter((l) => l.paused).length;
  const cap = Number(s.capacity);
  const head = Number.isFinite(cap) && cap > 0 ? `${mine.length} / ${cap} place${cap > 1 ? "s" : ""}` : `${mine.length} sportif${mine.length > 1 ? "s" : ""} suivi${mine.length > 1 ? "s" : ""}`;
  return `${head}${paused ? ` · ${paused} en pause` : ""}`;
}

export function CoachScreen() {
  const owner = useOwner();
  const online = useOnline();
  const followOn = useServerFlag("screens.coach_followup");
  const [snapshot, setSnapshot] = useState<CoachSnapshot | null>(null);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setFailed(false);
    if (!online || owner.startsWith("guest_")) return;
    void ownerRpc<CoachSnapshot>(owner, "titan_coach_portal", { p_action: "snapshot", p_data: {} }, () => live)
      .then((s) => { if (s.owner !== owner) throw new Error("AUTH_REQUIRED"); if (live) setSnapshot(s); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [owner, online, attempt]);
  useEffect(() => {
    let live = true;
    setQueue(null);
    if (!online || !followOn || !snapshot) return;
    void coachFollowup<Queue>(owner, "queue", {})
      .then((q) => { if (live && q?.owner === owner && Array.isArray(q.rows)) setQueue(q); })
      .catch(() => {});
    return () => { live = false; };
  }, [owner, online, followOn, snapshot]);

  const site = <Button kind="secondary" icon="globe" label="Ouvrir l’espace coach sur le site" onPress={() => Linking.openURL(COACHING_URL).catch(() => {})} testID="coach-site" />;
  if (!online) return <Screen><T>Reconnecte-toi pour lire tes suivis : rien n’est gardé sur ce téléphone.</T>{site}</Screen>;
  if (failed) return <Screen><T>L’espace coach est indisponible pour le moment.</T><Button label="Réessayer" onPress={() => setAttempt((v) => v + 1)} />{site}</Screen>;
  if (!snapshot) return <Screen><T accessibilityLiveRegion="polite">Lecture de tes suivis…</T></Screen>;
  if (!isCoach(owner, snapshot)) return <Screen><T testID="coach-none">Aucun sportif suivi et pas d’offre Coach sur ce compte.</T>{site}</Screen>;
  const athletes = snapshot.links.filter((l) => l.coach_id === owner);
  const rows = queue?.rows ?? [];
  return (
    <Screen>
      <View style={{ gap: space.s1 }}>
        <T variant="eyebrow">J’accompagne</T>
        <T variant="h2" testID="coach-places">{placesLine(owner, snapshot)}</T>
        {snapshot.plan ? (
          <T variant="small" tone="muted" testID="coach-plan">
            {`Offre ${snapshot.plan.plan === "coach_pro" ? "Coach Ultra" : "Coach"} : ${snapshot.capacity} places, TITAN+ inclus pour chaque sportif suivi tant que le suivi est actif${Number(snapshot.seatsUsed) > Number(snapshot.capacity) ? ` · ${Number(snapshot.seatsUsed) - Number(snapshot.capacity)} sportif(s) au-delà des places n’ont plus TITAN+ inclus` : ""}.`}
          </T>
        ) : null}
      </View>
      {followOn ? (
        <Card style={{ gap: space.s2 }} testID="coach-queue">
          <T variant="title">À décider</T>
          {!queue ? <T variant="small" tone="muted">Lecture des décisions…</T> : rows.length ? rows.slice(0, 8).map((r) => {
            const v = forCoach(r);
            return (
              <View key={r.id} style={{ gap: 2 }} testID={`coach-queue-${r.id}`}>
                <T variant="bodyStrong">{`${r.athlete_name || "Compte TITAN"} · ${r.title}`}</T>
                <T variant="small" tone="muted">{`${Sports.label(r.sport)} · ${v.label}`}</T>
                <T variant="small">{v.text}</T>
                {v.nextLabel ? <T variant="caption" tone="faint">{v.nextLabel}</T> : null}
              </View>
            );
          }) : <T variant="small" tone="muted" testID="coach-queue-empty">Rien à décider pour l’instant.</T>}
          {queue?.paused ? <T variant="caption" tone="faint">{`${queue.paused} suivi(s) en pause : leurs propositions restent illisibles tant qu’une place n’est pas libre. Rien n’est supprimé.`}</T> : null}
          {rows.length > 8 ? <T variant="caption" tone="faint">{`Et ${rows.length - 8} autre(s), sur le site.`}</T> : null}
        </Card>
      ) : null}
      <Card style={{ gap: space.s2 }} testID="coach-athletes">
        <T variant="title">Sportifs</T>
        {athletes.length ? athletes.map((l) => (
          <View key={l.id} style={{ gap: 2 }} testID={`coach-athlete-${l.id}`}>
            <T variant="bodyStrong">{l.athlete_name || "Compte TITAN"}</T>
            <T variant="small" tone="muted">{`${l.paused ? "En pause" : "Partage actif"} · ${l.sport ? Sports.label(l.sport) : "Tous les sports partagés"}`}</T>
          </View>
        )) : <T variant="small" tone="muted">Aucun sportif suivi pour l’instant. Une invitation se crée sur le site.</T>}
      </Card>
      <T variant="caption" tone="faint">Décider, proposer une séance ou inviter un sportif se fait dans l’espace coach du site. Le coach ne modifie jamais le journal d’un sportif.</T>
      {site}
    </Screen>
  );
}
