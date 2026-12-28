import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigation } from "@react-navigation/native";
import { randomUUID } from "expo-crypto";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform, View } from "react-native";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { ask } from "../../components/Dialog";
import { Group } from "../../components/ListRow";
import { Icon, type IconName } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Sources, Sports, type SourceAction, type SourceDevice, type SourceDiagnosis, type SourceEntry } from "../../core";
import * as api from "../../data/api";
import { useOwner } from "../../data/auth";
import { invalidateAfterSession } from "../../data/hooks";
import { useSteps } from "../../data/steps";
import { formatDate, t, useLocale } from "../../i18n";
import { localizeDiagnosis, sourceText } from "../../i18n/sourceCenterText";
import { errorMessage } from "../../lib/errors";
import { healthConnect } from "../../lib/healthConnect";
import { readGarmin } from "../../lib/nativeConnections";
import { useOnline } from "../../lib/network";
import { importRead, readForResume, summaryText, type ReadResult, type SyncDeps } from "../../lib/sourceSync";
import { STEPS_SYNC_SCOPE } from "../../lib/steps";
import { ownerKey, remove } from "../../lib/storage";
import { garminStatus, healthConnectStatus, type SourceStatus } from "../../lib/sources";
import { feuille } from "../../theme/mode";
import { colors, space } from "../../theme/tokens";
import { CompteurPas } from "./CompteurPas";

/** Title and status on one line, the explanation under them: a long name never gets squeezed by the status. */
/** The two margins, the mark, the chevron and what separates them. */
const BESIDE = 2 * space.s4 + 36 + 18 + 2 * space.s3;

function SourceRow({ icon, title, status, onPress, testID, last }: { icon: IconName; title: string; status: SourceStatus; onPress: () => void; testID: string; last?: boolean }) {
  return (
    <Tap onPress={onPress} testID={testID} accessibilityLabel={`${title}, ${status.label}. ${status.detail}`}>
      <View style={[styles.row, !last && styles.border]}>
        <View style={styles.icon}>
          <Icon name={icon} size={20} color={colors.cy} />
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <View style={styles.titleLine}>
            <T variant="bodyStrong" beside={BESIDE} style={{ flexShrink: 1 }}>
              {title}
            </T>
            <Chip label={status.label} tone={status.tone} />
          </View>
          <T variant="small" beside={BESIDE}>{status.detail}</T>
        </View>
        <Icon name="chevron" size={18} color={colors.tx4} />
      </View>
    </Tap>
  );
}

const day = (iso: string) => formatDate(iso, { day: "numeric", month: "long" });
type Resume = { source: "health_connect"; stage: "reading" | "ready" | "importing" | "done" | "blocked"; read?: Extract<ReadResult, { status: "read" }>; text?: string };

