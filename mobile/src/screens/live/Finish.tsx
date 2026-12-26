/* « Terminer » (L2): the session is stopped, one screen, one touch to keep it. What the phone could not measure is asked for here, the last
   time within one touch; the effort is one gesture. Nothing is released before the session is written in the outbox of this phone. */
import { sportLower } from "../../lib/actionText";
import { Fragment, useEffect, useRef, useState } from "react";
import { type TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Alert, ask } from "../../components/Dialog";
import { GpsText } from "../../components/GpsDashboard";
import { GpsSummary } from "../../components/GpsSummary";
import { Screen } from "../../components/Screen";
import { useToast } from "../../components/Toast";
import { GpsEngine, GpsNav, GpsSession, Sports, Structure, type GpsAnalysis } from "../../core";
import { LiveEngine, type LiveState } from "../../core/live";
import { buildSession, type SessionDraft } from "../../core/session";
import { storedUnitLabel } from "../../core/sportMetrics";
import { routeLink, routeSave } from "../../data/api";
import { tracesOpen } from "../../data/traces";
import { saveDraft } from "../../data/drafts";
import { useLogs, useRecordSession } from "../../data/hooks";
import { formatDate, t } from "../../i18n";
import { directDraft, effortSeconds, measured, missingOf, noEnd, type DirectEnd, type Missing } from "../../lib/directDraft";
import { forgetEnd, keepEnd, loadEnd } from "../../lib/directEnd";
import { duplicateText, twinOf } from "../../lib/duplicate";
import { lastDraft } from "../../lib/entry";
import { recorder } from "../../lib/gpsNative";
import type { Recording } from "../../lib/gpsRecorder";
import { haptic } from "../../lib/haptics";
import { rememberCells } from "../../lib/liveCells";
import { saveRouteOffline } from "../../lib/routeLibrary";
import { buildPending, flushRoutes, queueRoute } from "../../lib/routeSync";
import { SpaceProvider } from "../../theme/space";
import { colors } from "../../theme/tokens";
import { Button, ButtonRow } from "../../ui/Button";
import { Chip, EffortSlider, MeasureField } from "../../ui/Controls";
import { ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import type { EffortNavigation } from "./EffortScreen";
import { chrono } from "./measures";
import type { LiveHook } from "./useLive";
import type { OutingHook } from "./useOuting";

/** Under this, the session was most often started by mistake: it is kept only if the athlete says so. */
export const SHORT_S = 60;

export function FinishScreen({ navigation, owner, of, sport, live, state, outing, rec, analysis, onResume }: {
  navigation: EffortNavigation; owner: string; /** The session these answers belong to. */ of: string; sport: string;
  live: LiveHook; state: LiveState | null; outing: OutingHook; rec: Recording | null; analysis: GpsAnalysis | null; onResume?: () => Promise<void>;
}) {
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { logs } = useLogs();
  const record = useRecordSession();
  const last = Structure.duSport(logs, sport)[0] ?? null;
  const missing = missingOf(sport, analysis);
  const [end, setEnd] = useState<DirectEnd>(noEnd);
  const [error, setError] = useState<{ field: string | null; message: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [detail, setDetail] = useState(false);
  const inputs = useRef<Record<string, TextInput | null>>({});
  const distinct = useRef<string[]>([]);
  const saved = useRef<string | null>(null);
  const mounted = useRef(true);
  const seconds = effortSeconds(rec, analysis, state);
  const [kept, setKept] = useState(false); // « Garder », under a minute
  const short = seconds < SHORT_S && !kept;

  /** What measured the session is thrown away: it is saved, or it is not wanted. */
  const release = async () => {
    if (rec) await outing.release();
    await live.clear();
    await forgetEnd(owner);
  };
  useEffect(() => {
    mounted.current = true;
    void loadEnd(owner, of).then(async (k) => {
      if (!mounted.current || !k) return;
      if (k.end) setEnd(k.end);
      // Closed right after the save: the session is in the outbox, it is not saved twice.
      if (k.saved) { saved.current = k.saved; await release().catch(() => {}); if (mounted.current) navigation.replace("SessionResult", { eventId: k.saved }); }
    }).catch(() => {});
    return () => { mounted.current = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [owner, of]);
  const change = (patch: Partial<DirectEnd>) => {
    const next = { ...end, ...patch };
    setEnd(next);
    setError(null);
    void keepEnd(owner, { of, end: next }).catch(() => {});
  };

  const over = () => (!state || state.status === "ended" ? state : LiveEngine.step(state, { type: "end" }, Date.now()).state);
  const draftOf = (r: Recording | null): SessionDraft => ({ ...directDraft({ sport, last, rec: r, analysis: r ? recorder.analysis(r) : null, live: over(), end }), distinctFrom: distinct.current });

  /** The outing is closed and its track written in its own outbox; the session follows with the same totals. */
  async function close(): Promise<SessionDraft> {
    const done = rec && rec.status !== "ended" ? await recorder.finish(owner) ?? rec : rec;
    const draft = draftOf(done);
    const a = done ? recorder.analysis(done) : null;
    if (done && a && measured(a)) {
      const from = a.firstFixAt ?? done.startedAt;
      const pending = buildPending({ track: done.track, sport: done.sport, startedAt: from, distanceKm: a.distanceKm, activeSeconds: a.effortS, ascent: a.ascentM, id: `gps-${done.startedAt.toString(36)}`, summary: GpsEngine.digest(a), ...(tracesOpen() ? { stretches: done.stretches } : {}) });
      if (pending) {
        await queueRoute(owner, pending);
        draft.gpsRouteId = pending.clientRouteId;
        // A copy stays on this phone, so that the outing can be followed again without a network. It never blocks the save.
        const day = formatDate(new Date(from), { day: "numeric", month: "short", year: "numeric" });
        const route = GpsNav.fromFixes(done.track.segs, { name: `${Sports.label(done.sport)}, ${day}`, sport: done.sport });
        if (route) await saveRouteOffline(owner, pending.clientRouteId, GpsNav.fit(route)).catch(() => {});
      }
      await rememberCells(owner, done.track).catch(() => {});
    }
    return draft;
  }

  async function save() {
    if (busy || saved.current) return;
    const draft = draftOf(rec);
    const b = buildSession(draft);
    if (b.errors.length) {
      const e = b.errors[0]!;
      setError(e);
      haptic("error");
      if (e.field) inputs.current[e.field]?.focus();
      return;
    }
    // The same effort may already be in the journal (a watch, an import): asked once, never merged.
    const twin = twinOf(sport, b, logs);
    if (twin && !distinct.current.includes(twin.id)) {
      const { title, message } = duplicateText(twin.match, twin.twin);
      Alert.alert(title, message, [
        { text: t("session.dup.keep"), style: "cancel" },
        { text: t("session.dup.distinct"), onPress: () => { distinct.current = [...new Set([twin.id, twin.twin.id].filter(Boolean).map(String))]; void save(); } },
      ]);
      return;
    }
    setBusy(true);
    try {
      const payload = await record.mutateAsync(await close());
      const eventId = payload.details.client_event_id!;
      saved.current = eventId;
      await keepEnd(owner, { of, saved: eventId }).catch(() => {});
      await release().catch(() => {});
      flushRoutes(owner, (r) => routeSave(owner, r), (id, event) => routeLink(owner, id, event)).catch(() => {});
      haptic("success");
      if (mounted.current) navigation.replace("SessionResult", { eventId, stored: { owner, payload } });
    } catch (e) {
      failed(e);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }
  const failed = (e: unknown) => {
    const code = (e as Error).message;
    if (mounted.current) toast({ kind: "err", title: t("live.end.failedTitle"), message: code === "DRAFT_PINNED" ? t("live.rec.errPinned") : code === "ROUTE_OUTBOX_FULL" ? t("live.rec.errOutbox") : t("live.end.failed") });
  };

  /** What this screen cannot correct (a set, a distance measured) is corrected in the form, with everything already in it. */
  async function openForm() {
    if (busy) return;
    setBusy(true);
    try {
      // Another recording may be waiting in the form: then nothing is released here, and the athlete is told what to do first.
      if (!(await saveDraft(owner, await close(), { release: true }))) throw new Error("DRAFT_PINNED");
      await release();
      if (mounted.current) navigation.replace("SessionForm", { sport, mode: "done" });
    } catch (e) {
      failed(e);
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  /** A whole session never vanishes on one touch (AUD-07). */
  async function abandon() {
    const sure = await ask(t("live.end.abandonTitle", { sport: sportLower(sport) }), t("live.end.abandonText", { time: chrono(seconds) }), { confirmLabel: t("live.end.abandonConfirm"), cancelLabel: t("live.end.abandonCancel") });
    if (!sure || !mounted.current) return;
    await drop();
  }
  async function drop() {
    try {
      await release();
      if (navigation.canGoBack()) navigation.goBack();
      else navigation.replace("Tabs");
    } catch {
      toast({ kind: "err", title: t("live.rec.discardFailed"), message: t("live.rec.errRetry") });
    }
  }

  const before = lastDraft(last);
  const pace = GpsSession.layout(sport).pace;
  const average = measured(analysis) ? GpsText.cell(GpsSession.cell("avgMoving", analysis!, null, pace), pace) : null;
  const seen = (field: string) => (error?.field === field ? error.message : undefined);
  const unseen = error && !missing.some((m) => m === error.field) ? error.message : null;

  /** What the phone could not measure. The last time is offered, in grey or with one touch, never filled in the athlete's place. */
  const measure = (k: Missing) => {
    const unit = k === "distance" ? "km" : k === "meters" ? "m" : undefined, same = before?.[k];
    return (
      <View style={{ gap: 4 }}>
        <MeasureField label={k === "value" ? t("entry.form.value", { unit: storedUnitLabel(Sports.unitOf(sport)) }) : t("entry.live.distance")} unit={unit} value={end[k]} placeholder={same || undefined}
          onChangeText={(v) => change({ [k]: v })} keyboardType={k === "meters" ? "number-pad" : "decimal-pad"} error={seen(k)} inputRef={(r) => { inputs.current[k] = r; }} testID={`end-${k}`} />
        {same && !end[k] ? <View style={{ flexDirection: "row" }}><Chip icon="copy" label={t("live.end.same", { value: k === "value" ? same : `${same} ${unit}` })} onPress={() => change({ [k]: same })} testID={`end-${k}-same`} /></View> : null}
      </View>
    );
  };

  const buttons = short ? (
    <View style={{ gap: 4 }}>
      <Button session label={t("live.end.keep")} disabled={busy} onPress={() => setKept(true)} testID="end-keep" />
      <ButtonRow buttons={[...(onResume ? [{ kind: "text" as const, label: t("live.go.resume"), onPress: onResume, testID: "end-resume" }] : []), { kind: "text", label: t("live.end.drop"), onPress: drop, testID: "end-drop" }]} />
    </View>
  ) : (
    <View style={{ gap: 4 }}>
      <Button session label={t("live.end.save")} loading={busy} onPress={save} testID="end-save" />
      <ButtonRow buttons={[...(onResume ? [{ kind: "text" as const, label: t("live.go.resume"), onPress: onResume, disabled: busy, testID: "end-resume" }] : []), { kind: "text", label: t("live.end.abandon"), onPress: abandon, disabled: busy, testID: "end-abandon" }]} />
    </View>
  );

  return (
    <SpaceProvider space="seance">
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.bg }} testID="live-end">
        <Screen keyboard footer={buttons}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} />
            <Txt as="row" style={{ flex: 1 }}>{Sports.label(sport)}</Txt>
          </View>
          {short ? <View style={{ gap: 4 }}><Txt as="screen">{t("live.end.keepTitle")}</Txt><Txt as="secondary">{t("live.end.keepText")}</Txt></View> : null}
          <View style={{ gap: 4 }}>
            <Txt as="figureBig" accessibilityLabel={`${t("live.end.time")}, ${GpsText.clock(seconds)}`} testID="end-time">{chrono(seconds)}</Txt>
            {average ? <Txt as="secondary" testID="end-measured">{`${GpsText.km(analysis!.distanceM)} km${average.value === "–" ? "" : `, ${average.value} ${average.unit}`}`}</Txt> : null}
          </View>
          {short ? null : (
            <>
              {missing.map((k) => <Fragment key={k}>{measure(k)}</Fragment>)}
              <EffortSlider value={end.rpe} onChange={(rpe) => change({ rpe })} />
              {unseen ? <View style={{ gap: 4 }}><Txt tone="error" accessibilityRole="alert" testID="end-error">{unseen}</Txt><Button kind="text" label={t("live.end.form")} onPress={openForm} testID="end-form" /></View> : null}
              {rec && analysis ? <ListRow title={t("live.end.detail")} detail={t("live.end.detailHint")} onPress={() => setDetail(true)} last testID="end-detail" /> : null}
            </>
          )}
        </Screen>
        {rec && analysis ? (
          <LocalSheet tall visible={detail} onClose={() => setDetail(false)} title={t("live.end.detail")}>
            <View style={{ gap: 16, paddingBottom: 16 }}>
              <GpsSummary rec={rec} analysis={analysis} basemap={outing.basemap} places={outing.places} />
              <Button kind="secondary" icon="route" label={t("live.end.export")} onPress={outing.exportGpx} testID="end-export" />
              <Txt as="secondary">{t("live.end.private")}</Txt>
            </View>
          </LocalSheet>
        ) : null}
      </View>
    </SpaceProvider>
  );
}
