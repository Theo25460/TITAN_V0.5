/* The GPS of a live session (L2): permission, recorder, route followed, way back, goal, steps, personal points and the choices kept on
   this phone. One place for the two doors of « En direct » (LiveSession, GpsRecord). The recorder, the engine and the Android service do
   what they always did; nothing here is sent anywhere. */
import { useEffect, useMemo, useRef, useState } from "react";
import { AppState, Platform } from "react-native";
import { EMPTY_PLAN_FORM, type GpsSheetName, type PlanForm } from "../../components/GpsSheets";
import { ask } from "../../components/Dialog";
import { useToast } from "../../components/Toast";
import { GpsEngine, GpsSession, Sports, type GpsGoal, type GpsStep, type NavRoute } from "../../core";
import { t } from "../../i18n";
import { IS_E2E } from "../../lib/config";
import type { DirectSettings } from "../../lib/direct";
import { shareTextFile } from "../../lib/exportFile";
import { ensureLocationPermission, getActiveOwner, recorder, setActiveOwner } from "../../lib/gpsNative";
import { DEFAULT_GPS_PREFS, loadBasemap, loadGpsPrefs, saveBasemap, saveGpsPrefs, type GpsPrefs } from "../../lib/gpsPrefs";
import { backtrackOf, type Recording } from "../../lib/gpsRecorder";
import { haptic } from "../../lib/haptics";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { addPlace, listPlaces, type Place, type PlaceKind } from "../../lib/places";
import { ensurePermission as ensureNotificationPermission } from "../../lib/reminders";
import { loadRouteForFollow } from "../../lib/routeLibrary";
import { setVoiceEnabled, speak, splitAnnouncement, voiceEnabled } from "../../lib/voiceCoach";
import { useWeekPlan } from "../../lib/weekPlan";

export type Followed = { id: string; route: NavRoute | null };
export type Denied = "denied" | "blocked" | "unavailable";
type Plan = { steps: GpsStep[]; alerts: boolean };

/** The goal of the session, for the GPS: a number of laps or sets means nothing to it. */
export const gpsGoalOf = (goal: DirectSettings["goal"]): GpsGoal | null =>
  goal?.kind === "time" ? { kind: "time", minutes: Math.round(goal.value) } : goal?.kind === "distance" ? { kind: "distance", km: goal.value } : null;

