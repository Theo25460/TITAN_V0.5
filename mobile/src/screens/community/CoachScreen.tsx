/* B2 P0-4 (A-3), minimal native coach space: what the coach has to decide and the athletes followed, with the places of the offer, read
   from the server's existing answers (titan_coach_portal snapshot; titan_coach_followup_v1 queue, behind screens.coach_followup, as on
   the website). Read-only: every decision opens the website's coaching space (/coaching), where the full workspace lives. Reached from
   Communauté › Mes suivis de coaching only when the account has a Coach offer or follows at least one athlete (active or paused, C2-09). Like the rest of the
   coaching data, nothing here is stored on the phone. */
import { useEffect, useState } from "react";
import { Linking, Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { Sports } from "../../core";
import { CoachFollowup } from "../../core/coachFollowup";
import { coachFollowup, ownerRpc } from "../../data/api";
import { PlayerSafetyButton } from "../../components/PlayerSafety";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { t, useLocale } from "../../i18n";
import { useOnline } from "../../lib/network";
import { webUrl } from "../../lib/webHub";
import { IOS_BILLING_BUILD } from "../../lib/appleBilling";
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

/** B2 C2-09: the follows of this coach that are paused (an offer that ended, places exceeded). Nothing is deleted; they resume on their own. */
export const pausedFollows = (owner: string, s: CoachSnapshot | null | undefined) => (s ? s.links.filter((l) => l.coach_id === owner && l.paused).length : 0);

/** B2 C2-09: the coach space is offered to a coach (isCoach) and also to one whose follows are all paused, who reads there that state and its
    way out, as on the website (coaching.js coachAccessHtml), instead of « Aucun sportif suivi ». */
export const hasCoachSpace = (owner: string, s: CoachSnapshot | null | undefined) => isCoach(owner, s) || pausedFollows(owner, s) > 0;

export const COACH_OFFERS_URL = webUrl("/pour-les-coachs");

/** The website's paused-follows note (coachAccessHtml), in its words; the places are said only when the server gave them. */
export function pausedNote(owner: string, s: CoachSnapshot) {
  const paused = pausedFollows(owner, s);
  if (!paused) return "";
  const cap = Number(s.capacity);
  const places = s.capacity != null && Number.isFinite(cap) && cap >= 0 ? t("community.coach.places", { count: cap }) : "";
  const offer = !places ? t("community.coach.offerNone") : s.plan ? t("community.coach.offerPlan", { places }) : t("community.coach.offerFree", { places });
  return t("community.coach.pausedNote", { paused: t("community.coach.pausedCount", { count: paused }), offer });
}

/** « 4 / 5 places · 1 en pause »: the athletes followed against the places of the offer, paused ones said apart. */
export function placesLine(owner: string, s: CoachSnapshot) {
  const mine = s.links.filter((l) => l.coach_id === owner);
  const paused = mine.filter((l) => l.paused).length;
  const cap = Number(s.capacity);
  const head = Number.isFinite(cap) && cap > 0 ? t("community.coach.placesOf", { n: mine.length, count: cap }) : t("community.coach.athletesFollowed", { count: mine.length });
  return paused ? t("community.coach.withPaused", { line: head, paused }) : head;
}

export function CoachScreen({ navigation }: { navigation?: { navigate: (screen: "TitanPlus") => void } } = {}) {
  useLocale();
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

  const site = <Button kind="secondary" icon="globe" label={t("community.coach.openSite")} onPress={() => Linking.openURL(COACHING_URL).catch(() => {})} testID="coach-site" />;
  if (!online) return <Screen><T>{t("community.coach.offline")}</T>{site}</Screen>;
  if (failed) return <Screen><T>{t("community.coach.unavailable")}</T><Button label={t("common.retry")} onPress={() => setAttempt((v) => v + 1)} />{site}</Screen>;
  if (!snapshot) return <Screen><T accessibilityLiveRegion="polite">{t("community.coach.loading")}</T></Screen>;
  if (!hasCoachSpace(owner, snapshot)) return <Screen><T testID="coach-none">{t("community.coach.none")}</T>{site}</Screen>;
  const athletes = snapshot.links.filter((l) => l.coach_id === owner);
  const rows = queue?.rows ?? [];
  const paused = pausedNote(owner, snapshot);
  return (
    <Screen>
      {paused ? (
        <Card style={{ gap: space.s2 }} testID="coach-paused">
          <T variant="small" accessibilityLiveRegion="polite" testID="coach-paused-note">{paused}</T>
          {/* C2, iOS anomaly P1-2 (App Store rule 3.1.1): no button towards the website's offers on iOS. Android unchanged. */}
          {Platform.OS !== "ios" ? <Button small kind="secondary" icon="globe" label={t("community.coach.seeOffers")} onPress={() => Linking.openURL(COACH_OFFERS_URL).catch(() => {})} testID="coach-offers" /> : null}
          {/* E3 (decision A1, REPO-C2-05 / C3-16): an iPhone build that sells through the App Store points to its own in-app offers,
              never to the website's. */}
          {Platform.OS === "ios" && IOS_BILLING_BUILD && navigation ? <Button small kind="secondary" icon="crown" label={t("community.coach.seeOffersIos")} onPress={() => navigation.navigate("TitanPlus")} testID="coach-offers-ios" /> : null}
          <T variant="caption" tone="faint">{t("community.coach.stopFrees")}</T>
        </Card>
      ) : null}
      <View style={{ gap: space.s1 }}>
        <T variant="eyebrow">{t("community.coach.eyebrow")}</T>
        <T variant="h2" testID="coach-places">{placesLine(owner, snapshot)}</T>
        {snapshot.plan ? (
          <T variant="small" tone="muted" testID="coach-plan">
            {Number(snapshot.seatsUsed) > Number(snapshot.capacity)
              ? t("community.coach.planOver", { plan: snapshot.plan.plan === "coach_pro" ? "Coach Ultra" : "Coach", capacity: snapshot.capacity, over: Number(snapshot.seatsUsed) - Number(snapshot.capacity) })
              : t("community.coach.plan", { plan: snapshot.plan.plan === "coach_pro" ? "Coach Ultra" : "Coach", capacity: snapshot.capacity })}
          </T>
        ) : null}
      </View>
      {followOn ? (
        <Card style={{ gap: space.s2 }} testID="coach-queue">
          <T variant="title">{t("community.coach.toDecide")}</T>
          {!queue ? <T variant="small" tone="muted">{t("community.coach.decisionsLoading")}</T> : rows.length ? rows.slice(0, 8).map((r) => {
            const v = forCoach(r);
            return (
              <View key={r.id} style={{ gap: 2 }} testID={`coach-queue-${r.id}`}>
                <T variant="bodyStrong">{`${r.athlete_name || t("community.coach.titanAccount")} · ${r.title}`}</T>
                <T variant="small" tone="muted">{`${Sports.label(r.sport)} · ${v.label}`}</T>
                <T variant="small">{v.text}</T>
                {v.nextLabel ? <T variant="caption" tone="faint">{v.nextLabel}</T> : null}
              </View>
            );
          }) : <T variant="small" tone="muted" testID="coach-queue-empty">{t("community.coach.nothingToDecide")}</T>}
          {queue?.paused ? <T variant="caption" tone="faint">{t("community.coach.queuePaused", { n: queue.paused })}</T> : null}
          {rows.length > 8 ? <T variant="caption" tone="faint">{t("community.coach.more", { n: rows.length - 8 })}</T> : null}
        </Card>
      ) : null}
      <Card style={{ gap: space.s2 }} testID="coach-athletes">
        <T variant="title">{t("community.coach.athletes")}</T>
        {athletes.length ? athletes.map((l) => (
          <View key={l.id} style={{ gap: 2 }} testID={`coach-athlete-${l.id}`}>
            {/* E3 (App Store 1.2): an athlete's chosen name can be reported or the athlete blocked from here too, as everywhere else a member is shown. */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
              <T variant="bodyStrong" style={{ flex: 1 }}>{l.athlete_name || t("community.coach.titanAccount")}</T>
              <PlayerSafetyButton target={{ userId: l.athlete_id, name: l.athlete_name || t("community.coach.titanAccount"), where: "coach_athletes" }} testID={`safety-athlete-${l.id}`} />
            </View>
            <T variant="small" tone="muted">{`${l.paused ? t("community.coach.pausedState") : t("community.coach.activeState")} · ${l.sport ? Sports.label(l.sport) : t("community.coach.allSports")}`}</T>
          </View>
        )) : <T variant="small" tone="muted">{t("community.coach.noAthletes")}</T>}
      </Card>
      <T variant="caption" tone="faint">{t("community.coach.siteNote")}</T>
      {site}
    </Screen>
  );
}
