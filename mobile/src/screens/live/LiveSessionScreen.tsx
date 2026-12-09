/* TITAN LIVE on Android: prepare (intent, optional goal, immersion, missions) → live (sport view / adventure view) →
   report → the usual session form. The live layer never bypasses the existing save path: it pre-fills the draft and adds
   a bounded journal (details.live) that the server settles after the session is confirmed. GPS sports reuse the
   foreground-service recorder, so a locked screen or a killed app loses nothing. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, View } from "react-native";
import { ask } from "../../components/Dialog";
import { Button } from "../../components/Button";
import { Card } from "../../components/Card";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Icon } from "../../components/Icon";
import { LiveTrail } from "../../components/LiveTrail";
import { ProgressBar } from "../../components/Progress";
import { RpeSelector } from "../../components/RpeSelector";
import { Screen } from "../../components/Screen";
import { Section } from "../../components/Section";
import { Segmented } from "../../components/Segmented";
import { T } from "../../components/Text";
import { ToggleRow } from "../../components/Toggle";
import { useToast } from "../../components/Toast";
import { GpsEngine, GpsSession, Sports } from "../../core";
import { GpsSignalChip } from "../../components/GpsDashboard";
import { getLocale, t } from "../../i18n";
import { LiveEngine, LivePrepare, LiveText, LiveVoies, LiveWorld, type Immersion, type Intent, type LiveConfig, type LiveCue, type LiveInput, type LiveOut, type LiveState, type LiveView, type PublicMission } from "../../core/live";
import { freshDraft, type SessionDraft } from "../../core/session";
import { useOwner } from "../../data/auth";
import { saveDraft } from "../../data/drafts";
import { useLogs } from "../../data/hooks";
import { loadLive, saveLive, useLiveFlag, useLiveFlagKnown, useLiveSession, useLiveWorld } from "../../data/live";
import { routeLink, routeSave } from "../../data/api";
import { ensureLocationPermission, getActiveOwner, recorder, setActiveOwner } from "../../lib/gpsNative";
import { PERMISSION_COPY } from "../../lib/permissionCopy";
import { draftFromRecording } from "../../lib/gpsDraft";
import type { Recording } from "../../lib/gpsRecorder";
import { buildPending, flushRoutes, queueRoute } from "../../lib/routeSync";
import { knownCells, newCellCount, rememberCells } from "../../lib/liveCells";
import { clearLiveNotification, deliver, liveLine } from "../../lib/liveCompanion";
import { haptic } from "../../lib/haptics";
import type { RootParams } from "../../navigation/types";
import { colors, fonts, radius, space } from "../../theme/tokens";
import { clock, PANELS } from "./LivePanels";

type Props = NativeStackScreenProps<RootParams, "LiveSession">;
const PERSIST_EVERY_MS = 10000;
const uuid = () => "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => { const r = (Math.random() * 16) | 0; return (c === "x" ? r : (r & 0x3) | 0x8).toString(16); });

/** B2 (critique C-01): titan://seance-live/<sport> is a public scheme, so the screen itself honours screens.live. Closed flag → the
    Séance tab, as before the link existed; while the flag is unread, nothing is started. */
export function LiveSessionGate(props: Props) {
  const owner = useOwner();
  const enabled = useLiveFlag();
  const known = useLiveFlagKnown(owner);
  const { navigation } = props;
  useEffect(() => {
    if (known && !enabled) navigation.replace("Tabs", { screen: "Record" });
  }, [known, enabled, navigation]);
  if (!enabled) return <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel={t("live.session.gateA11y")} testID="live-gate" />;
  return <LiveSessionScreen {...props} />;
}

