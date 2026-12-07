import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, Platform, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { ask } from "../../components/Dialog";
import { Icon } from "../../components/Icon";
import { GpsCells, GpsFigure, GpsFollowBanner, GpsGoalBanner, GpsSignalChip, GpsStateText, GpsStepBanner, gpsStateLine, GpsText } from "../../components/GpsDashboard";
import { GpsLiveMap } from "../../components/GpsLiveMap";
import { EMPTY_PLAN_FORM, GpsBackSheet, GpsGoalSheet, GpsMoreSheet, GpsPlaceSheet, GpsPlanSheet, GpsSettingsSheet, type GpsSheetName, type PlanForm } from "../../components/GpsSheets";
import { GpsBreakdown, GpsSummary } from "../../components/GpsSummary";
import { ListRow } from "../../components/ListRow";
import { OfflineBanner } from "../../components/OfflineBanner";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { Segmented } from "../../components/Segmented";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { GpsEngine, GpsNav, GpsSession, Sports, type GpsGoal, type GpsStep, type NavRoute } from "../../core";
import { routeLink, routeSave } from "../../data/api";
import { useOwner } from "../../data/auth";
import { saveDraft } from "../../data/drafts";
import { IS_E2E } from "../../lib/config";
import { shareTextFile } from "../../lib/exportFile";
import { draftFromRecording } from "../../lib/gpsDraft";
import { ensureLocationPermission, getActiveOwner, recorder, setActiveOwner } from "../../lib/gpsNative";
import { formatNumber, getLocale, getLocaleTag, t } from "../../i18n";
import { DEFAULT_GPS_PREFS, fieldsFor, gpsViews, loadBasemap, loadGpsPrefs, saveBasemap, saveGpsPrefs, type GpsPrefs, type GpsView } from "../../lib/gpsPrefs";
import { backtrackOf, type Recording } from "../../lib/gpsRecorder";
import { haptic } from "../../lib/haptics";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { addPlace, listPlaces, type Place, type PlaceKind } from "../../lib/places";
import { ensurePermission as ensureNotificationPermission } from "../../lib/reminders";
import { loadRouteForFollow, saveRouteOffline } from "../../lib/routeLibrary";
import { buildPending, flushRoutes, queueRoute } from "../../lib/routeSync";
import { setVoiceEnabled, speak, splitAnnouncement, voiceEnabled } from "../../lib/voiceCoach";
import { useWeekPlan } from "../../lib/weekPlan";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, space, TOUCH } from "../../theme/tokens";

/** Same pattern as lib/permissionCopy (TITAN explains before Android asks), for the one notification a recording shows. */
const noticeCopy = () => ({
  title: t("live.rec.noticeTitle"),
  message: t("live.rec.noticeMessage"),
  confirmLabel: t("live.rec.noticeConfirm"),
});

export const GPS_START_MIN = 64;
export const GPS_CONTROL_MIN = 72;

const goalLabel = (g: GpsGoal) => (g.kind === "distance" ? `${getLocale() === "fr" ? String(g.km).replace(".", ",") : formatNumber(g.km, 1)} km` : g.kind === "time" ? GpsText.span(g.minutes * 60) : t("live.rec.goalReturn", { time: GpsText.hhmm(g.at) }));
type Followed = { id: string; route: NavRoute | null };

/** Live GPS outing: Démarrer → Pause/Reprendre → Terminer → bilan → Enregistrer. Runs as a visible foreground service so a locked
    screen does not stop it. Positions stay on this phone; only the totals go into the usual session form. Three views while it
    records (map, figures, both), the engine's own reading of the time everywhere, and nothing that pretends: a followed route is a
    route kept on the phone, the way back is the athlete's own trace, an estimate is a range. */