export function useOuting(owner: string, sport: string, wanted: string | null) {
  const toast = useToast();
  const [rec, setRec] = useState<Recording | null>(null);
  const [ready, setReady] = useState(false);
  const [readError, setReadError] = useState(false);
  const [readAttempt, retryRead] = useState(0);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [denied, setDenied] = useState<Denied | null>(null);
  const [noNotice, setNoNotice] = useState(false);
  const [prefs, setPrefs] = useState<GpsPrefs>(DEFAULT_GPS_PREFS);
  const [basemap, setBasemap] = useState(false);
  const [places, setPlaces] = useState<Place[]>([]);
  const [sheet, setSheet] = useState<GpsSheetName | null>(null);
  const [planForm, setPlanForm] = useState<PlanForm>(EMPTY_PLAN_FORM);
  const [followed, setFollowed] = useState<Followed | null>(null);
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
    const sub = AppState.addEventListener("change", (state) => { if (state === "active") void refresh(); });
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
  // The clock also runs while paused: the pause is shown growing, and the end reads the right totals.
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [open]);

  // The line to follow is read from this phone only: the route asked for by the navigation, or the one the recording already follows.
  const followId = open ? rec!.follow?.id ?? wanted : null;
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

  // AUD-30: one spoken split per whole kilometre while recording (optional, its switch lives in the settings).
  const [voice, setVoice] = useState(true);
  useEffect(() => { void voiceEnabled().then((v) => mounted.current && setVoice(v)); }, []);
  const lastKm = useRef<number | null>(null);
  useEffect(() => {
    if (!analysis || !live) return;
    const km = analysis.distanceKm;
    if (lastKm.current === null) { lastKm.current = km; return; }
    const text = splitAnnouncement(lastKm.current, km, analysis.effortS, Sports.paceMode(rec?.sport ?? sport) === "pace" ? "pace" : "speed");
    lastKm.current = km;
    if (text && voice) speak(text);
  }, [analysis, live, voice, rec?.sport, sport]);
  const changeVoice = (on: boolean) => { setVoice(on); void setVoiceEnabled(on).catch(() => {}); };

  // The way back, drawn from the trace recorded until it was asked: recomputed only when it is asked again.
  const backAt = rec?.back?.at ?? null;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const backWay = useMemo(() => (rec && backAt !== null ? backtrackOf(rec, backAt) : null), [backAt, rec?.startedAt]);

  /** One change at a time; what fails is said and changes nothing. */
  async function run<T>(fn: () => Promise<T>, failure: string): Promise<T | undefined> {
    if (inFlight.current || !mounted.current) return undefined;
    inFlight.current = true;
    setBusy(true);
    try {
      return await fn();
    } catch (e) {
      const code = (e as Error).message;
      if (mounted.current) toast({ kind: "err", title: failure, message: code === "ALREADY_RECORDING" ? t("live.rec.errAlready") : code === "PLACE_LIMIT" ? t("live.rec.errPlaces") : code === "ROUTE_OUTBOX_FULL" ? t("live.rec.errOutbox") : t("live.rec.errRetry") });
      return undefined;
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  /** Asks for the position when it was never given (TITAN explains once, then the phone asks), and hands the GPS to this account. */
  async function activate(operation: () => Promise<Recording | null>, first = false): Promise<boolean> {
    const perm = await ensureLocationPermission(() => ask(PERMISSION_COPY.location.title, PERMISSION_COPY.location.message, { confirmLabel: PERMISSION_COPY.location.confirmLabel }));
    if (!mounted.current) return false;
    if (perm !== "ok") { setDenied(perm); return false; }
    setDenied(null);
    // Android 13+: the visible notification of the recording needs its own permission, asked at the first start, after TITAN's own
    // explanation. A refusal never blocks the recording. Never in the end-to-end build (a second system dialog would cover the buttons).
    // iOS (C2): no such notification there, so nothing is asked and nothing is promised.
    if (first && !IS_E2E && Platform.OS === "android") {
      const shown = await ensureNotificationPermission(() => ask(t("live.rec.noticeTitle"), t("live.rec.noticeMessage"), { confirmLabel: t("live.rec.noticeConfirm") })).catch(() => true);
      if (!mounted.current) return false;
      setNoNotice(!shown);
    }
    const other = await getActiveOwner();
    if (other && other !== owner) {
      await recorder.reconcile(other);
      await recorder.pause(other);
    }
    if (!mounted.current) return false;
    await setActiveOwner(owner);
    const next = mounted.current ? await operation() : null;
    if (!mounted.current) {
      if (next) await recorder.pause(owner);
      await setActiveOwner(null, owner);
      return false;
    }
    if (next) {
      haptic("success");
      setRec(next);
    }
    return !!next;
  }

  /** The settings chosen before « Démarrer » travel with it. Resolves to false when the position is refused or the start failed. */
  const start = (settings: DirectSettings) => run(async () => {
    const usual = await loadGpsPrefs(owner);
    if (settings.voice !== undefined) changeVoice(settings.voice);
    const route = settings.follow ? await loadRouteForFollow(owner, settings.follow).catch(() => null) : null;
    return activate(() => recorder.start(owner, sport, {
      opts: { autoPause: usual.autoPause, offRouteAlert: usual.offRouteAlert },
      goal: gpsGoalOf(settings.goal),
      plan: settings.plan,
      follow: route?.segs?.length ? { id: settings.follow!, name: route.name || t("live.gps.follow.route") } : null,
    }), true);
  }, t("live.rec.startFailed")).then((ok) => ok === true);

  const pause = () => run(async () => { setRec(await recorder.pause(owner)); return true; }, t("live.rec.actionFailed")).then((ok) => ok === true);
  const resume = () => run(() => activate(() => recorder.resume(owner)), t("live.rec.actionFailed")).then((ok) => ok === true);

  const exportGpx = () => run(async () => {
    if (!rec) return;
    const day = new Date(rec.startedAt).toISOString().slice(0, 10);
    await shareTextFile(`titan-${rec.sport}-${day}.gpx`, recorder.gpx(rec, `${Sports.label(rec.sport)} ${day}`), "application/gpx+xml");
  }, t("live.rec.exportFailed"));

  /** Nothing of the outing is needed on this phone any more: it is saved, or the athlete confirmed that it is not wanted. */
  const release = async () => {
    await recorder.discard(owner);
    await setActiveOwner(null, owner);
  };

  /* Choices: kept for the next outing (per account), and applied at once to the outing in progress. */
  const changePrefs = (patch: Partial<GpsPrefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
    saveGpsPrefs(owner, patch).then((p) => mounted.current && setPrefs(p)).catch(() => {});
    if (open && ("autoPause" in patch || "offRouteAlert" in patch))
      recorder.setOptions(owner, { ...("autoPause" in patch ? { autoPause: patch.autoPause } : {}), ...("offRouteAlert" in patch ? { offRouteAlert: patch.offRouteAlert } : {}) }).catch(() => {});
  };
  const changeBasemap = (on: boolean) => { setBasemap(on); saveBasemap(on).catch(() => {}); };
  const changeGoal = (goal: GpsGoal | null) => void run(() => recorder.setGoal(owner, goal), t("live.rec.goalFailed"));
  const changePlan = (plan: Plan | null) => {
    if (plan) changePrefs({ stepAlerts: plan.alerts });
    void run(() => recorder.setPlan(owner, plan), t("live.rec.planFailed"));
  };
  const skipStep = () => run(() => recorder.skipStep(owner), t("live.rec.skipFailed"));
  const toggleBack = (on: boolean) => run(async () => {
    await recorder.backToStart(owner, on);
    if (mounted.current) setSheet(null);
  }, t("live.rec.backFailed"));

  const lastFix = rec?.track.segs.at(-1)?.at(-1) ?? null;
  const fresh = rec?.live && Number.isFinite(rec.live.lat) && Number.isFinite(rec.live.lon) && (rec.live.acc ?? 0) <= GpsEngine.MAX_ACCURACY_M ? { lat: rec.live.lat as number, lon: rec.live.lon as number, acc: rec.live.acc ?? null } : null;
  const position = fresh ?? (lastFix ? { lat: lastFix.lat, lon: lastFix.lon, acc: lastFix.acc } : null);
  const addPoint = (name: string, kind: PlaceKind) => run(async () => {
    if (!position) return;
    await addPlace(owner, { name, kind, lat: position.lat, lon: position.lon, note: "" });
    const list = await listPlaces(owner).catch(() => places);
    if (!mounted.current) return;
    setPlaces(list);
    setSheet(null);
    toast({ kind: "ok", title: t("live.rec.placeAdded"), message: t("live.rec.placeAddedMessage") });
  }, t("live.rec.placeFailed"));

  return {
    rec, setRec, ready, readError, retryRead: () => retryRead((n) => n + 1), busy, now, denied, noNotice, open, live, analysis, planned,
    prefs, changePrefs, basemap, changeBasemap, places, position, addPoint, voice, changeVoice, sheet, setSheet, planForm, setPlanForm,
    followed, backWay, start, pause, resume, exportGpx, release, changeGoal, changePlan, skipStep, toggleBack,
  };
}
export type OutingHook = ReturnType<typeof useOuting>;
