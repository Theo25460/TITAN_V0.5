/* « En direct » (L2, SEA-14 to SEA-20): one screen for every sport. The clock starts at « Démarrer », with the GPS when the sport and the
   phone allow it. One figure that counts, four others at most, three buttons, no word of the game before the end. Leaving the screen
   never stops the session: it goes on, and is found again from « Nouvelle séance ». */
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Linking, Platform, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { GpsFollowBanner, GpsGoalBanner, GpsStepBanner, gpsStateLine, GpsText, signalShort } from "../../components/GpsDashboard";
import { GpsLiveMap } from "../../components/GpsLiveMap";
import { GpsBackSheet, GpsGoalSheet, GpsMoreSheet, GpsPlaceSheet, GpsPlanSheet, GpsSettingsSheet } from "../../components/GpsSheets";
import { GpsBreakdown } from "../../components/GpsSummary";
import { Format, GpsEngine, GpsNav, GpsSession, Sports } from "../../core";
import { LiveEngine } from "../../core/live";
import { useOwner } from "../../data/auth";
import { useLogs } from "../../data/hooks";
import { useStructure } from "../../data/modeles";
import { t } from "../../i18n";
import { DEFAULT_DIRECT, usesGps, type DirectSettings } from "../../lib/direct";
import { loadEnd } from "../../lib/directEnd";
import { typed } from "../../lib/entry";
import { haptic } from "../../lib/haptics";
import { knownCells, newCellCount } from "../../lib/liveCells";
import { SpaceProvider } from "../../theme/space";
import { colors, layout, textStyles } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Progress, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { EffortControls, type SideAction } from "./Controls";
import { FinishScreen } from "./Finish";
import { useLog } from "./LogSheets";
import { chrono, goalLine, lastLap, liveMeasures, outingMeasures, type Measure } from "./measures";
import { useLive } from "./useLive";
import { useOuting, type Denied } from "./useOuting";

/** The width of a figure, in em: a digit is half an em, a point or a colon half of that. */
const widthOf = (text: string) => [...text].reduce((w, c) => w + (/\d/.test(c) ? 0.5 : /[:.,]/.test(c) ? 0.25 : 0.6), 0);
const MAX = 560;

/** What both doors lend to this screen. */
export type EffortNavigation = { replace: (name: string, params?: object) => void; navigate: (name: string, params?: object) => void; setParams: (params: object) => void; goBack: () => void; canGoBack: () => boolean };

