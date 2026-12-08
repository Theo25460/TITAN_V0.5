/* V1.7.7 — the bilan of a GPS outing, before it becomes a session: where the time went (moving, stopped, paused, without a
   position), the two averages, the climb with where it comes from, the kilometre splits, the stops, what was refused and why,
   the structured session and the goal when there were any, and how every figure is computed. All of it is the shared engine's
   reading (core/web/gps-engine.js): the same sentences and thresholds as the website. */
import { useState } from "react";
import { Platform, StyleSheet, View } from "react-native";
import { GpsEngine, GpsNav, GpsSession, type GpsAnalysis, type GpsGoal, type GpsTimeKind } from "../core";
import { formatNumber, getLocale, t } from "../i18n";
import type { Recording } from "../lib/gpsRecorder";
import { colors, radius, space, TOUCH } from "../theme/tokens";
import { Card } from "./Card";
import { GpsFigure, GpsText } from "./GpsDashboard";
import { GpsLiveMap, type MapPlace } from "./GpsLiveMap";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";

/* Bar colours: cyan is movement, greys fade with how little happened, amber is the time nothing is known about. */
const TINT: Record<GpsTimeKind, string> = { moving: colors.cy, stopped: colors.tx2, paused: colors.tx3, interrupted: colors.line3, missing: colors.am };
// i18n-dynamic: "live.sum.kind."
// i18n-dynamic: "live.sum.why."
// i18n-dynamic: "live.sum.family."
const KIND = (k: GpsTimeKind) => ({ label: t(`live.sum.kind.${k}`), tint: TINT[k] });
const ORDER: GpsTimeKind[] = ["moving", "stopped", "paused", "interrupted", "missing"];
const WHY_IDS = ["accuracy", "speed", "order", "invalid", "full"] as const;
const WHY = (k: (typeof WHY_IDS)[number]) => t(`live.sum.why.${k}`);
const comma = (x: number, d = 1) => (getLocale() === "en" ? x.toFixed(d) : x.toFixed(d).replace(".", ","));
const fr = () => getLocale() === "fr";
const int = (v: number) => (fr() ? String(v) : formatNumber(v));

/** The engine's « how it is computed », French as the engine writes it; English and German rebuilt from the same figures. */
function explain(a: GpsAnalysis): string[] {
  if (fr()) return GpsEngine.explain(a);
  const p = a.params, c = GpsText.clock;
  const kmh = String(Math.round(p.stopSpeedMs * 36) / 10);
  return [
    t("live.sum.explain.total", { time: c(a.elapsedS) }),
    t("live.sum.explain.moving", { moving: c(a.movingS), stopped: c(a.stoppedS), radius: p.stopRadiusM, speed: getLocale() === "en" ? kmh : kmh.replace(".", ","), delay: p.stopDelayS, family: t(`live.sum.family.${a.family}`) }),
    a.pausedS + a.interruptedS ? (a.interruptedS ? t("live.sum.explain.pausedInterrupted", { time: c(a.pausedS + a.interruptedS), interrupted: c(a.interruptedS) }) : t("live.sum.explain.paused", { time: c(a.pausedS + a.interruptedS) })) : null,
    a.missingS ? (a.gapDistanceM ? t("live.sum.explain.missingGap", { time: c(a.missingS), km: comma(Math.round(a.gapDistanceM / 100) / 10, Math.round(a.gapDistanceM / 100) % 10 ? 1 : 0) }) : t("live.sum.explain.missing", { time: c(a.missingS) })) : null,
    a.autoPause ? t("live.sum.explain.autoPause") : t("live.sum.explain.noAutoPause"),
    a.altitude.reliable ? t("live.sum.explain.altitude") : t("live.sum.explain.altitudeUnreliable"),
  ].filter((x): x is string => !!x);
}

/** The timeline as at most `max` slices of equal duration (the kind that fills most of each), so an outing with hundreds of stops
    still draws as one bar. Shorter timelines are drawn as they are, each period with its real share. */