/** V1.6.5 — one source of the center: its state, what it really sends, where it stopped, and the action that matches. */
function SourceCard({ d, entry, busy, resume, onAction, onWithdraw, onArchive }: {
  d: SourceDiagnosis; entry: SourceEntry | null; busy: boolean; resume: Resume | null;
  onAction: (a: SourceAction) => void; onWithdraw: () => void; onArchive: () => void;
}) {
  const got = d.coverage.fields.filter((f) => f.covered).map((f) => f.label);
  const missing = d.coverage.fields.filter((f) => !f.covered && f.note).map((f) => `${f.label} (${f.note!.replace(/\.$/, "")})`);
  return (
    <Card style={{ gap: 8 }} testID={`center-${d.source}`}>
      <View style={styles.titleLine}>
        <T variant="bodyStrong" style={{ flexShrink: 1 }}>{d.name}</T>
        <View testID={`center-${d.source}-state-${d.state}`}><Chip label={d.label} tone={d.tone} /></View>
      </View>
      <T variant="small">{d.detail}</T>
      {d.kind !== "file_batch" ? (
        <View style={{ gap: 2 }}>
          <T variant="small" tone="muted">{d.lastAttemptText && d.lastAttemptText !== d.lastSuccessText ? t("settings.sources.lastSuccessAttempt", { success: d.lastSuccessText ?? t("settings.sources.none"), attempt: d.lastAttemptText }) : t("settings.sources.lastSuccess", { success: d.lastSuccessText ?? t("settings.sources.none") })}</T>
          <T variant="small" tone="muted">{t("settings.sources.received", { fields: got.join(", ") })}</T>
          {missing.length ? <T variant="small" tone="muted">{t("settings.sources.notSent", { fields: missing.join(" ; ") })}</T> : null}
          {d.coverage.sports.length ? <T variant="small" tone="muted">{t("settings.sources.sportsReceived", { sports: d.coverage.sports.map((s) => `${Sports.label(s.sport)} (${s.n})`).join(", ") })}</T> : null}
          {d.exclusions.length ? <T variant="small" tone="warn" testID={`center-${d.source}-excluded`}>{t("settings.sources.excluded", { list: d.exclusions.map((x) => `${x.n} ${x.label}`).join(", ") })}</T> : null}
          <T variant="small" tone="muted">{d.replayNote}</T>
        </View>
      ) : null}
      {resume?.stage === "ready" && resume.read ? (
        <Card tone="flat" style={{ gap: 6, padding: space.s3 }} testID="center-resume-preview">
          <T variant="bodyStrong">{t("settings.sources.window", { from: day(resume.read.window.from), to: day(resume.read.window.to) })}</T>
          <T variant="small">{t("settings.sources.found", { count: resume.read.candidates.length })}</T>
          {Object.keys(resume.read.excluded).length ? <T variant="small" tone="warn">{t("settings.sources.excludedRead", { list: Object.entries(resume.read.excluded).map(([k, n]) => `${n} ${Sources.EXCLUSIONS[k] ? sourceText(Sources.EXCLUSIONS[k]) : k}`).join(", ") })}</T> : null}
          {resume.read.window.unavailableBefore ? <T variant="small" tone="warn">{t("settings.sources.unavailableBefore", { date: day(resume.read.window.unavailableBefore) })}</T> : null}
          {!resume.read.complete ? <T variant="small" tone="warn">{t("settings.sources.incomplete")}</T> : null}
          {resume.read.candidates.length ? <Button label={t("settings.sources.importN", { n: resume.read.candidates.length })} onPress={() => onAction({ id: "import_read", label: "" })} loading={busy} testID="center-resume-import" /> : null}
        </Card>
      ) : null}
      {resume?.text ? <T variant="small" tone={resume.stage === "blocked" ? "warn" : "ok"} testID="center-resume-result">{resume.text}</T> : null}
      <View style={styles.actions}>
        {d.actions.map((a, i) => (
          <Button key={`${a.id}-${i}`} small kind={i === 0 ? "secondary" : "ghost"} label={a.id === "review" ? `${a.label} (${a.n})` : a.label} onPress={() => onAction(a)} loading={busy && a.id === "replay"} disabled={busy} testID={`center-${d.source}-${a.id}`} />
        ))}
        {entry?.consent?.granted && d.source === "health_connect" ? <Button small kind="ghost" label={t("settings.sources.withdraw")} onPress={onWithdraw} disabled={busy} testID="center-health_connect-withdraw" /> : null}
        {entry?.consent?.granted && d.source === "garmin" ? <Button small kind="ghost" label={t("settings.sources.manageGarmin")} onPress={() => onAction({ id: "connect_garmin", label: "" })} disabled={busy} testID="center-garmin-manage" /> : null}
        {d.counts.imported > 0 && (d.source === "health_connect" || d.source === "garmin") ? <Button small kind="ghost" label={t("settings.sources.archiveFrom", { name: d.name })} onPress={onArchive} disabled={busy} testID={`center-${d.source}-archive`} /> : null}
      </View>
    </Card>
  );
}

/** Every way data reaches TITAN, with the same vocabulary and the same place (V12-43, V12-10), and since V1.6.5 the center of the
    connected sources: what each one really provides, where it stopped, and an explicit, bounded resume for Santé Connect. */