export function LiveSessionScreen({ navigation, route }: Props) {
  const owner = useOwner();
  const toast = useToast();
  const saved = useLiveSession();
  const { confirmed } = useLogs();
  const sport = saved?.sport ?? route.params.sport;
  const config = useMemo(() => LiveVoies.resolve(sport), [sport]);
  const [state, setState] = useState<LiveState | null>(null);
  const [now, setNow] = useState(Date.now());
  const [cue, setCue] = useState<LiveCue | null>(null);
  const [offer, setOffer] = useState<PublicMission | null>(null);
  const [view, setViewMode] = useState<"sport" | "aventure">("sport");
  const viewingAdventure = useRef(false);
  const [interrupted, setInterrupted] = useState<{ gapS: number; since: number } | null>(null);
  const [rec, setRec] = useState<Recording | null>(null);
  const cells = useRef<Set<string> | null>(null);
  const lastPersist = useRef(0);
  const stateRef = useRef<LiveState | null>(null);
  stateRef.current = state;

  // Restore a running session (crash, reboot, account switch back) once.
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current) return;
    void loadLive(owner).then((s) => {
      restored.current = true;
      if (!s || s.sport !== sport) return;
      const r = LiveEngine.resume(s, Date.now());
      if (!r) return;
      setState(r.state);
      const gap = r.out.find((o) => o.type === "interrupted") as { gapS: number; since: number } | undefined;
      if (gap) setInterrupted(gap);
    });
  }, [owner, sport]);

  const persist = useCallback((s: LiveState | null, force = false) => {
    const now = Date.now();
    if (!force && now - lastPersist.current < PERSIST_EVERY_MS) return;
    lastPersist.current = now;
    void saveLive(owner, s);
  }, [owner]);

  const handle = useCallback((outs: LiveOut[], s: LiveState) => {
    const shown = deliver(outs, { title: `${LiveText.voie(config.voie, "name", config.voieName)} · ${Sports.label(sport)}`, level: s.level, sport });
    if (shown.length) setCue(shown[shown.length - 1]);
    for (const o of outs) {
      if (o.type === "mission_offer") setOffer(o.mission);
      if (o.type === "mission_done" && viewingAdventure.current) toast({ kind: "ok", title: t("live.session.missionDone"), message: o.mission.label });
      if (o.type === "event" && s.level >= 1) setCue({ id: o.event.id, at: Date.now(), text: o.event.text, why: t("live.session.eventWhy"), channels: ["screen"], priority: 0 });
    }
  }, [config, toast, sport]);

  const send = useCallback((input: LiveInput) => {
    const s = stateRef.current;
    if (!s) return;
    const r = LiveEngine.step(s, input, Date.now());
    stateRef.current = r.state;
    setState(r.state);
    handle(r.out, r.state);
    persist(r.state, input.type !== "tick" && input.type !== "gps");
    if (input.type === "beat") haptic("light");
  }, [handle, persist]);

  // One tick per second while active; the bell, the trail and the companion follow active time.
  const running = state?.status === "active";
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => { setNow(Date.now()); send({ type: "tick" }); }, 1000);
    return () => clearInterval(id);
  }, [running, send]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (a) => { if (a === "active") { setNow(Date.now()); send({ type: "tick" }); } });
    return () => sub.remove();
  }, [send]);

  // GPS: the recorder owns the trace; the engine receives totals only.
  useEffect(() => {
    if (!config.data.gps) return;
    let alive = true;
    const off = recorder.subscribe((r) => { if (alive && r?.owner === owner) setRec(r); });
    void recorder.reconcile(owner).then((r) => alive && setRec(r));
    return () => { alive = false; off(); };
  }, [config.data.gps, owner]);
  useEffect(() => {
    if (!rec || !stateRef.current) return;
    const sum = recorder.summary(rec);
    send({ type: "gps", distanceM: sum.distanceKm * 1000, elevationM: sum.ascent ?? 0, newPlaces: cells.current ? newCellCount(cells.current, rec.track) : undefined });
  }, [rec, send]);

  /* ---------------- preparation ---------------- */
  const [intent, setIntent] = useState<Intent>("atteindre");
  const [immersion, setImmersion] = useState<Immersion>(config.defaultImmersion);
  const [goalKind, setGoalKind] = useState<"none" | "time" | "distance" | "beats">("none");
  const [goalValue, setGoalValue] = useState("");
  const [planCount, setPlanCount] = useState(config.plan.count ?? 0);
  const [recovery, setRecovery] = useState(false);
  const [project, setProject] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  // What this session may compare itself with comes from the shared core, and only from rows the server holds: a session
  // still waiting in the offline queue is not a reference yet.
  const ctx = useMemo(() => LivePrepare.context(sport, confirmed, { now: Date.now() }), [confirmed, sport]);
  // Exercises offered under the field: those of the latest sessions first (each one has its « last time » line), then the rest.
  const suggested = useMemo(() => [...new Set([...Object.values(ctx.reference?.exercises ?? {}).map((e) => e.name ?? ""), ...ctx.knownExercises.slice().reverse()].filter(Boolean))], [ctx]);
  const free = intent === "explorer"; // exploring carries no figure: neither goal nor plan nor comparison
  const prepState = useCallback((seed: string) => LiveEngine.create({
    sportId: sport, intent, immersion, seed, owner, recovery, project,
    baseline: ctx.baseline, echo: intent === "depasser" ? ctx.echo : null, reference: free ? null : ctx.reference,
    goal: free || goalKind === "none" ? null : { kind: goalKind, value: Number(goalValue.replace(",", ".")) || 0 },
    plan: planCount ? { count: planCount } : undefined, knownExercises: ctx.knownExercises,
  }), [sport, intent, immersion, owner, recovery, project, ctx, free, goalKind, goalValue, planCount]);
  const draftState = useMemo(() => prepState("prepare"), [prepState]);
  const preparable = useMemo(() => LiveEngine.preparable(draftState), [draftState]);
  // Keeps the same array when nothing was dropped: the missions are rebuilt at every change of the preparation.
  useEffect(() => setPicked((p) => (p.every((id) => preparable.some((m) => m.id === id)) ? p : p.filter((id) => preparable.some((m) => m.id === id)))), [preparable]);
  // The camp's snapshot is shared with the Camp screen (same query): it is only asked for while preparing, and the stake
  // still says what the session feeds when it is missing (offline, guest).
  const world = useLiveWorld(!state || state.status === "ready");
  const stake = useMemo(() => LiveWorld.stake(sport, world.data ?? null), [sport, world.data]);

  const starting = useRef(false);
  const [isStarting, setIsStarting] = useState(false);
  async function start() {
    if (starting.current) return;
    starting.current = true;
    setIsStarting(true);
    try {
      await startPreparedSession();
    } finally {
      starting.current = false;
      setIsStarting(false);
    }
  }

  async function startPreparedSession() {
    const s0 = prepState(uuid());
    if (config.data.gps) {
      const perm = await ensureLocationPermission(() => ask(PERMISSION_COPY.location.title, PERMISSION_COPY.location.message, { confirmLabel: PERMISSION_COPY.location.confirmLabel }));
      if (perm === "ok") {
        try {
          const other = await getActiveOwner();
          if (other && other !== owner) { await recorder.reconcile(other); await recorder.pause(other); }
          await setActiveOwner(owner);
          cells.current = await knownCells(owner);
          setRec(await recorder.start(owner, sport));
        } catch (e) {
          toast({ kind: "warn", title: t("live.session.gpsUnavailable"), message: (e as Error).message === "ALREADY_RECORDING" ? t("live.session.gpsAlready") : t("live.session.gpsFallback") });
        }
      } else toast({ kind: "warn", title: t("live.session.noGps"), message: t("live.session.noGpsMessage") });
    }
    const r = LiveEngine.step(s0, { type: "start", missions: picked }, Date.now());
    stateRef.current = r.state;
    setState(r.state);
    handle(r.out, r.state);
    persist(r.state, true);
    haptic("success");
  }

  const changing = useRef(false);
  const [isChanging, setIsChanging] = useState(false);
  async function changeSession(action: "toggle" | "finish") {
    const current = stateRef.current;
    if (!current || changing.current || current.status === "ended") return;
    changing.current = true;
    setIsChanging(true);
    try {
      if (action === "finish") {
        if (rec && rec.status !== "ended") setRec(await recorder.finish(owner));
        send({ type: "end" });
        clearLiveNotification();
      } else if (current.status === "active") {
        if (rec?.status === "recording") setRec(await recorder.pause(owner));
        send({ type: "pause" });
      } else {
        if (rec?.status === "paused") setRec(await recorder.resume(owner));
        send({ type: "resume" });
      }
    } catch {
      toast({ kind: "warn", title: t("live.session.gpsNoConfirm"), message: t("live.session.gpsNoConfirmMessage") });
    } finally {
      changing.current = false;
      setIsChanging(false);
    }
  }

  /* ---------------- report and hand-off to the session form ---------------- */
  const [rpe, setRpe] = useState<number | null>(null);
  const [report, setReport] = useState<Record<string, string>>({});
  const reportMissions = useMemo(() => (state ? config.missions.filter((m) => m.verify === "report" && state.missions.active.includes(m.id)) : []), [config, state]);
  const declaredMissions = useMemo(() => (state ? config.missions.filter((m) => m.check.metric === "declared" && state.missions.active.includes(m.id)) : []), [config, state]);
  const reportFields = useMemo(() => [...new Set(reportMissions.flatMap((m) => [m.check.field as string, m.check.requires as string | undefined, (m.check.per as { field?: string } | undefined)?.field].filter(Boolean) as string[]))], [reportMissions]);

  const keeping = useRef(false);
  const [isKeeping, setIsKeeping] = useState(false);
  async function keep() {
    if (keeping.current) return;
    keeping.current = true;
    setIsKeeping(true);
    try {
      await keepDraft();
    } catch {
      toast({ kind: "err", title: t("live.session.keepFailed"), message: t("live.session.keepFailedMessage") });
    } finally {
      keeping.current = false;
      setIsKeeping(false);
    }
  }

  async function keepDraft() {
    const s0 = stateRef.current;
    if (!s0) return;
    let s = s0;
    const now = Date.now();
    for (const [id, raw] of Object.entries(report)) {
      const v = Number(raw.replace(",", "."));
      if (raw !== "" && Number.isFinite(v)) s = LiveEngine.step(s, { type: "field", id: `r_${id}`, value: v }, now).state;
    }
    const ld = LiveEngine.toDraft({ ...s, ended: { ...(s.ended as object), rpe } } as LiveState);
    let draft: SessionDraft = freshDraft(sport);
    if (rec && rec.status === "ended") {
      const sum = recorder.summary(rec);
      draft = draftFromRecording(rec, sum);
      const pending = buildPending({ track: rec.track, sport: rec.sport, startedAt: sum.start ?? rec.startedAt, distanceKm: sum.distanceKm, activeSeconds: sum.activeSeconds, ascent: sum.ascent, id: `live-${rec.startedAt.toString(36)}` });
      if (pending) { await queueRoute(owner, pending); draft.gpsRouteId = pending.clientRouteId; }
      await rememberCells(owner, rec.track).catch(() => {});
    } else {
      draft.durH = ld.durationMin >= 60 ? String(Math.floor(ld.durationMin / 60)) : "";
      draft.durM = String(ld.durationMin % 60);
    }
    const extras: Record<string, unknown> = { ...(draft.extras || {}), ...ld.extras };
    for (const [id, raw] of Object.entries(report)) if (raw !== "") extras[id] = Number(raw.replace(",", "."));
    draft = {
      ...draft, rpe: rpe ?? draft.rpe, extras,
      exercises: ld.exercises?.length ? ld.exercises.map((e) => ({ name: e.name, variant: "", kind: config.voie === "corps" ? "bodyweight" : "weighted", sets: e.setRows.map((r) => ({ weight: r.load != null ? String(r.load) : "", reps: r.reps != null ? String(r.reps) : "", rir: r.rir != null ? String(r.rir) : "", seconds: "" })) })) : draft.exercises,
      live: LiveEngine.journal(s),
    };
    // A GPS recording of another sport may be pinned as the draft: then nothing of this live session is released (recording, live
    // journal) and the athlete is told what to do first.
    if (!(await saveDraft(owner, draft, { release: true }))) {
      await ask(t("live.session.pinnedTitle"), t("live.session.pinnedMessage"), { confirmLabel: t("live.session.pinnedOk") });
      return;
    }
    if (rec) { await recorder.discard(owner); await setActiveOwner(null, owner); flushRoutes(owner, (r) => routeSave(owner, r), (id, event) => routeLink(owner, id, event)).catch(() => {}); }
    await saveLive(owner, null);
    navigation.replace("SessionForm", { sport });
  }

  async function abandon() {
    if (!(await ask(t("live.session.abandonTitle"), t("live.session.abandonMessage"), { confirmLabel: t("live.session.abandonConfirm") }))) return;
    if (rec) { await recorder.discard(owner); await setActiveOwner(null, owner); }
    await saveLive(owner, null);
    clearLiveNotification();
    navigation.goBack();
  }

  /* ---------------- render ---------------- */
  if (!state || state.status === "ready") {
    const goalChoices = [{ value: "none" as const, label: t("live.session.goalNone") }, { value: "time" as const, label: t("live.session.goalTime") },
      ...(config.data.gps ? [{ value: "distance" as const, label: t("live.session.goalDistance") }] : []), { value: "beats" as const, label: capital(LiveText.beat(config.beat, true)) }];
    const immersions = (Object.keys(LiveVoies.IMMERSION) as Immersion[]).filter((k) => LiveVoies.IMMERSION[k].level <= config.maxImmersion);
    return (
      <Screen footer={<Button label={t("live.session.start")} loading={isStarting} icon="play" onPress={() => void start()} testID="live-start" />}>
        <View style={{ gap: 4 }}>
          <T variant="eyebrow" tone="accent">{LiveText.voie(config.voie, "name", config.voieName)}</T>
          <T variant="h1">{Sports.label(sport)}</T>
          <T tone="muted">{LiveText.signature(config)}</T>
        </View>
        <Section title={t("live.session.intent")}>
          <View style={{ gap: space.s2 }}>
            {(Object.keys(LiveVoies.INTENTS) as Intent[]).map((k) => (
              <Card key={k} tone={intent === k ? "accent" : "default"} onPress={() => { setIntent(k); if (k === "explorer") setGoalKind("none"); }} accessibilityLabel={`${LiveText.intent(k, "label")}. ${LiveText.intent(k, "promise")}`}>
                <T variant="bodyStrong">{LiveText.intent(k, "label")}</T>
                <T variant="small" tone="muted">{LiveText.intent(k, "promise")}</T>
              </Card>
            ))}
          </View>
          <IntentPreview intent={intent} draft={draftState} config={config} basis={ctx.basis} />
        </Section>
        {free ? null : (
          <Section title={t("live.session.goalTitle")}>
            <Segmented options={goalChoices} value={goalKind} onChange={setGoalKind} accessibilityLabel={t("live.session.goalKindA11y")} />
            {goalKind !== "none" ? <Field label={goalKind === "time" ? t("live.session.goalTime") : goalKind === "distance" ? t("live.session.goalDistance") : capital(LiveText.beat(config.beat, true))} value={goalValue} onChangeText={setGoalValue} keyboardType="decimal-pad" suffix={goalKind === "time" ? t("live.session.unitMin") : goalKind === "distance" ? "km" : undefined} testID="live-goal" /> : <T variant="small" tone="muted">{config.plan.count ? t("live.session.noGoalPlan") : t("live.session.noGoalFree")}</T>}
          </Section>
        )}
        {!free && config.plan.count ? (
          <Section title={t("live.session.plan", { n: planCount, beat: LiveText.beat(config.beat, planCount > 1) })}>
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <Button small kind="secondary" icon="minus" label={t("live.session.less")} onPress={() => setPlanCount(Math.max(1, planCount - 1))} style={{ flex: 1 }} />
              <Button small kind="secondary" icon="plus" label={t("live.session.more")} onPress={() => setPlanCount(Math.min(60, planCount + 1))} style={{ flex: 1 }} />
            </View>
            {config.plan.workS ? <T variant="small" tone="muted">{t("live.session.bell", { work: clock(config.plan.workS), rest: clock(config.plan.restS ?? 0) })}</T> : null}
          </Section>
        ) : null}
        <Section title={t("live.session.immersion")}>
          <Segmented options={immersions.map((k) => ({ value: k, label: LiveText.immersion(k, "label") }))} value={immersion} onChange={setImmersion} accessibilityLabel={t("live.session.immersionA11y")} />
          <T variant="small" tone="muted">{LiveText.immersion(immersion, "hint")}</T>
          {config.maxImmersion < 3 ? <T variant="small" tone="muted">{t("live.session.safety", { label: LiveText.safety(config.safety, "label", config.safetyLabel), why: LiveText.safety(config.safety, "why", config.safetyWhy) })}</T> : null}
        </Section>
        <Section title={config.offerMode === "before" ? t("live.session.missionsBefore") : t("live.session.missionsOptional")}>
          <T variant="small" tone="muted">{config.offerMode === "before" ? t("live.session.missionsBeforeHint") : t("live.session.missionsOptionalHint")}</T>
          <View style={{ gap: space.s2 }}>
            {preparable.slice(0, 8).map((m) => {
              const on = picked.includes(m.id);
              return (
                <Card key={m.id} tone={on ? "accent" : "flat"} onPress={() => setPicked(on ? picked.filter((x) => x !== m.id) : picked.length < 2 ? [...picked, m.id] : picked)} accessibilityLabel={on ? t("live.session.missionPickedA11y", { label: m.label, text: m.text }) : `${m.label}. ${m.text}`}>
                  <T variant="bodyStrong">{m.label}</T>
                  <T variant="small" tone="muted">{m.text}</T>
                  {m.safetyNote ? <T variant="caption" tone="faint">{m.safetyNote}</T> : null}
                </Card>
              );
            })}
          </View>
        </Section>
        <ToggleRow label={t("live.session.recovery")} hint={t("live.session.recoveryHint")} value={recovery} onChange={setRecovery} />
        {config.voie === "paroi" ? <ToggleRow label={t("live.session.project")} hint={t("live.session.projectHint")} value={project} onChange={setProject} /> : null}
        <Section title={t("live.session.stake")}>
          <View style={{ gap: space.s1 }} testID="live-stake">
            {stake.lines.map((l) => <T key={l} variant="small" tone="default">• {l}</T>)}
          </View>
          <T variant="small" tone="muted">{t("live.session.stakeNote")}</T>
        </Section>
        <T variant="caption" tone="faint" testID="live-fallback">{LiveText.fallback(config.voie, config.fallback)}</T>
      </Screen>
    );
  }

  const v = LiveEngine.view(state, now);
  const Panel = PANELS[v.panel];
  if (state.status === "ended") {
    const done = state.missions.done.length;
    const recap = LiveEngine.recap(state);
    return (
      <Screen footer={<Button label={t("live.session.keep")} loading={isKeeping} icon="check" onPress={() => void keep()} testID="live-keep" />}>
        <View style={{ gap: 4 }}>
          <T variant="eyebrow" tone="accent">{t("live.session.ended", { voie: LiveText.voie(config.voie, "name", config.voieName) })}</T>
          <T variant="h1">{clock(v.activeS)}</T>
        </View>
        <Section title={t("live.session.recap")}>
          <View style={{ gap: space.s2 }} testID="live-recap">
            {recap.lines.map((l, i) => <T key={i} variant={i ? "small" : "body"} tone={i ? "muted" : "default"}>{liveLine(l).text}</T>)}
          </View>
        </Section>
        {/* A session without numbers (« Explorer ») is told by its story alone. */}
        {recap.numbers ? <T tone="muted" testID="live-figures">{t("live.session.figures", { n: v.beats, beat: beatLabelOf(v, config), count: done, events: (state.events as unknown[] | undefined)?.length ?? 0 })}</T> : null}
        <Section title={t("live.session.rpe")}>
          <RpeSelector value={rpe} onChange={setRpe} />
        </Section>
        {reportFields.length ? (
          <Section title={t("live.session.report")}>
            {reportFields.map((f) => <Field key={f} label={fieldLabel(config, f)} value={report[f] ?? ""} onChangeText={(x) => setReport({ ...report, [f]: x })} keyboardType="decimal-pad" testID={`live-report-${f}`} />)}
          </Section>
        ) : null}
        {declaredMissions.length ? (
          <Section title={t("live.session.declare")}>
            {declaredMissions.map((m) => <Card key={m.id} onPress={() => send({ type: "declare", id: m.id })} accessibilityLabel={t("live.session.declareA11y", { label: m.label })}><T variant="bodyStrong">{m.label}</T><T variant="small" tone="muted">{m.text}</T><T variant="caption" tone="accent">{t("live.session.declareTap")}</T></Card>)}
          </Section>
        ) : null}
        <T variant="small" tone="muted">{t("live.session.keepNote")}</T>
        <Button kind="ghost" label={t("live.session.abandon")} onPress={() => void abandon()} />
      </Screen>
    );
  }

  return (
    <Screen footer={
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <Button kind="secondary" icon={state.status === "active" ? "pause" : "play"} label={state.status === "active" ? t("live.session.pause") : t("live.session.resume")} disabled={isChanging} onPress={() => void changeSession("toggle")} style={{ flex: 1, minHeight: LIVE_CONTROL_MIN }} testID="live-pause" />
        <Button kind="primary" icon="stop" label={t("live.session.finish")} disabled={isChanging} onPress={() => void changeSession("finish")} style={{ flex: 1, minHeight: LIVE_CONTROL_MIN }} testID="live-finish" />
      </View>
    }>
      <Segmented options={[{ value: "sport", label: t("live.session.viewSport") }, { value: "aventure", label: t("live.session.viewAdventure") }]} value={view} onChange={(next) => {
        viewingAdventure.current = next === "aventure";
        setViewMode(next);
      }} accessibilityLabel={t("live.session.viewA11y")} />
      {interrupted ? (
        <Card tone="amber">
          <T variant="bodyStrong">{t("live.session.restored")}</T>
          <T variant="small" tone="muted">{t("live.session.restoredGap", { min: Math.round(interrupted.gapS / 60) })}</T>
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            <Button small kind="secondary" label={t("live.session.wasStopped")} onPress={() => { const s = LiveEngine.trimGap(state, interrupted.since, Date.now()); setState(s); persist(s, true); setInterrupted(null); }} style={{ flex: 1 }} />
            <Button small kind="secondary" label={t("live.session.kept")} onPress={() => setInterrupted(null)} style={{ flex: 1 }} />
          </View>
        </Card>
      ) : null}
      <View style={{ alignItems: "center", gap: 2 }}>
        <T variant="eyebrow" tone={state.status === "active" ? "accent" : "muted"}>{state.status === "active" ? Sports.label(sport) : t("live.session.paused")}</T>
        <T variant="display" accessibilityLabel={t("live.session.activeA11y", { time: clock(v.activeS) })}>{clock(v.activeS)}</T>
        {v.goal ? <View style={{ alignSelf: "stretch", gap: 4 }}><ProgressBar value={v.goal.ratio} accessibilityLabel={t("live.session.goalA11y")} /><T variant="caption" tone="muted" center>{t("live.session.goalPct", { pct: Math.round(v.goal.ratio * 100) })}</T></View> : null}
      </View>
      {rec && rec.status !== "ended" ? <LiveGpsTime rec={rec} now={now} /> : null}
      <View style={view === "aventure" ? { display: "none" } : undefined}
        importantForAccessibility={view === "aventure" ? "no-hide-descendants" : "auto"}>
        <Panel view={v} config={config} send={send} known={suggested} referenceFor={(name) => LiveEngine.referenceFor(state, name)} />
      </View>
      {view === "aventure" ? (
        <>
          <View style={{ gap: space.s3 }}>
            <LiveTrail lit={v.beats} planned={v.planCount} echo={v.echo?.beats ?? null} beatOne={LiveText.beat(config.beat, false)} beatMany={LiveText.beat(config.beat, true)} label={config.voieName} seed={config.sport} family={config.family} goalRatio={v.goal?.ratio ?? null} elanValue={v.elan.value} elanMax={v.elan.max} numbers={v.numbers} />
            {v.numbers ? (
              <View style={{ gap: 4 }}>
                <T variant="caption" tone="muted">{t("live.session.elan", { n: Math.round(v.elan.value), max: v.elan.max })}</T>
                <ProgressBar value={v.elan.value / v.elan.max} color={colors.cy2} />
              </View>
            ) : null}
            {/* The last event of the Voie, unless the companion box below already shows it, or it carries a figure in a session without numbers. */}
            {v.lastEvent && ((cue && state.level >= 1 && cue.text === v.lastEvent.text) || (!v.numbers && /\d/.test(v.lastEvent.text))) ? null
              : v.lastEvent ? <T variant="small" tone="muted">{v.lastEvent.text}</T> : <T variant="small" tone="faint">{LiveText.voie(config.voie, "tagline", config.tagline)}</T>}
          </View>
          <IntentBlock view={v} goalKind={state.goal?.kind ?? "beats"} config={config} />
          {/* The calm line between two efforts: plain text, not a live region, so it is never announced nor spoken. */}
          {v.interlude ? <T variant="small" tone="muted" center testID="live-interlude">{v.interlude.text}</T> : null}
          {cue && state.level >= 1 ? (
            <View style={{ padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2, borderLeftWidth: 3, borderLeftColor: colors.cy }} accessibilityLiveRegion="polite">
              <T variant="bodyStrong">{cue.text}</T>
              <T variant="caption" tone="faint">{t("live.session.why", { why: cue.why })}</T>
            </View>
          ) : null}
          {offer && v.tapsAllowed ? (
            <Card tone="accent">
              <T variant="eyebrow" tone="accent">{t("live.session.offer")}</T>
              <T variant="bodyStrong">{offer.label}</T>
              <T variant="small" tone="muted">{offer.text}</T>
              <View style={{ flexDirection: "row", gap: space.s2 }}>
                <Button small label={t("live.session.accept")} onPress={() => { send({ type: "accept", id: offer.id }); setOffer(null); }} style={{ flex: 1 }} testID="live-accept" />
                <Button small kind="ghost" label={t("live.session.decline")} onPress={() => { send({ type: "decline", id: offer.id }); setOffer(null); }} style={{ flex: 1 }} />
              </View>
            </Card>
          ) : null}
          {v.missions.active.map((m) => (
            <View key={m.id} style={{ padding: space.s3, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line2, gap: 2 }}>
              <T variant="caption" tone="accent">{t("live.session.missionActive")}</T>
              <T variant="bodyStrong">{m.label}</T>
              <T variant="small" tone="muted">{m.metric === "declared" ? t("live.session.missionDeclared") : m.metric === "report" ? t("live.session.missionReport") : m.target != null ? `${m.value ?? 0} / ${Math.ceil(m.target)}` : m.text}</T>
            </View>
          ))}
        </>
      ) : null}
      {v.tapsAllowed ? (
        <View style={{ gap: space.s2 }}>
          <T variant="caption" tone="muted">{t("live.session.feel")}</T>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
            {[3, 5, 7, 8, 9].map((x) => <Chip key={x} label={`${x}/10`} selected={state.feel === x} onPress={() => send({ type: "feel", value: x })} />)}
          </View>
        </View>
      ) : null}
    </Screen>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The engine's beat word for the count on screen (its own label in French). */
const beatLabelOf = (v: LiveView, config: LiveConfig) => (getLocale() === "fr" ? v.beatLabel : LiveText.beat(config.beat, v.beats > 1));
/** B1 § 6.1: the controls of a session in progress, 72 dp. */
export const LIVE_CONTROL_MIN = 72;

/** B2 (P1-5, R-6): for a GPS sport, where the time went and how precise the position is, read from the GPS recorder (the same
    engine as the outing screen). The LIVE engine itself only knows its active time: a session without GPS shows no breakdown. */
function LiveGpsTime({ rec, now: liveNow }: { rec: Recording; now: number }) {
  // The session clock stops ticking in pause; the pause itself keeps growing here, as on the outing screen.
  const [pausedNow, setPausedNow] = useState(Date.now());
  const paused = rec.status === "paused";
  useEffect(() => {
    if (!paused) return;
    setPausedNow(Date.now());
    const id = setInterval(() => setPausedNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [paused]);
  const now = paused ? Math.max(pausedNow, liveNow) : liveNow;
  const a = recorder.analysis(rec, now);
  const rows: [string, string, string][] = [
    ["moving", t("live.session.gpsMoving"), GpsSession.chrono(a.movingS)],
    ["stopped", t("live.session.gpsStopped"), GpsSession.chrono(a.stoppedS)],
    ["paused", t("live.session.gpsPaused"), GpsSession.chrono(a.pausedS + a.interruptedS)],
  ];
  return (
    <View style={block} testID="live-gps-time">
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.s2 }}>
        <T variant="caption" tone="muted" style={{ flex: 1 }}>{t("live.session.gpsTitle")}</T>
        {rec.status === "recording" ? <GpsSignalChip signal={GpsEngine.signal(rec.live, now)} /> : null}
      </View>
      <View style={{ flexDirection: "row", gap: space.s3 }}>
        {rows.map(([key, label, value]) => (
          <View key={key} style={{ flex: 1, minWidth: 0 }} accessible accessibilityRole="text" accessibilityLabel={t("live.space.figure", { label, value })} testID={`live-gps-${key}`}>
            <T variant="caption" tone="muted" numberOfLines={1}>{label}</T>
            <T variant="num" numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: 22 }}>{value}</T>
          </View>
        ))}
      </View>
    </View>
  );
}
const block = { padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2, gap: space.s2 } as const;
const strong = { fontFamily: fonts.textSemi } as const;