export function timeSlices(a: GpsAnalysis, max = 96): { kind: GpsTimeKind; share: number }[] {
  const total = a.ms.elapsed;
  if (!(total > 0) || a.start === null) return [];
  if (a.timeline.length <= max) return a.timeline.map((p) => ({ kind: p.kind, share: (p.to - p.from) / total }));
  const out: { kind: GpsTimeKind; share: number }[] = [];
  let i = 0;
  for (let k = 0; k < max; k++) {
    const from = a.start + (total * k) / max, to = a.start + (total * (k + 1)) / max;
    const sum: Partial<Record<GpsTimeKind, number>> = {};
    while (i < a.timeline.length && a.timeline[i]!.to <= from) i++;
    for (let j = i; j < a.timeline.length && a.timeline[j]!.from < to; j++) {
      const p = a.timeline[j]!;
      sum[p.kind] = (sum[p.kind] ?? 0) + Math.max(0, Math.min(p.to, to) - Math.max(p.from, from));
    }
    const best = ORDER.reduce<GpsTimeKind | null>((b, kind) => ((sum[kind] ?? 0) > (b ? sum[b] ?? 0 : 0) ? kind : b), null);
    if (best) out.push({ kind: best, share: 1 / max });
  }
  return out;
}

/** Where the time of the outing went, as one bar and its legend. The pieces add up to the total, to the second. */
export function GpsTimeBar({ analysis: a }: { analysis: GpsAnalysis }) {
  const slices = timeSlices(a);
  const parts = ORDER.map((kind) => ({ kind, seconds: Math.round(a.ms[kind] / 1000) })).filter((p) => p.seconds > 0);
  if (!slices.length) return null;
  return (
    <View style={{ gap: space.s2 }} testID="gps-timebar">
      <View style={styles.bar} accessible accessibilityRole="image" accessibilityLabel={t("live.sum.timeA11y", { parts: parts.map((p) => `${KIND(p.kind).label} ${GpsText.clock(p.seconds)}`).join(", ") })}>
        {slices.map((s, i) => <View key={i} style={{ flexGrow: Math.max(s.share, 0.002) * 1000, flexBasis: 0, backgroundColor: TINT[s.kind] }} />)}
      </View>
      <View style={styles.legend}>
        {parts.map((p) => (
          <View key={p.kind} style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: TINT[p.kind] }]} />
            <T variant="caption" tone="muted">{KIND(p.kind).label} {GpsText.clock(p.seconds)}</T>
          </View>
        ))}
      </View>
    </View>
  );
}

function Row({ label, value, note, testID }: { label: string; value: string; note?: string | null; testID?: string }) {
  return (
    <View style={styles.row} accessible accessibilityRole="text" accessibilityLabel={note ? t("live.gps.cellA11yNote", { label, value, note }) : t("live.gps.cellA11y", { label, value })} testID={testID}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <T tone="muted">{label}</T>
        {note ? <T variant="caption" tone="faint">{note}</T> : null}
      </View>
      <T variant="num" style={{ fontSize: 22 }}>{value}</T>
    </View>
  );
}

const speedOf = (a: GpsAnalysis, key: "avgMoving" | "avgOverall", pace: boolean) => {
  const c = GpsText.cell(GpsSession.cell(key, a, null, pace), pace);
  return c.value === "–" ? "–" : `${c.value} ${c.unit}`;
};

/** The breakdown of the time and the averages. Used while paused (« so far ») and in the bilan. */
export function GpsBreakdown({ analysis: a, sport, title }: { analysis: GpsAnalysis; sport: string; title?: string }) {
  const pace = GpsSession.layout(sport).pace;
  const off = a.pausedS + a.interruptedS;
  return (
    <Card testID="gps-breakdown">
      {title ? <T variant="h3">{title}</T> : null}
      <Row label={t("live.gps.field.elapsed")} value={GpsSession.chrono(a.elapsedS)} note={t("live.sum.elapsedNote")} testID="gps-row-elapsed" />
      <Row label={t("live.gps.field.moving")} value={GpsSession.chrono(a.movingS)} testID="gps-row-moving" />
      <Row label={t("live.gps.field.stopped")} value={GpsSession.chrono(a.stoppedS)} note={a.stops.length ? t("live.sum.stops", { count: a.stops.length, longest: GpsText.clock(Math.max(...a.stops.map((s) => s.seconds))) }) : null} testID="gps-row-stopped" />
      <Row label={t("live.sum.kind.paused")} value={GpsSession.chrono(off)} note={a.interruptedS ? t(Platform.OS === "ios" ? "live.sum.interruptedIos" : "live.sum.interrupted", { time: GpsText.clock(a.interruptedS) }) : null} testID="gps-row-paused" />
      {a.missingS > 0 ? <Row label={t("live.sum.kind.missing")} value={GpsSession.chrono(a.missingS)} note={t("live.sum.missingNote")} testID="gps-row-missing" /> : null}
      <Row label={pace ? t("live.sum.avgMovingPace") : t("live.gps.field.avgMoving")} value={speedOf(a, "avgMoving", pace)} testID="gps-row-avg-moving" />
      <Row label={pace ? t("live.sum.avgOverallPace") : t("live.gps.field.avgOverall")} value={speedOf(a, "avgOverall", pace)} note={t("live.sum.avgOverallNote")} testID="gps-row-avg-overall" />
    </Card>
  );
}

