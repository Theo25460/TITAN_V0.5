import { useEffect, useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { Alert } from "../../components/Dialog";
import { Field } from "../../components/Field";
import { SportSearch } from "../../components/SportPicker";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { Sports } from "../../core";
import { ownerRpc } from "../../data/api";
import { hasMessage, t, useLocale } from "../../i18n";
import { space } from "../../theme/tokens";
import { CoachCycles } from "./CoachCycles";
import { CoachPrograms } from "./CoachPrograms";
import { CoachProposals } from "./CoachProposals";
import { hasCoachSpace, type CoachSnapshot } from "./CoachScreen";

type Link = {
  id: string; athlete_id: string; athlete_name: string; coach_id: string; coach_name: string;
  paused: boolean; sport?: string; revision?: number;
};

/* B2 FF-09: the website's words for the coaching portal answers (js/app/coaching.js MESSAGES), for the actions offered here. */
/* i18n-dynamic: "community.follows.error." (AUTH_REQUIRED, INVITE_UNAVAILABLE, COACH_CAPACITY, SEAT_CHURN_LIMIT, ATHLETE_CAPACITY,
   CONSENT_REQUIRED, COACH_CONFLICT, SHARING_UNAVAILABLE, COACH_CAPACITY_PAUSED, INVALID_PERIOD) */
export const coachMessage = (e: unknown) => {
  const code = String((e as { message?: unknown } | null)?.message ?? "");
  return /^[A-Z_]+$/.test(code) && hasMessage(`community.follows.error.${code}`) ? t(`community.follows.error.${code as "AUTH_REQUIRED"}`) : t("community.follows.notConfirmed");
};
const portal = <T,>(owner: string, action: string, data: Record<string, unknown>, current?: () => boolean) =>
  ownerRpc<T>(owner, "titan_coach_portal", { p_action: action, p_data: data }, current);

const isoDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const validDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00`).getTime()) && s <= isoDay();

/** B2 FF-09: « J’ai reçu une invitation » — the coach's private code, then what will be shared, before anything is accepted. Same
    server calls as the website (preview, then accept with the scope and the explicit consent). Nothing is shared before « Activer ». */
function JoinCoach({ owner, onJoined }: { owner: string; onJoined: () => void }) {
  useLocale();
  const [token, setToken] = useState("");
  const [coach, setCoach] = useState<{ token: string; name: string } | null>(null);
  const [since, setSince] = useState(isoDay());
  const [sport, setSport] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const [notes, setNotes] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const clean = token.trim();
  const check = async () => {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const preview = await portal<{ coach_name?: string }>(owner, "preview", { token: clean });
      setCoach({ token: clean, name: preview?.coach_name || t("community.follows.thisCoach") });
    } catch (e) {
      setError(coachMessage(e));
    } finally {
      setBusy(false);
    }
  };
  const accept = async () => {
    if (busy || !coach || !consent || !validDay(since)) return;
    setBusy(true);
    setError("");
    try {
      await portal(owner, "accept", { token: coach.token, since_date: since, sport, share_details: details, share_notes: notes, consent: true });
      onJoined();
    } catch (e) {
      setError(coachMessage(e));
      setBusy(false);
    }
  };
  if (!coach)
    return (
      <View style={{ gap: space.s2 }} testID="coach-join">
        <T variant="title">{t("community.follows.joinTitle")}</T>
        <Field label={t("community.follows.codeLabel")} value={token} onChangeText={(v) => { setToken(v); setError(""); }} autoCapitalize="none" autoCorrect={false} maxLength={48} placeholder={t("community.follows.codePlaceholder")} testID="coach-join-token" />
        <T variant="small" tone="muted">{t("community.follows.verifyIdentity")}</T>
        {error ? <T variant="small" tone="err" accessibilityRole="alert" testID="coach-join-error">{error}</T> : null}
        <Button small kind="secondary" label={t("community.follows.checkCode")} disabled={clean.length !== 48} loading={busy} onPress={check} testID="coach-join-check" />
      </View>
    );
  return (
    <View style={{ gap: space.s2 }} testID="coach-join-scope">
      <T variant="title">{t("community.follows.shareWith", { name: coach.name })}</T>
      <T variant="small" testID="coach-join-what">{t("community.follows.what")}</T>
      <Field label={t("community.follows.sinceLabel")} value={since} onChangeText={setSince} autoCapitalize="none" autoCorrect={false} maxLength={10} error={validDay(since) ? undefined : t("community.follows.sinceError")} testID="coach-join-since" />
      <T variant="small" tone="muted">{t("community.follows.sharedSport")}</T>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
        <Chip label={t("community.follows.allSports")} selected={!sport} onPress={() => setSport(null)} testID="coach-join-all-sports" />
        {sport ? <Chip label={Sports.label(sport)} selected onPress={() => setSport(null)} testID="coach-join-sport" /> : null}
      </View>
      <SportSearch onPick={(id) => setSport(id)} selected={sport ? [sport] : []} limit={6} />
      <ToggleRow label={t("community.follows.shareDetails")} value={details} onChange={setDetails} testID="coach-join-details" />
      <ToggleRow label={t("community.follows.shareNotes")} value={notes} onChange={setNotes} testID="coach-join-notes" />
      <ToggleRow label={t("community.follows.consent")} value={consent} onChange={setConsent} last testID="coach-join-consent" />
      {error ? <T variant="small" tone="err" accessibilityRole="alert" testID="coach-join-error">{error}</T> : null}
      <Button label={t("community.follows.activate")} disabled={!consent || !validDay(since)} loading={busy} onPress={accept} testID="coach-join-accept" />
      <Button small kind="ghost" label={t("common.cancel")} onPress={() => { setCoach(null); setConsent(false); setError(""); }} testID="coach-join-cancel" />
    </View>
  );
}

/** Read a fresh portal snapshot when the sheet opens. Revocable relationships never enter persistent storage. */
export function CoachFollows({ owner, online, onCoach }: { owner: string; online: boolean; onCoach?: () => void }) {
  useLocale();
  const [links, setLinks] = useState<Link[] | null>(null);
  const [coach, setCoach] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");
  const [revoking, setRevoking] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setLinks(null);
    setFailed(false);
    if (online && !owner.startsWith("guest_")) {
      void portal<CoachSnapshot>(owner, "snapshot", {}, () => active)
        .then((snapshot) => {
          if (snapshot.owner !== owner) throw new Error("AUTH_REQUIRED");
          const own = snapshot.links.filter((link) => link.coach_id === owner || link.athlete_id === owner);
          if (active) { setLinks(own as Link[]); setCoach(hasCoachSpace(owner, snapshot)); }
        })
        .catch(() => { if (active) setFailed(true); });
    }
    return () => { active = false; };
  }, [owner, online, attempt]);

  if (owner.startsWith("guest_")) return <T>{t("community.follows.guest")}</T>;
  if (!online) return <T>{t("community.follows.offline")}</T>;
  if (failed) return <View style={{ gap: space.s3 }}><T>{t("community.follows.unavailable")}</T><Button label={t("common.retry")} onPress={() => setAttempt((v) => v + 1)} /></View>;
  if (!links) return <T accessibilityLiveRegion="polite">{t("community.follows.checking")}</T>;

  // B2 FF-09: stopping a share, from either side, after a confirmation that says what stops and what stays (the website's words).
  const revoke = (link: Link, name: string) => {
    if (revoking) return;
    Alert.alert(t("community.follows.stopTitle"), t("community.follows.stopText", { name }), [
      { text: t("common.back"), style: "cancel" },
      {
        text: t("community.follows.revoke"),
        style: "destructive",
        onPress: () => {
          setRevoking(link.id);
          setNotice("");
          portal(owner, "revoke", { link_id: link.id, revision: link.revision ?? null })
            .then(() => { setNotice(t("community.follows.stopped", { name })); setAttempt((v) => v + 1); })
            .catch((e) => setNotice(coachMessage(e)))
            .finally(() => setRevoking(null));
        },
      },
    ]);
  };
  const joined = () => { setNotice(t("community.follows.activated")); setAttempt((v) => v + 1); };
  const tools = <><CoachPrograms owner={owner} online={online} /><CoachCycles owner={owner} online={online} /><CoachProposals owner={owner} online={online} /></>;
  return (
    <View style={{ gap: space.s4 }}>
      {notice ? <T variant="small" accessibilityLiveRegion="polite" testID="coach-notice">{notice}</T> : null}
      {/* B2 P0-4: the coach space, only for an account with a Coach offer or an athlete followed (C2-09: paused follows count too). */}
      {coach && onCoach ? <Button kind="secondary" icon="group" label={t("community.follows.coachSpace")} onPress={onCoach} testID="coach-open" /> : null}
      {!links.length ? <T>{t("community.follows.none")}</T> : links.map((link) => {
        const coaching = owner === link.coach_id;
        const name = (coaching ? link.athlete_name : link.coach_name) || t("community.coach.titanAccount");
        return <View key={link.id} style={{ gap: space.s1 }}>
          <T variant="eyebrow">{coaching ? t("community.follows.athleteFollowed") : t("community.follows.myCoach")}</T>
          <T variant="title">{name}</T>
          <T variant="small">{`${link.paused ? t("community.follows.pausedState") : t("community.coach.activeState")} · ${link.sport ? Sports.label(link.sport) : t("community.coach.allSports")}`}</T>
          <Button small kind="ghost" label={t("community.follows.stop")} loading={revoking === link.id} onPress={() => revoke(link, (coaching ? link.athlete_name : link.coach_name) || t("community.friendLink.thisPerson"))} testID={`coach-revoke-${link.id}`} />
        </View>;
      })}
      <JoinCoach key={attempt} owner={owner} onJoined={joined} />
      {tools}
    </View>
  );
}
