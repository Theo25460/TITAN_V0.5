import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { AppState, Linking } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Screen } from "../../components/Screen";
import { ErrorState, LoadingCards } from "../../components/States";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { archiveImported } from "../../data/api";
import { useOwner } from "../../data/auth";
import { invalidateAfterSession } from "../../data/hooks";
import { Alert } from "../../components/Dialog";
import { getLocaleTag, t } from "../../i18n";
import { completeGarmin, connectGarmin, disconnectGarmin, garminChecking, garminFailureMessage, garminWithdrawalMessage, parseGarminReturn, readGarmin } from "../../lib/nativeConnections";

export function GarminScreen() {
  const owner = useOwner();
  const q = useQuery({ queryKey: ["garmin", owner], queryFn: () => readGarmin(owner), retry: false });
  const qc = useQueryClient();
  const [consent, setConsent] = useState(false);
  const [dailyConsent, setDailyConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const alive = useRef(true);
  const epoch = useRef(0);
  const awaitingReturn = useRef(false);
  const completion = useRef<AbortController | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  useEffect(() => {
    alive.current = true;
    const generation = ++epoch.current;
    lock.current = false;
    awaitingReturn.current = false;
    setBusy(false);
    setConsent(false);
    setDailyConsent(false);
    setMessage(null);
    const current = () => alive.current && generation === epoch.current;
    let returnSequence = 0;
    let lastHandoff: string | null = null;
    const returned = async (url: string | null) => {
      const receipt = parseGarminReturn(url);
      if (!receipt || !current() || (receipt.handoff && receipt.handoff === lastHandoff)) return;
      awaitingReturn.current = false;
      let notice = receipt.notice;
      setMessage(notice);
      const sequence = ++returnSequence;
      if (receipt.handoff) {
        lastHandoff = receipt.handoff;
        completion.current?.abort();
        const attempt = new AbortController();
        completion.current = attempt;
        try { notice = await completeGarmin(owner, receipt.handoff, fetch, current, attempt.signal); }
        catch (error) { notice = garminFailureMessage(error); }
        finally { if (completion.current === attempt) completion.current = null; }
        if (!current() || sequence !== returnSequence || attempt.signal.aborted) return;
        setMessage(notice);
      }
      const result = await q.refetch();
      if (!current() || sequence !== returnSequence || notice !== garminChecking()) return;
      setMessage(result.isError
        ? t("settings.garmin.toCheck")
        : result.data?.linked
          ? t("settings.garmin.confirmed")
          : t("settings.garmin.answered"));
    };
    void Linking.getInitialURL().then(returned).catch(() => {});
    const links = Linking.addEventListener("url", ({ url }) => { void returned(url); });
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") return;
      void q.refetch().then(result => {
        if (current() && awaitingReturn.current && result.data?.authorized && !result.data.linked) {
          setMessage(t("settings.garmin.authorizedNotLinked"));
        }
      });
    });
    return () => { alive.current = false; ++epoch.current; completion.current?.abort(); sub.remove(); links.remove(); };
  }, [owner]);
  async function run(remove: boolean, dailies = false) {
    if (lock.current) return;
    const generation = epoch.current;
    const current = () => alive.current && generation === epoch.current;
    lock.current = true;
    setBusy(true);
    setMessage(null);
    try {
      completion.current?.abort();
      // The server says whether Garmin confirmed the withdrawal on its side: when it did not, the athlete is told how to finish it there.
      const withdrawal = remove ? await disconnectGarmin(owner, fetch, current) : null;
      if (!remove) {
        awaitingReturn.current = true;
        await connectGarmin(owner, consent, Linking.openURL, fetch, current, dailies);
      }
      if (!current()) return;
      if (remove || awaitingReturn.current) {
        setMessage(remove ? garminWithdrawalMessage(withdrawal ?? "unconfirmed") : t("settings.garmin.finishThere"));
      }
      await q.refetch();
    } catch (error) {
      if (current()) { awaitingReturn.current = false; setMessage(garminFailureMessage(error)); }
    } finally {
      if (current()) { lock.current = false; setBusy(false); }
    }
  }
  async function archiveGarmin() {
    if (lock.current) return;
    const generation = epoch.current;
    const current = () => alive.current && generation === epoch.current;
    lock.current = true;
    setBusy(true);
    try {
      const n = Number(await archiveImported(owner, "garmin", current)) || 0;
      if (current()) setMessage(t("settings.garmin.archived", { count: n }));
      invalidateAfterSession(qc, owner);
      await q.refetch();
    } catch (error) {
      if (current()) setMessage(garminFailureMessage(error));
    } finally {
      if (current()) { lock.current = false; setBusy(false); }
    }
  }
  return <Screen refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
    <T tone="muted">{t("settings.garmin.intro")}</T>
    {q.isLoading ? <LoadingCards count={1} /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} title={t("settings.garmin.unavailableTitle")} /> : <>
      <Card tone="plain" testID="garmin-states" style={{ gap: 6 }}>
        <T variant="bodyStrong">{q.data?.linked ? t("settings.garmin.linked") : q.data?.authorized ? t("settings.garmin.authorizedOnly") : t("settings.garmin.notLinked")}</T>
        <T tone="muted" testID="garmin-authorized">{t("settings.garmin.authorization", { state: q.data?.authorized ? t("settings.garmin.given") : t("settings.garmin.notGiven") })}</T>
        {q.data?.dailiesEnabled && q.data.linked ? <T tone="muted">{t("settings.garmin.steps", { state: q.data.dailies_authorized ? t("settings.garmin.stepsAllowed") : t("settings.garmin.stepsNotAllowed") })}</T> : null}
        <T tone="muted" testID="garmin-received">{q.data?.last_event_at ? t("settings.garmin.lastReceived", { when: new Date(q.data.last_event_at).toLocaleString(getLocaleTag()) }) : t("settings.garmin.noneReceived")}</T>
        <T tone="muted" testID="garmin-integrated">{q.data?.imported ? (q.data.attached ? t("settings.garmin.integratedAttached", { count: q.data.imported, attached: t("settings.garmin.attached", { count: q.data.attached }) }) : t("settings.garmin.integrated", { count: q.data.imported })) : t("settings.garmin.noneIntegrated")}</T>
      </Card>
      {!q.data?.enabled ? <T tone="warn">{t("settings.garmin.notEnabled")}</T> : !q.data.linked ? <>
        <ToggleRow label={t("settings.garmin.consentToggle")} value={consent} onChange={setConsent} disabled={busy} />
        {q.data.dailiesEnabled ? <ToggleRow label={t("settings.garmin.dailyToggle")} value={dailyConsent} onChange={setDailyConsent} disabled={busy} /> : null}
        <Button label={t("settings.garmin.connect")} disabled={!consent} loading={busy} onPress={() => run(false, q.data.dailiesEnabled && dailyConsent)} testID="garmin-connect" />
      </> : null}
      {q.data?.enabled && q.data.dailiesEnabled && !q.data.dailies_authorized ? <>
        <T tone="muted">{t("settings.garmin.dailyNote")}</T>
        {q.data.linked && q.data.authorized ? <Button label={t("settings.garmin.allowSteps")} kind="secondary" loading={busy} onPress={() => run(false, true)} /> : null}
      </> : null}
      <Button label={t("settings.garmin.disconnect")} kind="secondary" loading={busy} onPress={() => run(true)} testID="garmin-disconnect" />
      {/* Same action as on the website: what Garmin brought leaves the journal and its statistics, without being deleted. */}
      {q.data?.imported ? <Button label={t("settings.garmin.archive")} kind="ghost" loading={busy} testID="garmin-archive" accessibilityHint={t("settings.garmin.archiveHint")} onPress={() => Alert.alert(t("settings.garmin.archiveTitle"), t("settings.garmin.archiveBody"), [
        { text: t("settings.garmin.keep"), style: "cancel" },
        { text: t("settings.garmin.archiveConfirm"), style: "destructive", onPress: () => void archiveGarmin() },
      ])} /> : null}
    </>}
    {message ? <T accessibilityRole="alert">{message}</T> : null}
    <Button label={t("settings.garmin.refresh")} kind="ghost" onPress={() => q.refetch()} />
  </Screen>;
}