function goalResult(goal: GpsGoal, a: GpsAnalysis): string | null {
  if (goal.kind === "return") return t((a.end ?? 0) <= goal.at ? "live.sum.returnKept" : "live.sum.returnMissed", { at: GpsText.hhmm(goal.at), end: GpsText.hhmm(a.end ?? goal.at) });
  const view = GpsText.goalProgress(goal, a, { now: a.end ?? undefined });
  if (!view) return null;
  // The engine's line starts a sentence (« Reste 2,1 km »); after the colon French lowers it. German keeps its nouns capitalised.
  const line = getLocale() === "de" ? view.line : view.line.charAt(0).toLowerCase() + view.line.slice(1);
  return view.reached ? t("live.sum.goalReached", { title: view.title }) : t("live.sum.goalLine", { title: view.title, line: fr() ? view.line.toLowerCase() : line });
}

/** Everything the athlete reads before « Enregistrer la séance ». */
export function GpsSummary({ rec, analysis: a, basemap, places }: { rec: Recording; analysis: GpsAnalysis; basemap: boolean; places: MapPlace[] }) {
  const [how, setHow] = useState(false);
  const lay = GpsSession.layout(rec.sport);
  const plan = rec.plan ? GpsSession.planSummary(rec.plan.steps, rec.plan.cursor) : null;
  const goal = rec.goal ? goalResult(rec.goal, a) : null;
  const refused = ([...WHY_IDS] as (keyof typeof a.why)[]).filter((k) => a.why[k] > 0);
  const route = GpsNav.fromFixes(rec.track.segs);
  return (
    <>
      {route ? (
        <GpsLiveMap mode="overview" height={220} segs={rec.track.segs} places={places} sport={rec.sport} basemap={basemap} accessibilityLabel={rec.track.segs.filter((s) => s.length).length > 1 ? t("live.sum.mapA11ySegs", { km: GpsText.km(a.distanceM), n: rec.track.segs.filter((s) => s.length).length }) : t("live.sum.mapA11y", { km: GpsText.km(a.distanceM) })} />
      ) : (
        <Card tone="flat"><T tone="muted">{t("live.sum.noTrace")}</T></Card>
      )}
      <View style={{ flexDirection: "row", gap: space.s4 }}>
        <GpsFigure cell={GpsText.cell(GpsSession.cell("distance", a, null, lay.pace), lay.pace)} size={56} />
        <GpsFigure cell={GpsText.cell(GpsSession.cell("moving", a, null, lay.pace), lay.pace)} size={56} />
      </View>
      <GpsTimeBar analysis={a} />
      <GpsBreakdown analysis={a} sport={rec.sport} />
      <Card testID="gps-climb">
        {a.altitude.reliable ? (
          <>
            <Row label={t("live.gps.field.ascent")} value={`${a.ascentM} m`} />
            <Row label={t("live.sum.descent")} value={`${a.descentM} m`} />
            <T variant="caption" tone="faint">{t("live.sum.altitudeNote")}</T>
          </>
        ) : (
          <T tone="muted">{t("live.sum.explain.altitudeUnreliable")}</T>
        )}
      </Card>
      {a.splits.length >= 2 ? (
        <Card testID="gps-splits">
          <T variant="h3">{t("live.sum.splits")}</T>
          <T variant="caption" tone="faint">{t("live.sum.splitsNote")}</T>
          {a.splits.map((s) => {
            const ms = s.movingS > 0 ? s.distanceM / s.movingS : null, raw = GpsSession.speedText(ms, lay.pace), v = { ...raw, value: getLocale() === "en" ? raw.value.replace(",", ".") : raw.value };
            return (
              <View key={s.index} style={styles.split} accessible accessibilityRole="text" accessibilityLabel={t(s.distanceM >= 1000 ? "live.sum.splitA11yKm" : "live.sum.splitA11yLast", { i: s.index, m: s.distanceM, time: GpsSession.chrono(s.movingS), speed: `${v.value} ${v.unit}` })}>
                <T tone="muted" style={{ width: 64 }}>{s.distanceM >= 1000 ? `km ${s.index}` : `${s.distanceM} m`}</T>
                <T variant="num" style={{ flex: 1, fontSize: 20 }}>{GpsSession.chrono(s.movingS)}</T>
                <T tone="muted">{v.value} {v.unit}</T>
              </View>
            );
          })}
        </Card>
      ) : null}
      {plan && plan.total ? (
        <Card testID="gps-plan-summary">
          <T variant="h3">{t("live.sum.planTitle", { count: plan.total, done: plan.done })}</T>
          {plan.laps.map((l) => <T key={l.index} tone="muted">{GpsText.lap(l)}</T>)}
          {plan.missed.length ? <T variant="small" tone="faint">{t("live.sum.planMissed", { steps: plan.missed.map((label, i) => GpsText.stepLabel({ kind: GpsSession.planOf(rec.plan!.steps)[plan.done + i]?.kind ?? "free", label })).join(", ") })}</T> : null}
        </Card>
      ) : null}
      {goal ? <Card testID="gps-goal-result"><T variant="h3">{t("live.rec.goal")}</T><T tone="muted">{goal}</T></Card> : null}
      <Card testID="gps-quality">
        <T variant="h3">{t("live.sum.quality")}</T>
        <T tone="muted">{a.accuracyM !== null ? t("live.sum.pointsKeptAcc", { count: a.points, n: int(a.points), acc: a.accuracyM }) : t("live.sum.pointsKept", { count: a.points, n: int(a.points) })}</T>
        {refused.length ? refused.map((k) => <T key={k} variant="small" tone="muted">{t("live.sum.refusedWhy", { count: a.why[k], n: int(a.why[k]), why: WHY(k as (typeof WHY_IDS)[number]) })}</T>) : a.rejected ? <T variant="small" tone="muted">{t("live.sum.refused", { count: a.rejected, n: int(a.rejected) })}</T> : <T variant="small" tone="muted">{t("live.sum.refusedNone")}</T>}
        {a.gaps.slice(0, 6).map((g) => <T key={g.at} variant="small" tone="warn">{t("live.sum.gap", { time: GpsText.clock(g.seconds), at: comma(g.distanceM / 1000), km: comma(g.straightM / 1000, 2) })}</T>)}
        {a.gaps.length > 6 ? <T variant="small" tone="warn">{t("live.sum.moreGaps", { count: a.gaps.length - 6, km: comma(a.gapDistanceM / 1000, 2) })}</T> : null}
        {a.thinnedEveryMs ? <T variant="small" tone="muted">{t("live.sum.thinned", { s: Math.round(a.thinnedEveryMs / 1000) })}</T> : null}
      </Card>
      <View style={styles.how}>
        <Tap onPress={() => setHow((v) => !v)} accessibilityRole="button" accessibilityState={{ expanded: how }} accessibilityLabel={t("live.sum.how")} style={styles.howHead} testID="gps-how">
          <T variant="bodyStrong" style={{ flex: 1 }}>{t("live.sum.how")}</T>
          <Icon name={how ? "up" : "chevronDown"} size={18} color={colors.tx2} />
        </Tap>
        {how ? <View style={{ gap: space.s2, paddingBottom: space.s3 }}>{explain(a).map((line, i) => <T key={i} variant="small" tone="muted">{line}</T>)}</View> : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: "row", height: 14, borderRadius: radius.r1, overflow: "hidden", backgroundColor: colors.bg3 },
  legend: { flexDirection: "row", flexWrap: "wrap", columnGap: space.s3, rowGap: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  row: { flexDirection: "row", alignItems: "center", gap: space.s3, minHeight: 40, paddingVertical: 4 },
  split: { flexDirection: "row", alignItems: "center", gap: space.s2, minHeight: 32 },
  how: { backgroundColor: colors.bg2, borderRadius: radius.r3, paddingHorizontal: space.s4 },
  howHead: { flexDirection: "row", alignItems: "center", minHeight: TOUCH + 4 },
});