export function EffortScreen({ navigation, sport: asked, start, follow, engine }: { navigation: EffortNavigation; sport: string; start?: DirectSettings; follow?: string; /** screens.live: the live engine counts too. */ engine: boolean }) {
  const owner = useOwner();
  const { confirmed } = useLogs();
  const live = useLive(owner, true);
  const outing = useOuting(owner, asked, follow ?? null);
  // A live session of another sport is not this one: each keeps its own place (the engine leads on its route, the outing on the other).
  const state = live.state && (engine || !outing.rec || live.state.sport === outing.rec.sport) && (engine || live.state.sport === (outing.rec?.sport ?? asked)) ? live.state : null;
  const sport = state?.sport ?? (engine && !outing.rec ? asked : outing.rec?.sport ?? asked);
  const rec = outing.rec && outing.rec.sport === sport ? outing.rec : null;
  const analysis = rec ? outing.analysis : null;
  const gps = usesGps(sport);
  const ready = live.loaded && (outing.ready || outing.readError);
  const under = !!state || !!rec;

  /* ---- « Démarrer » was just touched: once, and at once ---- */
  const wanted = useRef<DirectSettings | null>(start ?? null);
  const launched = useRef(false);
  const cells = useRef<Set<string> | null>(null);
  const launch = async () => {
    const settings = wanted.current ?? DEFAULT_DIRECT;
    // The clock first: the permission and the signal come while it already runs.
    if (engine && !live.stateRef.current) live.begin(asked, settings, confirmed);
    if (gps) {
      cells.current = await knownCells(owner).catch(() => null);
      await outing.start(settings);
    } else haptic("success");
  };
  useEffect(() => {
    if (!ready || outing.readError || launched.current) return;
    launched.current = true;
    if (under) return;
    if (start) {
      navigation.setParams({ start: undefined });
      void launch();
    } else navigation.replace("SessionForm", { sport: asked, mode: "live", ...(follow ? { follow } : {}) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, under]);

  // The engine receives the totals of the GPS, never a position.
  const { send } = live;
  useEffect(() => {
    if (!rec || !live.stateRef.current || live.stateRef.current.status === "ended") return;
    const a = outing.analysis;
    if (a) send({ type: "gps", distanceM: a.distanceM, elevationM: a.ascentM ?? 0, newPlaces: cells.current ? newCellCount(cells.current, rec.track) : undefined });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rec, send]);
  // The system stopped the GPS: the clock stops with it, and the time without a position is not counted.
  const { cutGap } = live;
  const cut = rec?.status === "paused" && rec.interrupted;
  useEffect(() => {
    if (!cut || live.stateRef.current?.status !== "active") return;
    cutGap();
    send({ type: "pause" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cut, state?.status]);

  /* ---- pause, stop ---- */
  const running = state ? state.status === "active" : outing.live;
  const pause = async () => {
    if (rec?.status === "recording" && !(await outing.pause())) return false;
    if (live.stateRef.current?.status === "active") send({ type: "pause" });
    return true;
  };
  const resume = async () => {
    if (rec?.status === "paused" && !(await outing.resume())) return false;
    if (live.stateRef.current?.status === "paused") send({ type: "resume" });
    return true;
  };
  const [ending, setEnding] = useState(false);
  const identity = state ? state.seed : rec ? `gps-${rec.startedAt}` : null;
  // Closed on « Terminer »: what was written there is found again.
  const looked = useRef<string | null>(null);
  useEffect(() => {
    if (!ready || !identity || looked.current === identity) return;
    looked.current = identity;
    void loadEnd(owner, identity).then((kept) => { if (kept) setEnding(true); }).catch(() => {});
  }, [ready, identity, owner]);
  const stop = async () => { if (await pause()) setEnding(true); };
  const structured = useStructure();

  const view = useMemo(() => (state ? LiveEngine.view(state, live.now) : null), [state, live.now]);
  const log = useLog(state, view, send);
  const insets = useSafeAreaInsets();
  const { width: window, height, fontScale } = useWindowDimensions();
  const room = Math.min(window, MAX) - 2 * layout.margin;
  const [detail, setDetail] = useState(false);

  const page = (children: ReactNode, id: string) => <SpaceProvider space="seance"><View style={[styles.root, { paddingTop: insets.top }]} testID={id}>{children}</View></SpaceProvider>;

  if (outing.readError && !state) return page(
    <View style={styles.alone}><Txt tone="error" accessibilityRole="alert">{t("live.rec.readError")}</Txt><Button kind="secondary" label={t("live.rec.retry")} onPress={outing.retryRead} testID="gps-retry" /></View>, "effort");
  if (!under) return page(outing.denied && !engine ? (
    <View style={styles.alone}>
      <DeniedText denied={outing.denied} />
      <Button session label={t("live.rec.retry")} loading={outing.busy} onPress={() => launch()} testID="gps-start-again" />
      <Button kind="text" label={t("live.go.manual")} onPress={() => navigation.replace("SessionForm", { sport: asked, mode: "done" })} testID="gps-manual" />
    </View>
  ) : null, "effort");

  if (ending || state?.status === "ended" || (!state && rec?.status === "ended"))
    return <FinishScreen navigation={navigation} owner={owner} of={identity!} sport={sport} live={live} state={state} outing={outing} rec={rec} analysis={analysis} onResume={state?.status === "ended" || rec?.status === "ended" ? undefined : async () => { if (await resume()) setEnding(false); }} />;

  /* ---- the figures ---- */
  const signal = rec ? GpsEngine.signal(rec.live, outing.now) : null;
  const line = rec && analysis && signal ? gpsStateLine(rec.status, analysis, signal) : null;
  const { main, cells: small } = rec && analysis ? outingMeasures(rec, analysis, outing.prefs, outing.now, running) : liveMeasures(state!, view!);
  const leading = rec?.back ?? rec?.follow ?? null;
  const map = !!rec && (!!leading || outing.prefs.view !== "dash");
  const missingRoute = !!rec?.follow && outing.followed?.id === rec.follow.id && !outing.followed.route;
  const step = rec?.plan && analysis ? GpsSession.runPlan(rec.plan.steps, rec.plan.cursor, analysis) : null;
  const goal = rec?.goal && analysis ? GpsText.goalProgress(rec.goal, analysis, { now: outing.now, eta: (d) => GpsNav.eta(d, analysis), backM: rec.back?.state.joined ? rec.back.state.remainingM ?? null : analysis.distanceM }) : null;
  const own = state && view && !rec ? goalLine(state, view) : null;
  const lap = state ? lastLap(state) : null;
  const resting = view?.restLeftS ? view.restLeftS : null;
  const lastSet = state?.beats.filter((b) => b.kind === "set").at(-1)?.data;
  const breathing = state && view && view.panel === "flow" && view.voie !== "scene" && running;
  const status = !running ? { text: t("live.go.statePaused"), said: t("live.go.statePaused"), tone: colors.tx }
    : line?.kind === "stopped" && signal!.state !== "weak" ? { text: t("live.go.stateStopped", { time: chrono(((analysis!.timeline.at(-1)!.to) - (analysis!.timeline.at(-1)!.from)) / 1000) }), said: line.text, tone: colors.tx, quiet: true }
    : signal ? { text: signal.state === "good" ? t("live.go.gpsGood") : signalShort(signal), said: GpsText.signal(signal), tone: signal.state === "good" ? colors.tx2 : signal.state === "lost" ? colors.err : colors.warn }
    : gps && state ? { text: t("live.go.noGps"), said: t("live.go.noGps"), tone: colors.tx2 } : null;
  const action: SideAction | null = step && !step.finished ? { label: t("live.go.step"), icon: "flag", onPress: () => void outing.skipStep(), disabled: outing.busy || !running, testID: "gps-step-skip", accessibilityLabel: t("live.gps.plan.skip") } : log.action;

  return page(
    <>
      <View style={styles.head}>
        <Sport icon={Sports.iconOf(sport)} family={Sports.familyOf(sport)} />
        <Txt as="row" style={{ flex: 1 }} numberOfLines={fontScale > 1.3 ? 2 : 1}>{Sports.label(sport)}</Txt>
        {status ? <Txt as="secondary" color={status.tone} accessibilityLabel={status.said} accessibilityLiveRegion={status.quiet ? "none" : "polite"} style={styles.state} testID="gps-state">{status.text}</Txt> : null}
        {rec ? <IconButton icon="more" label={t("live.go.more")} onPress={() => outing.setSheet("more")} testID="gps-more" /> : null}
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={[styles.body, !map && height > 640 && { paddingTop: Math.round(height * 0.08) }]} testID="effort-measures">
        {map && rec && analysis ? (
          <View style={{ height: Math.max(180, Math.round(height * 0.32)) }} testID="gps-view-map">
            <GpsLiveMap mode="live" segs={rec.track.segs} planned={rec.back ? outing.backWay?.route.segs ?? null : outing.followed?.route?.segs ?? null} position={running ? rec.live : null}
              moving={line?.kind === "moving"} places={outing.places} sport={rec.sport} basemap={outing.basemap}
              accessibilityLabel={`${t("live.rec.mapA11y", { km: GpsText.km(analysis.distanceM) })}${rec.back ? t("live.rec.mapA11yBack") : outing.followed?.route ? t("live.rec.mapA11yRoute") : ""}${outing.places.length ? t("live.rec.mapA11yPlaces", { count: outing.places.length }) : ""}`} />
          </View>
        ) : null}
        <Main measure={main} room={room} small={map} />
        <View style={styles.grid}>{(map ? small.slice(0, 2) : small).map((c) => <Cell key={c.key} measure={c} room={room / 2 - 8} />)}</View>
        <View style={{ gap: 12 }}>
          {resting !== null ? (
            <View style={styles.rest} testID="live-rest">
              <Txt as="row" style={{ flex: 1 }} accessibilityLiveRegion="none">{`${t("live.go.rest")} ${chrono(resting)}`}</Txt>
              <Button kind="text" label="−15 s" accessibilityLabel={t("entry.sets.restLess")} onPress={() => send({ type: "rest_start", targetS: Math.max(1, resting - 15) })} testID="live-rest-less" />
              <Button kind="text" label="+15 s" accessibilityLabel={t("entry.sets.restMore")} onPress={() => send({ type: "rest_start", targetS: resting + 15 })} testID="live-rest-more" />
            </View>
          ) : null}
          {rec?.back && analysis ? <GpsFollowBanner mode="back" name="" state={rec.back.state} analysis={analysis} /> : rec?.follow && analysis ? <GpsFollowBanner mode="route" name={rec.follow.name} state={rec.follow.state} analysis={analysis} missing={missingRoute} /> : null}
          {step ? <GpsStepBanner view={step} /> : null}
          {goal ? <GpsGoalBanner view={goal} /> : null}
          {own ? <View style={{ gap: 8 }} testID="live-goal"><Progress tone="space" value={own.ratio} max={1} label={t("live.go.goalA11y", { pct: Math.round(own.ratio * 100) })} /><Txt as="secondary">{own.text}</Txt></View> : null}
          {breathing ? <Txt as="section" testID="live-breath">{view!.activeS % 10 < 4 ? t("live.go.inhale") : t("live.go.exhale")}</Txt> : null}
          {lastSet ? <Txt as="secondary" testID="live-last-set">{`${String(lastSet.exercise)}, ${setText(lastSet)}`}</Txt> : null}
          {lap ? <Txt as="secondary" testID="live-last-lap">{t("live.go.lastLap", { n: lap.n, time: chrono(lap.seconds) })}</Txt> : null}
          {live.said && live.now - live.said.at < 20000 ? <Txt as="row" accessibilityLiveRegion="polite" testID="live-said">{live.said.text}</Txt> : null}
          {live.gap && !cut ? (
            <View style={{ gap: 4 }} testID="live-gap">
              <Txt accessibilityRole="alert">{t("live.go.gapTitle", { time: GpsText.span(live.gap.gapS) })}</Txt>
              <View style={{ flexDirection: "row", flexWrap: "wrap" }}><Button kind="text" label={t("live.go.gapCut")} onPress={live.cutGap} testID="live-gap-cut" /><Button kind="text" label={t("live.go.gapKeep")} onPress={live.keepGap} testID="live-gap-keep" />
                {structured && live.gap.since ? <Button kind="text" label={t("modeles.terminerA", { heure: Format.time(new Date(live.gap.since)) })} onPress={() => { live.cutGap(); void stop(); }} testID="live-gap-end" /> : null}</View>
            </View>
          ) : null}
          {cut ? <Txt tone="attention" accessibilityRole="alert" testID="gps-interrupted">{t("live.go.interrupted")}</Txt> : null}
          {gps && state && !rec && !outing.busy ? <Txt as="secondary" testID="live-no-gps">{t("live.go.noGpsLine")}</Txt> : null}
          {rec && outing.denied ? <DeniedText denied={outing.denied} /> : null}
          {view && !view.tapsAllowed && view.panel === "log" ? <Txt as="secondary">{t("live.go.quiet")}</Txt> : null}
          {outing.noNotice ? <Txt as="secondary" tone="attention" accessibilityRole="alert" testID="gps-no-notification">{t("live.go.noNotice")}</Txt> : null}
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: insets.bottom + 12 }]}>
        <EffortControls running={running} busy={outing.busy} onStop={() => void stop()} onToggle={() => void (running ? pause() : resume())} action={action} />
      </View>
      {log.sheet}
      {rec && analysis ? (
        <>
          <GpsMoreSheet visible={outing.sheet === "more"} onClose={() => outing.setSheet(null)} onPick={outing.setSheet} backOn={!!rec.back} map={map} mapForced={!!leading} onMap={(on) => outing.changePrefs({ view: on ? "map" : "dash" })} onDetail={() => { outing.setSheet(null); setDetail(true); }} />
          <GpsBackSheet visible={outing.sheet === "back"} onClose={() => outing.setSheet(null)} rec={rec} analysis={analysis} onToggle={(on) => void outing.toggleBack(on)} busy={outing.busy} />
          <GpsPlaceSheet visible={outing.sheet === "place"} onClose={() => outing.setSheet(null)} position={outing.position} onAdd={(name, kind) => void outing.addPoint(name, kind)} busy={outing.busy} />
          <GpsGoalSheet visible={outing.sheet === "goal"} onClose={() => outing.setSheet(null)} goal={rec.goal} onChange={outing.changeGoal} planned={outing.planned} />
          <GpsPlanSheet visible={outing.sheet === "plan"} onClose={() => outing.setSheet(null)} form={outing.planForm} onForm={outing.setPlanForm} onApply={outing.changePlan} onRemove={() => outing.changePlan(null)}
            current={rec.plan ? { steps: rec.plan.steps, position: `${Math.min(rec.plan.cursor.index + 1, rec.plan.steps.length)}/${rec.plan.steps.length}` } : null} />
          <GpsSettingsSheet visible={outing.sheet === "settings"} onClose={() => outing.setSheet(null)} sport={rec.sport} prefs={outing.prefs} onPrefs={outing.changePrefs} basemap={outing.basemap} onBasemap={outing.changeBasemap} voice={outing.voice} onVoice={outing.changeVoice} />
          <LocalSheet visible={detail} onClose={() => setDetail(false)} title={t("live.end.detail")}><GpsBreakdown analysis={analysis} sport={rec.sport} /></LocalSheet>
        </>
      ) : null}
    </>, "effort");
}

/** « 60 kg × 8 », « 12 » */
const setText = (d: Record<string, unknown>) => `${Number(d.load) ? `${typed(d.load)} kg × ` : ""}${Number(d.reps) || 0}`;

const said = (m: Measure) => {
  const value = m.value === "–" ? t("live.gps.cellNone") : `${m.value}${m.unit ? ` ${m.unit}` : ""}`;
  return m.note ? t("live.gps.cellA11yNote", { label: m.label, value, note: m.note }) : t("live.gps.cellA11y", { label: m.label, value });
};

/** The figure that counts, 104 high while it fits, then 72, then 44, its size beside a map: never cut, whatever the size of the text. */
function Main({ measure: m, room, small }: { measure: Measure; room: number; small: boolean }) {
  const em = (as: "figureGiant" | "figureHuge" | "figureBig") => widthOf(m.value) * textStyles[as].fontSize + (m.unit ? 8 + m.unit.length * 0.62 * textStyles[as === "figureBig" ? "section" : "screen"].fontSize : 0);
  const as = small ? "figureBig" : em("figureGiant") <= room ? "figureGiant" : em("figureHuge") <= room ? "figureHuge" : "figureBig";
  // Without a position the time is alone: it takes the width, up to half as large again, and nothing grows it further.
  const wide = !small && !m.unit ? Math.min(textStyles.figureGiant.fontSize * 1.5, Math.floor((room / widthOf(m.value)) * 0.86)) : 0; // 0.86: a digit is a little wider than half an em
  const scale = wide ? 1 : Math.max(1, Math.min(1.3, room / em(as)));
  return (
    <View accessible accessibilityRole="text" accessibilityLabel={said(m)} testID={m.testID}>
      <Txt as={as} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={scale} style={wide ? { fontSize: wide, lineHeight: wide } : undefined}>
        {m.value}{m.unit ? <Txt as={as === "figureBig" ? "section" : "screen"} accessibilityRole="text" maxFontSizeMultiplier={scale}>{`\u00a0${m.unit}`}</Txt> : null}
      </Txt>
    </View>
  );
}

function Cell({ measure: m, room }: { measure: Measure; room: number }) {
  const wide = widthOf(m.value) * textStyles.figureMid.fontSize + (m.unit ? 6 + m.unit.length * 0.62 * textStyles.secondary.fontSize : 0);
  const scale = Math.max(0.7, Math.min(1.3, room / wide));
  return (
    <View style={styles.cell} accessible accessibilityRole="text" accessibilityLabel={said(m)} testID={m.testID}>
      <Txt as="figureMid" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={scale}>{m.value}{m.unit ? <Txt as="secondary" maxFontSizeMultiplier={scale}>{`\u00a0${m.unit}`}</Txt> : null}</Txt>
      <Txt as="secondary" numberOfLines={2} maxFontSizeMultiplier={1.6}>{m.label}</Txt>
    </View>
  );
}

function DeniedText({ denied }: { denied: Denied }) {
  const ios = Platform.OS === "ios";
  return (
    <View style={{ gap: 8 }} testID="gps-denied">
      <Txt as="row" accessibilityRole="alert">{denied === "unavailable" ? t("live.rec.locOff") : denied === "blocked" ? t("live.rec.permBlocked") : t("live.rec.permNeeded")}</Txt>
      <Txt as="secondary">{denied === "unavailable" ? t(ios ? "live.rec.locOffTextIos" : "live.rec.locOffText") : denied === "blocked" ? t(ios ? "live.rec.permBlockedTextIos" : "live.rec.permBlockedText") : t("live.rec.permNeededText")}</Txt>
      {denied === "blocked" ? <Button kind="secondary" label={t("live.rec.openSettings")} onPress={() => void Linking.openSettings()} testID="gps-open-settings" /> : null}
    </View>
  );
}

const inside = { width: "100%", maxWidth: MAX, alignSelf: "center" } as const;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  alone: { ...inside, flex: 1, justifyContent: "center", padding: layout.margin, gap: 16 },
  head: { ...inside, flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56, paddingLeft: layout.margin, paddingRight: 8 },
  state: { flexShrink: 1, textAlign: "right", paddingRight: 12 },
  body: { ...inside, flexGrow: 1, paddingHorizontal: layout.margin, paddingBottom: 16, gap: 24 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 20 },
  cell: { width: "50%", gap: 2, paddingRight: 8 },
  rest: { flexDirection: "row", alignItems: "center", gap: 8 },
  foot: { ...inside, paddingHorizontal: layout.margin, paddingTop: 12 },
});