/** Preparation: what the chosen intent will concretely do in this session, for this sport, from this athlete's own journal. */
function IntentPreview({ intent, draft, config, basis }: { intent: Intent; draft: LiveState; config: LiveConfig; basis: string }) {
  const stages = intent === "atteindre" ? LiveEngine.stages(draft, 0) : null;
  const threshold = intent === "depasser" ? LiveEngine.thresholdOf(draft, 0) : null;
  return (
    <View style={block} testID={`live-preview-${intent}`}>
      <T variant="caption" tone="muted">{t("live.session.with", { intent: LiveText.intent(intent, "label") })}</T>
      <View style={{ gap: space.s1 }}>
        {LiveText.brings(intent).map((b) => <T key={b} variant="small" tone="default">• {b}</T>)}
      </View>
      {intent === "atteindre" ? (
        stages ? <T variant="small" tone="default"><T variant="small" tone="default" style={strong}>{t("live.session.stagesLabel")}</T>{stages.list.map((x) => LiveText.stage(x, draft.goal?.kind ?? "beats", config.beat)).join(" · ")}</T>
          : <T variant="small" tone="muted">{t("live.session.stagesNone")}</T>
      ) : threshold ? (
        <>
          <T variant="small" tone="default"><T variant="small" tone="default" style={strong}>{threshold.status === "open" ? t("live.session.thresholdLabel") : t("live.session.todayLabel")}</T>{liveLine(threshold.text).text}</T>
          {config.serene ? null : <T variant="small" tone="muted">{basis}</T>}
        </>
      ) : (
        <T variant="small" tone="muted">{config.curios.length ? t("live.session.nothingToSetCurios") : t("live.session.nothingToSet")}</T>
      )}
    </View>
  );
}

