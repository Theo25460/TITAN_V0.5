import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Format, Sports } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { invalidateAfterSession } from "../../data/hooks";
import { invalidateAfterSteps } from "../../data/steps";
import { errorMessage } from "../../lib/errors";
import { DISTANCE_BUILD, healthConnect, type Access, type Availability, type DaySteps, type SessionCandidate } from "../../lib/healthConnect";
import { onClock, sourceZone, zoneNote } from "../../lib/zones";
import { useOnline } from "../../lib/network";
import { formatNumber, getLocaleTag, t } from "../../i18n";

const dayLabel = (iso: string) => new Date(`${iso}T12:00:00`).toLocaleDateString(getLocaleTag(), { weekday: "short", day: "numeric", month: "short" });
const timeLabel = (r: SessionCandidate) => onClock(r.startedAt, sourceZone(r).name).toLocaleString(getLocaleTag(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
type Row = SessionCandidate & { minutesText: string; state: "idle" | "busy" | "imported" | "linked" | "duplicate" | "error" };

/** Android Health Connect: explicit consent, a reading only when the user taps, the last seven days, steps and exercise sessions only. Steps never create a session or a reward. */
export function HealthConnectScreen() {
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const hc = healthConnect();
  const [availability, setAvailability] = useState<Availability | null>(null);
  const [access, setAccess] = useState<Access>({ steps: false, exercise: false });
  const [consent, setConsent] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [steps, setSteps] = useState<DaySteps[] | null>(null);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const scope = useMemo(() => ({ active: true, flight: null as object | null }), [owner]);
  const latest = useRef(scope);
  latest.current = scope;
  const current = useCallback(() => latest.current === scope && scope.active, [scope]);
  useEffect(() => {
    scope.active = true;
    return () => { scope.active = false; scope.flight = null; };
  }, [scope]);

  const refresh = useCallback(async () => {
    const [a, g] = await Promise.all([hc.availability(), hc.granted()]);
    if (!current()) return;
    let granted: boolean | null = null;
    try {
      const list = await api.sourcesStatus(owner);
      granted = Array.isArray(list) && list.some(s => s.source === "health_connect" && s.granted);
    } catch { granted = null; }
    if (!current()) return;
    setAvailability(a); setAccess(g); setConsent(granted);
  }, [owner, hc, current]);
  useEffect(() => {
    setBusy(false); setSteps(null); setRows(null); setNotice(null); setConsent(null);
    void refresh();
  }, [owner, refresh]);

  const run = async (job: (asked: string, active: () => boolean) => Promise<void>) => {
    if (!current() || scope.flight) return;
    const flight = {};
    scope.flight = flight;
    const active = () => current() && scope.flight === flight;
    setBusy(true); setNotice(null);
    try {
      await job(owner, active);
    } catch (e) {
      if (active()) setNotice(errorMessage(e));
    } finally {
      if (active()) { scope.flight = null; setBusy(false); }
    }
  };

  const authorize = () => run(async (asked, active) => {
    await api.assertOwner(asked);
    if (!active()) return;
    const granted = await hc.request();
    if (!active()) return;
    setAccess(granted);
    if (!granted.steps && !granted.exercise) { setNotice(t("settings.healthConnect.noneGranted")); return; }
    await api.sourceConsent(asked, "health_connect", true, active);
    if (active()) { setConsent(true); toast({ kind: "ok", title: t("settings.healthConnect.authorizedTitle"), message: t("settings.healthConnect.authorizedText") }); }
  });

  const syncSteps = () => run(async (asked, active) => {
    await api.assertOwner(asked);
    if (!active()) return;
    const days = await hc.readSteps();
    if (!active()) return;
    setSteps(days);
    let sent = 0;
    try {
      for (const d of days) {
        if (!active()) return;
        await api.importDailySteps(asked, d.day, d.steps, active);
        sent++;
      }
      if (active()) toast({ kind: "ok", title: sent ? t("settings.healthConnect.daysSaved", { count: sent }) : t("settings.healthConnect.noSteps"), message: t("settings.healthConnect.stepsNoReward") });
    } finally {
      if (sent > 0) invalidateAfterSteps(qc, asked);
    }
  });

  const findSessions = () => run(async (asked, active) => {
    await api.assertOwner(asked);
    if (!active()) return;
    const list = await hc.readSessions();
    if (!active()) return;
    setRows(list.map((s) => ({ ...s, minutesText: String(s.minutes), state: "idle" })));
  });

  const importRow = async (externalId: string) => {
    const asked = owner;
    const row = rows?.find((r) => r.externalId === externalId);
    if (!current() || !row || row.state === "busy") return;
    const minutes = Math.round(Number(row.minutesText.replace(",", ".")));
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 1440) { setRows((rs) => rs && rs.map((r) => (r.externalId === externalId ? { ...r, state: "error" } : r))); return; }
    setRows((rs) => rs && rs.map((r) => (r.externalId === externalId ? { ...r, state: "busy" } : r)));
    try {
      const res = await api.importActivity(asked, { externalId, sport: row.sport, startedAt: row.startedAt, minutes, ...(row.km ? { km: row.km } : {}), ...(row.offset !== undefined ? { offset: row.offset } : {}) }, current);
      if (!current()) return;
      setRows((rs) => rs && rs.map((r) => (r.externalId === externalId ? { ...r, state: res.status } : r)));
      invalidateAfterSession(qc, asked);
    } catch (e) {
      if (!current()) return;
      setRows((rs) => rs && rs.map((r) => (r.externalId === externalId ? { ...r, state: "error" } : r)));
      setNotice(errorMessage(e));
    }
  };

  const stop = () => run(async (asked, active) => {
    await api.sourceConsent(asked, "health_connect", false, active);
    await api.assertOwner(asked);
    if (!active()) return;
    try { await hc.revoke(); } catch { /* the system screen stays available below */ }
    if (!active()) return;
    setConsent(false); setAccess({ steps: false, exercise: false }); setSteps(null); setRows(null);
    toast({ kind: "ok", title: t("settings.healthConnect.stoppedTitle"), message: t("settings.healthConnect.stoppedText") });
  });

  const archive = () => run(async (asked, active) => {
    const n = await api.archiveImported(asked, "health_connect", active);
    if (!active()) return;
    invalidateAfterSession(qc, asked);
    toast({ kind: "ok", title: t("settings.healthConnect.archived", { count: Number(n) || 0 }) });
  });

  if (availability === null) return <Screen><T tone="muted">{t("settings.healthConnect.checking")}</T></Screen>;
  // iPhone: Health Connect does not exist there and TITAN reads no other health app yet. Said plainly, with no date and no button.
  if (availability === "unsupported" && Platform.OS === "ios") return <Screen><Card style={{ gap: 8 }} testID="hc-ios"><T variant="bodyStrong">{t("settings.healthConnect.unsupportedIosTitle")}</T><T variant="small">{t("settings.healthConnect.unsupported")}</T><T variant="small">{t("settings.healthConnect.unsupportedIos")}</T></Card></Screen>;
  if (availability === "unsupported") return <Screen><T>{t("settings.healthConnect.unsupported")}</T></Screen>;
  if (availability === "unavailable") return <Screen><Card style={{ gap: 8 }}><T variant="bodyStrong">{t("settings.healthConnect.unavailableTitle")}</T><T variant="small">{t("settings.healthConnect.unavailableText")}</T></Card></Screen>;
  if (availability === "update_required") return <Screen><Card style={{ gap: 8 }}><T variant="bodyStrong">{t("settings.healthConnect.updateTitle")}</T><T variant="small">{t("settings.healthConnect.updateText")}</T><Button label={t("settings.healthConnect.open")} kind="secondary" onPress={() => hc.openSettings()} /></Card></Screen>;

  const connected = consent === true && (access.steps || access.exercise);
  return (
    <Screen>
      <Card style={{ gap: 8 }}>
        <T variant="bodyStrong">{t("settings.healthConnect.readsTitle")}</T>
        <T variant="small">{t(DISTANCE_BUILD ? "settings.healthConnect.readsTextDistance" : "settings.healthConnect.readsText")}</T>
        <T variant="small">{t("settings.healthConnect.rulesText")}</T>
      </Card>
      {!connected ? (
        <>
          <Button label={t("settings.healthConnect.authorize")} onPress={authorize} loading={busy} disabled={!online} testID="hc-authorize" accessibilityHint={t("settings.healthConnect.authorizeHint")} />
          {/* Archiving what was imported needs no Health Connect access: after « Arrêter » or a permission withdrawn in Android
              settings, the toast promised this button, which used to disappear with the connection. */}
          {consent === false ? <Button label={t("settings.healthConnect.archive")} kind="ghost" onPress={archive} loading={busy} disabled={!online} testID="hc-archive" accessibilityHint={t("settings.healthConnect.archiveHint")} /> : null}
        </>
      ) : (
        <>
          <Section title={t("settings.healthConnect.mySteps")}>
            <Button label={t("settings.healthConnect.syncSteps")} kind="secondary" onPress={syncSteps} loading={busy} disabled={!access.steps || !online} testID="hc-steps" />
            {!access.steps ? <T variant="small" tone="warn">{t("settings.healthConnect.noStepsAccess")}</T> : null}
            {steps ? (steps.length ? steps.map((d) => <T key={d.day} variant="small">{t("settings.healthConnect.dayLine", { day: dayLabel(d.day), steps: formatNumber(d.steps) })}</T>) : <T variant="small" tone="muted">{t("settings.healthConnect.noStepsWeek")}</T>) : null}
          </Section>
          <Section title={t("settings.healthConnect.mySessions")}>
            <Button label={t("settings.healthConnect.findSessions")} kind="secondary" onPress={findSessions} loading={busy} disabled={!access.exercise || !online} testID="hc-sessions" />
            {!access.exercise ? <T variant="small" tone="warn">{t("settings.healthConnect.noSessionsAccess")}</T> : null}
            {rows ? (rows.length ? rows.map((r) => (
              <Card key={r.externalId} style={{ gap: 8 }} testID={`hc-row-${r.externalId}`}>
                <T variant="bodyStrong">{`${Sports.label(r.sport)}${r.title ? `, ${r.title}` : ""}`}</T>
                <T variant="small">{[timeLabel(r), r.km ? Format.distance(r.km) : null].filter(Boolean).join(", ")}</T>
                {zoneNote({ when: "other", zone: sourceZone(r) }, "source") ? <T variant="small" tone="muted">{zoneNote({ when: "other", zone: sourceZone(r) }, "source")}</T> : null}
                {r.state === "imported" || r.state === "linked" || r.state === "duplicate" ? (
                  <T variant="small" tone="ok">{r.state === "imported" ? t("settings.healthConnect.imported") : r.state === "linked" ? t("settings.healthConnect.linked") : t("settings.healthConnect.duplicate")}</T>
                ) : (
                  <View style={{ flexDirection: "row", gap: 12, alignItems: "flex-end" }}>
                    <Field compact label={t("settings.healthConnect.duration")} keyboardType="numeric" value={r.minutesText} onChangeText={(v) => setRows((rs) => rs && rs.map((x) => (x.externalId === r.externalId ? { ...x, minutesText: v, state: "idle" } : x)))} error={r.state === "error" ? t("settings.healthConnect.durationError") : null} testID={`hc-minutes-${r.externalId}`} />
                    <Button label={t("settings.healthConnect.import")} small onPress={() => importRow(r.externalId)} loading={r.state === "busy"} disabled={!online} testID={`hc-import-${r.externalId}`} />
                  </View>
                )}
              </Card>
            )) : <T variant="small" tone="muted">{t("settings.healthConnect.noSessions")}</T>) : null}
          </Section>
          <Section title={t("settings.healthConnect.stopTitle")}>
            <Button label={t("settings.healthConnect.stop")} kind="danger" onPress={stop} loading={busy} testID="hc-stop" />
            <Button label={t("settings.healthConnect.archive")} kind="ghost" onPress={archive} loading={busy} testID="hc-archive" accessibilityHint={t("settings.healthConnect.archiveHint")} />
          </Section>
        </>
      )}
      {consent === false || !connected ? null : <Button label={t("settings.healthConnect.manage")} kind="ghost" small onPress={() => hc.openSettings()} />}
      {notice ? <T variant="small" tone="warn" testID="hc-notice">{notice}</T> : null}
      {!online ? <T variant="small" tone="warn">{t("settings.healthConnect.offline")}</T> : null}
    </Screen>
  );
}