export function GpsRecordScreen({ navigation, route }: NativeStackScreenProps<RootParams, "GpsRecord">) {
  const owner = useOwner();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const sport = route.params.sport;
  const wanted = route.params.follow ?? null;
  const [rec, setRec] = useState<Recording | null>(null);
  const [ready, setReady] = useState(false);
  const [readError, setReadError] = useState(false);
  const [readAttempt, retryRead] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [denied, setDenied] = useState<"denied" | "blocked" | "unavailable" | null>(null);
  const [noNotice, setNoNotice] = useState(false);
  const [prefs, setPrefs] = useState<GpsPrefs>(DEFAULT_GPS_PREFS);
  const [basemap, setBasemap] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [sheet, setSheet] = useState<GpsSheetName | null>(null);
  const [setup, setSetup] = useState<{ goal: GpsGoal | null; plan: { steps: GpsStep[]; alerts: boolean } | null; noFollow: boolean }>({ goal: null, plan: null, noFollow: false });
  const [planForm, setPlanForm] = useState<PlanForm>(EMPTY_PLAN_FORM);
  const [followed, setFollowed] = useState<Followed | null>(null);
  // B2 (B1 § 6.1, P1-4): the reason for the position is folded before the start, open in one tap.
  const [why, setWhy] = useState(false);
  const mounted = useRef(false);
  const inFlight = useRef(false);

  useEffect(() => {
    let alive = true;
    mounted.current = true;
    const off = recorder.subscribe((r) => alive && r?.owner === owner && setRec(r));
    const refresh = () => recorder.reconcile(owner).then((r) => {
      if (!alive) return;
      setRec(r);
      setReadError(false);
      setReady(true);
    }).catch(() => { if (alive) setReadError(true); });
    void refresh();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") void refresh();
    });
    return () => {
      alive = false;
      mounted.current = false;
      off();
      sub.remove();
    };
  }, [owner, readAttempt]);

  // What the athlete chose for this screen, and their private points: read once per account, never required to record.
  useEffect(() => {
    let alive = true;
    loadGpsPrefs(owner).then((p) => { if (alive) { setPrefs(p); setPlanForm((f) => ({ ...f, alerts: p.stepAlerts })); } }).catch(() => {});
    loadBasemap().then((b) => alive && setBasemap(b)).catch(() => {});
    listPlaces(owner).then((p) => alive && setPlaces(p)).catch(() => {});
    return () => { alive = false; };
  }, [owner]);

  const open = !!rec && rec.status !== "ended";
  const live = rec?.status === "recording";
  // The clock also runs while paused: the pause is shown growing, and « Terminer » reads the right totals.
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open]);

  // The line to follow is read from this phone only: the route asked for by the navigation, or the one the recording already follows.
  const followId = open ? rec!.follow?.id ?? wanted : rec ? null : setup.noFollow ? null : wanted;
  useEffect(() => {
    let alive = true;
    if (!followId) return setFollowed(null);
    loadRouteForFollow(owner, followId).then((r) => alive && setFollowed({ id: followId, route: r && r.segs?.length ? r : null })).catch(() => alive && setFollowed({ id: followId, route: null }));
    return () => { alive = false; };
  }, [owner, followId]);
  // « Suivre ce parcours » opened while an outing is already being recorded: the outing starts following it.
  const attached = useRef<string | null>(null);
  useEffect(() => {
    if (!open || !wanted || rec!.follow || attached.current === wanted || followed?.id !== wanted || !followed.route) return;
    attached.current = wanted;
    recorder.follow(owner, { id: wanted, name: followed.route.name || t("live.gps.follow.route") }).catch(() => {});
  }, [open, wanted, rec, followed, owner]);

  const week = useWeekPlan();
  const planned = useMemo(() => GpsSession.plannedGoal(week, sport), [week, sport]);

  const analysis = useMemo(() => (rec ? recorder.analysis(rec, now) : null), [rec, now]);
  // AUD-30: one spoken split per whole kilometre while recording (optional, its switch lives in the settings sheet).
  const [voice, setVoice] = useState(true);
  useEffect(() => {
    voiceEnabled().then((v) => mounted.current && setVoice(v));
  }, []);
  const lastKm = useRef<number | null>(null);
  useEffect(() => {
    if (!analysis || !live) return;
    const km = analysis.distanceKm;
    if (lastKm.current === null) {
      lastKm.current = km;
      return;
    }
    const text = splitAnnouncement(lastKm.current, km, analysis.effortS, Sports.paceMode(rec?.sport ?? sport) === "pace" ? "pace" : "speed");
    lastKm.current = km;
    if (text && voice) speak(text);
  }, [analysis, live, voice, rec?.sport, sport]);

  // The way back, drawn from the trace recorded until it was asked: recomputed only when it is asked again.
  const backAt = rec?.back?.at ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const backWay = useMemo(() => (rec && backAt !== null ? backtrackOf(rec, backAt) : null), [backAt, rec?.startedAt]);

  async function run(fn: () => Promise<unknown>, failure: string) {
    if (inFlight.current || !mounted.current) return;
    inFlight.current = true;
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = (e as Error).message;
      if (mounted.current) toast({ kind: "err", title: failure, message: code === "ALREADY_RECORDING" ? t("live.rec.errAlready") : code === "DRAFT_PINNED" ? t("live.rec.errPinned") : code === "ROUTE_OUTBOX_FULL" ? t("live.rec.errOutbox") : code === "PLACE_LIMIT" ? t("live.rec.errPlaces") : t("live.rec.errRetry") });
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  async function activate(operation: () => Promise<Recording | null>, first = false) {
    const perm = await ensureLocationPermission(() => ask(PERMISSION_COPY.location.title, PERMISSION_COPY.location.message, { confirmLabel: PERMISSION_COPY.location.confirmLabel }));
    if (!mounted.current) return;
    if (perm !== "ok") return setDenied(perm);
    setDenied(null);
    // The screen promises "a visible notification": on Android 13+ it needs its own permission, asked here, at the first start and not
    // earlier, with TITAN's explanation first. A refusal never blocks the recording: the screen then says the notification will not show.
    // Never in the end-to-end build: a second system dialog would sit over the buttons the flow taps.
    // iOS (C2): no foreground-service notification there (expo-location ignores it; the system shows its blue location indicator),
    // so nothing is asked and nothing is promised.
    if (first && !IS_E2E && Platform.OS === "android") {
      const copy = noticeCopy();
      const shown = await ensureNotificationPermission(() => ask(copy.title, copy.message, { confirmLabel: copy.confirmLabel })).catch(() => true);
      if (!mounted.current) return;
      setNoNotice(!shown);
    }
    const other = await getActiveOwner();
    if (other && other !== owner) {
      await recorder.reconcile(other);
      await recorder.pause(other);
    }
    if (!mounted.current) return;
    await setActiveOwner(owner);
    const next = mounted.current ? await operation() : null;
    if (!mounted.current) {
      if (next) await recorder.pause(owner);
      await setActiveOwner(null, owner);
      return;
    }
    if (next) {
      haptic("success");
      setRec(next);
    }
  }

  const start = () =>
    run(
      () =>
        activate(
          () =>
            recorder.start(owner, sport, {
              opts: { autoPause: prefs.autoPause, offRouteAlert: prefs.offRouteAlert },
              goal: setup.goal,
              plan: setup.plan,
              follow: followed?.route ? { id: followed.id, name: followed.route.name || t("live.gps.follow.route") } : null,
            }),
          true,
        ),
      t("live.rec.startFailed"),
    );
  const toggle = () => run(async () => {
    if (live) setRec(await recorder.pause(owner));
    else await activate(() => recorder.resume(owner));
  }, t("live.rec.actionFailed"));

  /* « Terminer » asks first: a tap in a pocket or with a glove must not end an outing. The recording goes on until confirmed. */
  const finish = async () => {
    const sure = await ask(t("live.rec.finishTitle"), t("live.rec.finishMessage"), { confirmLabel: t("live.rec.finishConfirm"), cancelLabel: t("live.rec.finishCancel") });
    if (!sure || !mounted.current) return;
    return run(async () => setRec(await recorder.finish(owner)), t("live.rec.finishFailed"));
  };

  const keep = () =>
    run(async () => {
      if (!rec) return;
      const a = recorder.analysis(rec);
      const draft = draftFromRecording(rec, a);
      // The trace goes to the private route library through a durable outbox (idempotent); the session itself follows the usual path.
      const pending = buildPending({ track: rec.track, sport: rec.sport, startedAt: a.firstFixAt ?? rec.startedAt, distanceKm: a.distanceKm, activeSeconds: a.effortS, ascent: a.ascentM, id: `gps-${rec.startedAt.toString(36)}`, summary: GpsEngine.digest(a) });
      if (pending) {
        await queueRoute(owner, pending);
        draft.gpsRouteId = pending.clientRouteId;
        // A copy stays on this phone so the outing can be followed again later, with or without a network. Never blocks the save.
        const day = new Date(a.firstFixAt ?? rec.startedAt).toLocaleDateString(getLocale() === "fr" ? "fr-FR" : getLocaleTag(), { day: "numeric", month: "short", year: "numeric" });
        const kept = GpsNav.fromFixes(rec.track.segs, { name: `${Sports.label(rec.sport)} · ${day}`, sport: rec.sport });
        if (kept) await saveRouteOffline(owner, pending.clientRouteId, GpsNav.fit(kept)).catch(() => {});
      }
      // On disk before the recording is released. Another sport's finished recording may be pinned as the draft: then this one is
      // NOT released (no discard below) and the athlete is told to send or give up the waiting one first.
      if (!(await saveDraft(owner, draft, { release: true }))) throw new Error("DRAFT_PINNED");
      await recorder.discard(owner);
      await setActiveOwner(null, owner);
      flushRoutes(owner, (r) => routeSave(owner, r), (id, event) => routeLink(owner, id, event)).catch(() => {});
      if (mounted.current) navigation.replace("SessionForm", { sport: rec.sport });
    }, t("live.rec.keepFailed"));

  const exportGpx = () =>
    run(async () => {
      if (!rec) return;
      const day = new Date(rec.startedAt).toISOString().slice(0, 10);
      await shareTextFile(`titan-${rec.sport}-${day}.gpx`, recorder.gpx(rec, `${Sports.label(rec.sport)} ${day}`), "application/gpx+xml");
    }, t("live.rec.exportFailed"));

  /* A whole outing must never vanish on one tap (AUD-07): the trace is only deleted after an explicit confirmation. */
  const discard = async () => {
    const sure = await ask(t("live.rec.discardTitle"), t("live.rec.discardMessage"), { confirmLabel: t("live.rec.discardConfirm"), cancelLabel: t("live.rec.discardCancel") });
    if (!sure || !mounted.current) return;
    return run(async () => {
      await recorder.discard(owner);
      await setActiveOwner(null, owner);
      setRec(null);
      navigation.goBack();
    }, t("live.rec.discardFailed"));
  };

  /* Choices: kept for the next outing (per account), and applied at once to the outing in progress. */
  const changePrefs = (patch: Partial<GpsPrefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    saveGpsPrefs(owner, patch).then((p) => mounted.current && setPrefs(p)).catch(() => {});
    if (open && ("autoPause" in patch || "offRouteAlert" in patch))
      recorder.setOptions(owner, { ...("autoPause" in patch ? { autoPause: patch.autoPause } : {}), ...("offRouteAlert" in patch ? { offRouteAlert: patch.offRouteAlert } : {}) }).catch(() => {});
  };
  const changeBasemap = (on: boolean) => {
    setBasemap(on);
    saveBasemap(on).catch(() => {});
  };
  const changeGoal = (goal: GpsGoal | null) => (open ? void run(() => recorder.setGoal(owner, goal), t("live.rec.goalFailed")) : setSetup((s) => ({ ...s, goal })));
  const changePlan = (plan: { steps: GpsStep[]; alerts: boolean } | null) => {
    if (plan) changePrefs({ stepAlerts: plan.alerts });
    if (open) void run(() => recorder.setPlan(owner, plan), t("live.rec.planFailed"));
    else setSetup((s) => ({ ...s, plan }));
  };
  const skipStep = () => run(() => recorder.skipStep(owner), t("live.rec.skipFailed"));
  const toggleBack = (on: boolean) => run(async () => {
    await recorder.backToStart(owner, on);
    if (mounted.current) setSheet(null);
  }, t("live.rec.backFailed"));

  const lastFix = rec?.track.segs.at(-1)?.at(-1) ?? null;
  const fresh = rec?.live && Number.isFinite(rec.live.lat) && Number.isFinite(rec.live.lon) && (rec.live.acc ?? 0) <= GpsEngine.MAX_ACCURACY_M ? { lat: rec.live.lat as number, lon: rec.live.lon as number, acc: rec.live.acc ?? null } : null;
  const goodPosition = fresh ?? (lastFix ? { lat: lastFix.lat, lon: lastFix.lon, acc: lastFix.acc } : null);
  const addPoint = (name: string, kind: PlaceKind) =>
    run(async () => {
      if (!goodPosition) return;
      await addPlace(owner, { name, kind, lat: goodPosition.lat, lon: goodPosition.lon, note: "" });
      const list = await listPlaces(owner).catch(() => places);
      if (!mounted.current) return;
      setPlaces(list);
      setSheet(null);
      toast({ kind: "ok", title: t("live.rec.placeAdded"), message: t("live.rec.placeAddedMessage") });
    }, t("live.rec.placeFailed"));

  if (readError) return <Screen><T tone="err" accessibilityRole="alert">{t("live.rec.readError")}</T><Button label={t("live.rec.retry")} onPress={() => retryRead((n) => n + 1)} /></Screen>;
  if (!ready) return <Screen><T tone="muted">{t("live.rec.loading")}</T></Screen>;

  const permissionNotice = denied ? (
    <Card tone="amber">
      <T variant="bodyStrong" accessibilityRole="alert">
        {denied === "unavailable" ? t("live.rec.locOff") : denied === "blocked" ? t("live.rec.permBlocked") : t("live.rec.permNeeded")}
      </T>
      <T tone="muted">
        {denied === "unavailable"
          ? t(Platform.OS === "ios" ? "live.rec.locOffTextIos" : "live.rec.locOffText")
          : denied === "blocked"
            ? t(Platform.OS === "ios" ? "live.rec.permBlockedTextIos" : "live.rec.permBlockedText")
            : t("live.rec.permNeededText")}
      </T>
      {denied === "blocked" ? <Button small kind="secondary" label={t("live.rec.openSettings")} onPress={() => Linking.openSettings()} /> : null}
    </Card>
  ) : null;

  const goal = open ? rec!.goal : setup.goal;
  const plan = open ? rec!.plan : setup.plan;
  const sheets = (
    <>
      <GpsGoalSheet visible={sheet === "goal"} onClose={() => setSheet(null)} goal={goal} onChange={changeGoal} planned={planned} />
      <GpsPlanSheet
        visible={sheet === "plan"}
        onClose={() => setSheet(null)}
        form={planForm}
        onForm={setPlanForm}
        current={plan ? { steps: plan.steps, position: open && rec!.plan ? `${Math.min(rec!.plan.cursor.index + 1, rec!.plan.steps.length)}/${rec!.plan.steps.length}` : "" } : null}
        onApply={changePlan}
        onRemove={() => changePlan(null)}
      />
      <GpsSettingsSheet visible={sheet === "settings"} onClose={() => setSheet(null)} sport={rec?.sport ?? sport} prefs={prefs} onPrefs={changePrefs} basemap={basemap} onBasemap={changeBasemap} voice={voice} onVoice={(on) => { setVoice(on); void setVoiceEnabled(on); }} />
    </>
  );

  /* ---- Before the start ---- */
  if (!rec)
    return (
      <Screen footer={<Button label={t("live.rec.start")} icon="play" loading={busy} onPress={start} style={styles.start} testID="gps-start" />}>
        <T variant="eyebrow" tone="accent">{t("live.rec.eyebrow")}</T>
        <T variant="h1">{Sports.label(sport)}</T>
        <Card>
          <Tap onPress={() => setWhy(!why)} accessibilityRole="button" accessibilityState={{ expanded: why }} accessibilityLabel={t("live.rec.why")} style={styles.why} testID="gps-why">
            <T variant="bodyStrong" style={{ flex: 1 }}>{t("live.rec.why")}</T>
            <Icon name={why ? "close" : "chevronDown"} size={18} color={colors.tx3} />
          </Tap>
          {why ? (
            <View style={{ gap: space.s2 }} testID="gps-why-text">
              <T tone="muted">{t(Platform.OS === "ios" ? "live.rec.whyTextIos" : "live.rec.whyText")}</T>
              <T tone="muted">{t("live.rec.whyLocked")}</T>
            </View>
          ) : null}
        </Card>
        {permissionNotice}
        <View style={styles.group}>
          {wanted && !setup.noFollow ? (
            followed?.id === wanted && followed.route ? (
              <ListRow icon="route" title={t("live.rec.followTitle")} subtitle={t("live.rec.followRoute", { name: followed.route.name || t("live.gps.follow.route"), km: GpsText.km(followed.route.distanceM) })} onPress={() => setSetup((s) => ({ ...s, noFollow: true }))} testID="gps-setup-route" />
            ) : followed?.id === wanted ? (
              <ListRow icon="route" title={t("live.rec.followTitle")} subtitle={t("live.rec.followMissing")} onPress={() => navigation.navigate("Routes")} testID="gps-setup-route" />
            ) : (
              <ListRow icon="route" title={t("live.rec.followTitle")} subtitle={t("live.rec.followReading")} testID="gps-setup-route" />
            )
          ) : (
            <ListRow icon="route" title={t("live.rec.followTitle")} subtitle={t("live.rec.followPick")} onPress={() => navigation.navigate("Routes")} testID="gps-setup-route" />
          )}
          <ListRow icon="target" title={t("live.rec.goal")} subtitle={goal ? goalLabel(goal) : planned ? t("live.rec.goalNonePlanned", { planned: GpsText.planned(planned) }) : t("live.rec.goalNone")} onPress={() => setSheet("goal")} testID="gps-setup-goal" />
          <ListRow icon="timer" title={t("live.rec.plan")} subtitle={plan ? t(plan.alerts ? "live.rec.planStepsAlerts" : "live.rec.planSteps", { count: plan.steps.length }) : t("live.rec.planNone")} onPress={() => setSheet("plan")} testID="gps-setup-plan" />
          <ListRow icon="settings" title={t("live.rec.settings")} subtitle={t(prefs.autoPause ? "live.rec.settingsOn" : "live.rec.settingsOff", { view: gpsViews().find((v) => v.value === prefs.view)!.label })} onPress={() => setSheet("settings")} testID="gps-setup-settings" last />
        </View>
        {plan ? (
          <Card tone="flat" testID="gps-setup-steps">
            {plan.steps.map((s, i) => <T key={i} variant="small" tone="muted">{GpsText.describeStep(s)}</T>)}
          </Card>
        ) : null}
        <Button kind="ghost" label={t("live.rec.manual")} onPress={() => navigation.replace("SessionForm", { sport })} />
        {sheets}
      </Screen>
    );

  const a = analysis!;

  /* ---- Ended: the bilan, then the session ---- */
  if (rec.status === "ended")
    return (
      <Screen footer={<Button label={t("live.rec.keep")} icon="check" loading={busy} onPress={keep} testID="gps-keep" />}>
        <T variant="eyebrow" tone="accent">{t("live.rec.ended", { sport: Sports.label(rec.sport) })}</T>
        <GpsSummary rec={rec} analysis={a} basemap={basemap} places={places} />
        <Button kind="secondary" icon="route" label={t("live.rec.export")} onPress={exportGpx} />
        <T variant="caption" tone="faint">{t("live.rec.privateNote")}</T>
        <Button kind="ghost" label={t("live.rec.discard")} onPress={discard} />
      </Screen>
    );

  /* ---- Recording or paused ---- */
  const signal = GpsEngine.signal(rec.live, now);
  const lay = GpsSession.layout(rec.sport, fieldsFor(prefs, rec.sport));
  const speed = live ? GpsEngine.currentSpeed(rec.track.segs, now, rec.live) : null;
  const leading = rec.back ?? rec.follow;
  const ctx = { speedMs: speed, altitudeM: live && rec.live && now - rec.live.t <= 20000 ? rec.live.alt ?? null : null, remainingM: leading?.state.joined ? leading.state.remainingM ?? null : null, now };
  const cell = (k: (typeof lay.main)[number]) => GpsText.cell(GpsSession.cell(k, a, ctx, lay.pace), lay.pace);
  const main = lay.main.map(cell), more = lay.more.map(cell);
  const stateLine = gpsStateLine(rec.status, a, signal);
  const missingRoute = !!rec.follow && followed?.id === rec.follow.id && !followed.route;
  const goalView = rec.goal ? GpsText.goalProgress(rec.goal, a, { now, eta: (d) => GpsNav.eta(d, a), backM: rec.back?.state.joined ? rec.back.state.remainingM ?? null : a.distanceM }) : null;
  const stepView = rec.plan ? GpsSession.runPlan(rec.plan.steps, rec.plan.cursor, a) : null;
  const banners = (
    <View style={{ gap: space.s2 }}>
      {rec.back ? <GpsFollowBanner mode="back" name="" state={rec.back.state} analysis={a} /> : rec.follow ? <GpsFollowBanner mode="route" name={rec.follow.name} state={rec.follow.state} analysis={a} missing={missingRoute} /> : null}
      {stepView ? <GpsStepBanner view={stepView} onSkip={skipStep} busy={busy} /> : null}
      {goalView ? <GpsGoalBanner view={goalView} /> : null}
    </View>
  );
  const hasBanner = !!(rec.back || rec.follow || stepView || goalView);
  const map = (
    <GpsLiveMap
      mode="live"
      segs={rec.track.segs}
      planned={rec.back ? backWay?.route.segs ?? null : followed?.route?.segs ?? null}
      position={live ? rec.live : null}
      moving={(speed ?? 0) > 0.5}
      places={places}
      sport={rec.sport}
      basemap={basemap}
      signal={live ? signal : null}
      accessibilityLabel={`${t("live.rec.mapA11y", { km: GpsText.km(a.distanceM) })}${rec.back ? t("live.rec.mapA11yBack") : followed?.route ? t("live.rec.mapA11yRoute") : ""}${places.length ? t("live.rec.mapA11yPlaces", { count: places.length }) : ""}`}
    />
  );

  return (
    <SpaceProvider space="seance">
      <View style={styles.root}>
        <View style={styles.head}>
          <View style={styles.headRow}>
            <T variant="eyebrow" tone="accent" style={{ flex: 1 }}>{t(live ? "live.rec.headLive" : "live.rec.headPaused", { sport: Sports.label(rec.sport) })}</T>
          </View>
          {/* B2 (B1 § 6.1, P1-5): one state slot of fixed height. Its chips never wrap, so a lost signal, a pause or the network
              going away never pushes the figures. The signal sits on the map in the map and mixed views. */}
          <View style={styles.slot} testID="gps-status-slot">
            {live ? (prefs.view === "dash" ? <GpsSignalChip signal={signal} /> : null) : <GpsStateText line={stateLine} />}
            <OfflineBanner compact />
          </View>
          {permissionNotice}
          {noNotice ? (
            <T variant="caption" tone="warn" accessibilityRole="alert" testID="gps-no-notification">
              {t("live.rec.noNotice")}
            </T>
          ) : null}
          {live ? <Segmented<GpsView> accessibilityLabel={t("live.rec.viewA11y")} options={gpsViews()} value={prefs.view} onChange={(view) => changePrefs({ view })} /> : null}
        </View>

        {!live ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} testID="gps-paused">
            {rec.interrupted ? (
              <Card tone="amber">
                <T variant="bodyStrong">{t("live.rec.interrupted")}</T>
                <T tone="muted">{t(Platform.OS === "ios" ? "live.rec.interruptedTextIos" : "live.rec.interruptedText")}</T>
              </Card>
            ) : null}
            <View style={{ flexDirection: "row", gap: space.s4 }}>
              <GpsFigure cell={GpsText.cell(GpsSession.cell("distance", a, null, lay.pace), lay.pace)} size={56} />
              <GpsFigure cell={GpsText.cell(GpsSession.cell("moving", a, null, lay.pace), lay.pace)} size={56} />
            </View>
            <GpsBreakdown analysis={a} sport={rec.sport} title={t("live.rec.soFar")} />
            <T variant="caption" tone="faint">{t("live.rec.pausedNote")}</T>
          </ScrollView>
        ) : prefs.view === "map" ? (
          <View style={styles.body} testID="gps-view-map">
            {map}
            <View style={styles.strip}>
              <GpsStateText line={stateLine} />
              <T variant="bodyStrong" accessibilityLabel={main.map((c) => `${c.label} ${c.value} ${c.unit}`).join(", ")}>{main.map((c) => `${c.value}${c.unit ? ` ${c.unit}` : ""}`).join(" · ")}</T>
            </View>
            {hasBanner ? banners : null}
          </View>
        ) : prefs.view === "dash" ? (
          <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} testID="gps-view-dash">
            {main.map((c) => <View key={c.key} style={{ flexDirection: "row" }}><GpsFigure cell={c} size={84} /></View>)}
            <GpsStateText line={stateLine} />
            <GpsCells cells={more} />
            {hasBanner ? banners : null}
          </ScrollView>
        ) : (
          <View style={styles.body} testID="gps-view-mixed">
            <View style={{ flex: 55 }}>{map}</View>
            <ScrollView style={{ flex: 45 }} contentContainerStyle={{ gap: space.s2 }}>
              <View style={{ flexDirection: "row", gap: space.s3 }}>{main.map((c) => <GpsFigure key={c.key} cell={c} size={46} />)}</View>
              <GpsStateText line={stateLine} />
              <GpsCells cells={more.slice(0, 2)} />
              {hasBanner ? banners : null}
            </ScrollView>
          </View>
        )}

        <View style={[styles.foot, { paddingBottom: insets.bottom + space.s3 }]}>
          <Button label={live ? t("live.rec.pause") : t("live.rec.resume")} kind="secondary" icon={live ? "pause" : "play"} loading={busy} onPress={toggle} style={[styles.control, { flex: 1 }]} testID="gps-toggle" />
          <Button label={t("live.rec.finish")} icon="check" disabled={busy} onPress={finish} style={[styles.control, { flex: 1 }]} testID="gps-finish" />
          <Button label={t("live.rec.more")} kind="secondary" icon="more" accessibilityHint={t("live.rec.moreHint")} onPress={() => setSheet("more")} style={[styles.control, { minWidth: TOUCH + 28 }]} testID="gps-more" />
        </View>
        <GpsMoreSheet visible={sheet === "more"} onClose={() => setSheet(null)} onPick={setSheet} backOn={!!rec.back} />
        <GpsBackSheet visible={sheet === "back"} onClose={() => setSheet(null)} rec={rec} analysis={a} onToggle={toggleBack} busy={busy} />
        <GpsPlaceSheet visible={sheet === "place"} onClose={() => setSheet(null)} position={goodPosition} onAdd={addPoint} busy={busy} />
        {sheets}
      </View>
    </SpaceProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  head: { paddingHorizontal: space.s4, paddingTop: space.s3, gap: space.s2 },
  headRow: { flexDirection: "row", alignItems: "center", gap: space.s2, minHeight: 28 },
  body: { flex: 1, paddingHorizontal: space.s4, paddingTop: space.s3, gap: space.s2 },
  scroll: { paddingHorizontal: space.s4, paddingTop: space.s3, paddingBottom: space.s4, gap: space.s3 },
  strip: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", columnGap: space.s3 },
  foot: { flexDirection: "row", gap: space.s2, paddingHorizontal: space.s4, paddingTop: space.s3, borderTopWidth: 1, borderTopColor: colors.line, backgroundColor: colors.bg },
  group: { backgroundColor: colors.bg2, borderRadius: 12, overflow: "hidden" },
  // B1 § 6.1: « Démarrer » 64 dp; the controls of a running outing 72 dp, reachable with one hand, gloves included.
  start: { minHeight: GPS_START_MIN },
  control: { minHeight: GPS_CONTROL_MIN },
  slot: { flexDirection: "row", flexWrap: "nowrap", alignItems: "center", gap: space.s2, minHeight: 32, overflow: "hidden" },
  why: { flexDirection: "row", alignItems: "center", gap: space.s2, minHeight: TOUCH },
});