/** Live: the part of the adventure view that belongs to the intent — stages to tick, one threshold, or discoveries without a figure. */
function IntentBlock({ view, goalKind, config }: { view: LiveView; goalKind: "time" | "distance" | "beats"; config: LiveConfig }) {
  if (view.stages) {
    return (
      <View style={block} testID="live-intent-atteindre">
        <T variant="caption" tone="muted">{t("live.session.stagesOf", { n: view.stages.reached, of: view.stages.of })}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
          {view.stages.list.map((x) => (
            // A reached stage is said in words to a screen reader: the check mark and the colour only repeat it.
            <View key={x.index} accessible accessibilityLabel={t(x.reached ? "live.session.stageReachedA11y" : "live.session.stageNextA11y", { i: x.index, label: LiveText.stage(x, goalKind, config.beat) })} testID={`live-stage-${x.index}`}
              style={{ flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.r1, backgroundColor: x.reached ? colors.cySoft : colors.bg3 }}>
              {x.reached ? <Icon name="check" size={14} color={colors.cy} strokeWidth={2.4} /> : <T variant="caption" tone="faint">{x.index}</T>}
              <T variant="caption" tone={x.reached ? "default" : "muted"}>{LiveText.stage(x, goalKind, config.beat)}</T>
            </View>
          ))}
        </View>
      </View>
    );
  }
  if (view.threshold) {
    const th = view.threshold;
    return (
      <View style={block} testID="live-intent-depasser">
        <T variant="caption" tone={th.status === "done" ? "accent" : "muted"}>{th.status === "done" ? t("live.session.thresholdDone") : th.status === "aside" ? t("live.session.thresholdAside") : t("live.session.thresholdOne")}</T>
        <T variant="small" tone="default">{liveLine(th.text).text}</T>
      </View>
    );
  }
  if (view.discoveries) {
    return (
      <View style={block} testID="live-intent-explorer">
        <T variant="caption" tone="muted">{t("live.session.discoveries")}</T>
        {view.discoveries.length ? view.discoveries.map((d, i) => <T key={i} variant="small" tone="default">• {capital(d)}</T>)
          : <T variant="small" tone="muted">{t("live.session.discoveriesNone")}</T>}
      </View>
    );
  }
  return null;
}

function fieldLabel(config: ReturnType<typeof LiveVoies.resolve>, id: string) {
  // Labels come from the sport's own catalogue fields, the same as in the session form.
  const conf = Sports.conf(config.sport) as { extraFields?: { id: string; label?: string }[] } | null;
  return conf?.extraFields?.find((x) => x.id === id)?.label || id;
}