export function SourcesScreen() {
  useLocale();
  const owner = useOwner();
  const qc = useQueryClient();
  const toast = useToast();
  const online = useOnline();
  const navigation = useNavigation() as unknown as { navigate: (n: string, p?: unknown) => void };
  const steps = useSteps();
  const hc = healthConnect();
  const garmin = useQuery({ queryKey: ["garmin", owner], queryFn: () => readGarmin(owner), retry: false });
  const center = useQuery({ queryKey: ["sourceCenter", owner], queryFn: () => api.sourceCenter(owner), retry: false });
  const device = useQuery({
    queryKey: ["hcDevice", owner],
    queryFn: async (): Promise<SourceDevice> => ({ availability: await hc.availability(), access: await hc.granted() }),
    retry: false,
  });
  const [busy, setBusy] = useState(false);
  const [resume, setResume] = useState<Resume | null>(null);
  const scope = useMemo(() => ({ active: true }), [owner]);
  const latest = useRef(scope);
  latest.current = scope;
  const current = useCallback(() => latest.current === scope && scope.active, [scope]);
  useEffect(() => { scope.active = true; setResume(null); setBusy(false); return () => { scope.active = false; }; }, [scope]);

  const hcSteps = healthConnectStatus(steps.connected, steps.view.lastUpdate);
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ["sourceCenter", owner] });
    void qc.invalidateQueries({ queryKey: ["hcDevice", owner] });
  };

  const data = center.data && Array.isArray(center.data.sources) ? center.data : null;
  const entryOf = (s: string) => data?.sources.find((x) => x.source === s) ?? null;
  // Garmin is listed once the account knows it or the server opened it (screens.garmin); never announced otherwise.
  // C2 (iOS, P1-5): an iPhone has neither TITAN's step counter nor Health Connect (HealthKit comes later): the steps rows and the
  // Santé Connect card, whose actions all lead to Health Connect, are replaced by one honest sentence. Decided from what the phone
  // reports (no sensor, Health Connect "unsupported"), never from a guess.
  const noStepsHere = Platform.OS === "ios" && !steps.own.supported && (device.data?.availability ?? "unsupported") === "unsupported";
  // E5: an iPhone counts steps with Core Motion (TITAN's own counter); Santé Connect stays Android-only and is never offered there.
  const order: ("health_connect" | "garmin" | "archive")[] = [...(noStepsHere || Platform.OS === "ios" ? [] : ["health_connect" as const]), ...(entryOf("garmin") || garmin.data?.enabled ? ["garmin" as const] : []), "archive"];
  // E4-11: the module writes French; outside French each text is shown in the app's language (i18n/sourceCenterText.ts).
  const list = data ? Sources.center(data, { now: Date.now(), device: device.data ?? null, here: true, order }).map(localizeDiagnosis) : [];

  const deps = (asked: string): SyncDeps => ({
    hc,
    consent: async () => {
      // Read again just before reading: a withdrawal on another device blocks this reading too.
      const fresh = await api.sourceCenter(asked, current);
      const c = fresh?.sources?.find((x) => x.source === "health_connect")?.consent;
      return c ? c.granted : null;
    },
    report: (run) => api.reportSourceRun(asked, run, current),
    importOne: (c) => api.importActivity(asked, { externalId: c.externalId, sport: c.sport, startedAt: c.startedAt, minutes: c.minutes, ...(c.km ? { km: c.km } : {}), ...(c.offset !== undefined ? { offset: c.offset } : {}) }, current),
    newId: randomUUID,
    active: current,
  });

  const run = async (job: (asked: string) => Promise<void>) => {
    if (busy || !current()) return;
    setBusy(true);
    try { await job(owner); } catch (e) { if (current()) toast({ kind: "warn", title: t("settings.sources.actionFailed"), message: errorMessage(e) }); }
    finally { if (current()) { setBusy(false); refresh(); } }
  };

  const onAction = (a: SourceAction) => {
    if (a.id === "replay" && a.window) {
      const w = a.window;
      return run(async (asked) => {
        setResume({ source: "health_connect", stage: "reading" });
        const r = await readForResume(deps(asked), w, ((a as { frLabel?: string }).frLabel ?? a.label) === "Relire maintenant" ? "read" : "replay");
        if (!current()) return;
        if (r.status === "read") setResume({ source: "health_connect", stage: "ready", read: r });
        else setResume({ source: "health_connect", stage: "blocked", text: r.status === "withdrawn" ? t("settings.sources.hcWithdrawn") : r.status === "denied" ? t("settings.sources.hcDenied") : r.status === "failed" ? t("settings.sources.readFailed", { reason: Sources.ERRORS[r.code] ?? r.code }) : t("settings.sources.authorizeFirst") });
      });
    }
    if (a.id === "import_read" && resume?.read) {
      const read = resume.read;
      return run(async (asked) => {
        setResume({ ...resume, stage: "importing" });
        const s = await importRead(deps(asked), read);
        if (!current()) return;
        invalidateAfterSession(qc, asked);
        setResume({ source: "health_connect", stage: s.outcome === "partial" ? "blocked" : "done", text: summaryText(s) });
      });
    }
    if (a.id === "reauthorize") {
      return run(async () => {
        const granted = await hc.request();
        if (current()) toast({ kind: granted.exercise ? "ok" : "warn", title: granted.exercise ? t("settings.sources.accessBack") : t("settings.sources.accessRefused"), message: granted.exercise ? t("settings.sources.accessBackBody") : t("settings.sources.accessRefusedBody") });
      });
    }
    if (a.id === "open_settings" || a.id === "update") return hc.openSettings();
    if (a.id === "authorize") return navigation.navigate("HealthConnect");
    if (a.id === "connect_garmin" || a.id === "finish_garmin") return navigation.navigate("Garmin");
    if (a.id === "review") return navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions" } });
    if (a.id === "resume_batch" || a.id === "open_import") return navigation.navigate("HistoryImport");
    return undefined;
  };

  const withdraw = (d: SourceDiagnosis) => async () => {
    const lines = Sources.withdrawText(d.source, entryOf(d.source)).map(sourceText);
    if (!(await ask(t("settings.sources.withdrawTitle", { name: d.name }), lines.join("\n\n"), { confirmLabel: t("settings.sources.withdraw"), cancelLabel: t("common.cancel") }))) return;
    await run(async (asked) => {
      await api.sourceConsent(asked, "health_connect", false, current);
      // E4.2 (RO-E42-09): inside its 30-minute guard the step sync no longer reads the server consent (D1-30) and trusts the last
      // successful sync; Android 14 only takes the permission back when the app restarts. Forgetting that sync makes the next
      // refresh read the consent just withdrawn, so the QG stops saying « Connecté ».
      await remove(ownerKey(STEPS_SYNC_SCOPE, asked)).catch(() => {});
      try { await hc.revoke(); } catch { /* the Android screen stays available */ }
      if (current()) { setResume(null); toast({ kind: "ok", title: t("settings.sources.hcRemovedTitle"), message: t("settings.sources.hcRemovedBody") }); }
    });
  };
  const archive = (d: SourceDiagnosis) => () => run(async (asked) => {
    const n = await api.archiveImported(asked, d.source as "health_connect" | "garmin", current);
    if (!current()) return;
    invalidateAfterSession(qc, asked);
    toast({ kind: "ok", title: t("settings.sources.archived", { count: Number(n) || 0 }) });
  });

  const gm = garminStatus(garmin.data, !!garmin.error);
  return (
    <Screen>
      <T tone="muted">{t("settings.sources.intro")}</T>
      {noStepsHere ? (
        <Group title={t("settings.sources.steps")}>
          <T variant="small" tone="muted" style={{ padding: space.s4 }} testID="source-steps-ios">{t("settings.sources.stepsIos")}</T>
        </Group>
      ) : (
        <>
        <Group title={t("settings.sources.steps")}>
          <CompteurPas s={steps} last={Platform.OS === "ios"} />
          {Platform.OS === "ios" ? null : <SourceRow icon="heart" title={t("settings.sources.healthConnect")} status={hcSteps} onPress={() => navigation.navigate("HealthConnect")} testID="source-hc" last />}
        </Group>
        <T variant="small" tone="muted" testID="source-steps-note">{t("settings.steps.honestText")}</T>
        </>
      )}
      {data ? (
        <View style={{ gap: space.s3 }} testID="source-center">
          <T variant="h3">{t("settings.sources.centerTitle")}</T>
          <T variant="small" tone="muted">{t("settings.sources.centerIntro")}</T>
          {list.map((d) => (
            <SourceCard key={d.source} d={d} entry={entryOf(d.source)} busy={busy || !online} resume={resume?.source === d.source ? resume : null}
              onAction={onAction} onWithdraw={withdraw(d)} onArchive={archive(d)} />
          ))}
          {!online ? <T variant="small" tone="warn">{t("settings.sources.offline")}</T> : null}
        </View>
      ) : (
        <>
          <Group title={t("settings.sources.activities")}>
            <SourceRow icon="cloud" title="Garmin" status={gm} onPress={() => navigation.navigate("Garmin")} testID="source-garmin" />
            <SourceRow icon="upload" title={t("settings.sources.history")} status={{ label: t("settings.sources.historyLabel"), tone: "default", detail: t("settings.sources.historyDetail") }} onPress={() => navigation.navigate("HistoryImport")} testID="source-history" last />
          </Group>
          {center.error ? <T variant="small" tone="muted" testID="source-center-closed">{t("settings.sources.centerClosed")}</T> : null}
        </>
      )}
      <Group title={t("settings.sources.files")}>
        <SourceRow icon="route" title={t("settings.sources.gps")} status={{ label: t("settings.sources.gpsLabel"), tone: "default", detail: t("settings.sources.gpsDetail") }} onPress={() => navigation.navigate("Routes")} testID="source-gps" last />
      </Group>
      <Card tone="flat" style={styles.note}>
        <T variant="bodyStrong">{t("settings.sources.noteTitle")}</T>
        <T variant="small">{t("settings.sources.noteBody")}</T>
      </Card>
    </Screen>
  );
}

const styles = feuille(() => ({
  note: { gap: 6, padding: space.s4 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s3, paddingHorizontal: space.s4, paddingVertical: space.s3, minHeight: 64 },
  border: { borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 36, height: 36, borderRadius: 10, backgroundColor: colors.cySoft, alignItems: "center", justifyContent: "center" },
  titleLine: { flexDirection: "row", alignItems: "center", flexWrap: "wrap", gap: 8 },
  actions: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
}));
