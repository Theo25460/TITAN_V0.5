/* What a session in progress shows (L2, SEA-17): one figure that counts, four others at most, in the words of the sport. Read from the GPS
   engine and from the live engine as they are; nothing is computed on the side except the seconds between two laps. */
import { GpsText } from "../../components/GpsDashboard";
import { GpsEngine, GpsSession, type GpsAnalysis, type GpsCell, type GpsFieldKey } from "../../core";
import { LiveVoies, type LiveState, type LiveView } from "../../core/live";
import { formatNumber, getLocale, t } from "../../i18n";
import { beatWord, capital } from "../../lib/direct";
import { extraFields, type GpsPrefs } from "../../lib/gpsPrefs";
import type { Recording } from "../../lib/gpsRecorder";

export type Measure = { key: string; label: string; value: string; unit?: string; note?: string; testID: string };
export const chrono = (seconds: number) => GpsSession.chrono(seconds);
const figure = (n: number) => (getLocale() === "en" ? String(n) : String(n).replace(".", ","));

export function outingMeasures(rec: Recording, a: GpsAnalysis, prefs: GpsPrefs, now: number, running: boolean): { main: Measure; cells: Measure[] } {
  const lay = GpsSession.layout(rec.sport, null);
  const extra = extraFields(prefs, rec.sport);
  const leading = rec.back ?? rec.follow;
  const ctx = {
    speedMs: running ? GpsEngine.currentSpeed(rec.track.segs, now, rec.live) : null,
    altitudeM: running && rec.live && now - rec.live.t <= 20000 ? rec.live.alt ?? null : null,
    remainingM: leading?.state.joined ? leading.state.remainingM ?? null : null, now,
  };
  // Plain words under a figure (the engine's own labels are made for a table).
  const words: Partial<Record<GpsFieldKey, string>> = {
    avgMoving: lay.pace ? t("live.go.avgPace") : t("live.go.avgSpeed"), avgOverall: t("live.go.withStops"), moving: t("live.go.moving"), elapsed: t("live.go.totalTime"),
    stopped: t("live.go.stopped"), ascent: t("live.go.climb"), remaining: t("live.go.left"),
  };
  const cell = (k: GpsFieldKey): Measure => {
    const c: GpsCell = GpsText.cell(GpsSession.cell(k, a, ctx, lay.pace), lay.pace);
    return { key: k, label: words[k] ?? c.short, value: c.value, unit: c.unit || undefined, note: c.note ?? undefined, testID: `gps-cell-${k}` };
  };
  return {
    main: { ...cell("distance"), testID: "gps-main-distance" },
    // The duration is the one that will be saved: stops the athlete lets TITAN take out are not in it.
    cells: [{ key: "duration", label: t("live.go.duration"), value: chrono(a.effortS), testID: "gps-main-duration" }, ...[...extra.fixed, ...extra.picked].map(cell)],
  };
}

export function liveMeasures(state: LiveState, view: LiveView): { main: Measure; cells: Measure[] } {
  const config = LiveVoies.resolve(state.sport);
  const main: Measure = { key: "duration", label: t("live.go.duration"), value: chrono(view.activeS), testID: "live-time" };
  const count = (label: string, n: number, key: string): Measure => ({ key, label, value: String(n), testID: `live-${key}` });
  // The usual number of a sport is nobody's promise: only the number the athlete chose is shown.
  const planned = state.plan.count && state.plan.count !== config.plan.count ? state.plan.count : null;
  const done: Measure = { ...count(capital(beatWord(config.beat, true)), view.beats, "beats"), ...(planned ? { value: t("live.go.ofPlan", { n: view.beats, plan: planned }) } : {}) };
  const f = (id: string) => Number(view.fields[id] || 0);
  if (config.panel === "sets") return { main, cells: [{ ...done, label: t("live.go.sets") }] };
  if (config.panel === "wall") return { main, cells: [done, count(t("live.go.sent"), f("sends"), "sent")] };
  if (config.voie === "stade") {
    const marks = state.beats.filter((b) => b.kind === "attempt").map((b) => Number(b.data.mark) || 0).filter(Boolean);
    return { main, cells: [done, ...(marks.length ? [{ key: "best", label: t("live.log.mark"), value: figure(marks.at(-1)!), testID: "live-mark-last" }] : [])] };
  }
  if (config.voie === "joute") return { main, cells: [{ key: "points", label: t("live.go.points"), value: `${f("pointsWon")}–${f("pointsLost")}`, testID: "live-points-cell" }, { key: "games", label: capital(beatWord(config.beat, true)), value: `${f("gamesWon")}–${f("gamesLost")}`, testID: "live-games" }] };
  if (view.bell) return { main, cells: [
    { key: "round", label: capital(beatWord(config.beat, false)), value: t("live.go.ofPlan", { n: view.bell.round, plan: view.bell.of }), testID: "live-round" },
    { key: "bell", label: view.bell.phase === "rest" ? t("live.go.restLeft") : t("live.go.effortLeft"), value: chrono(view.bell.leftS), testID: "live-bell" },
  ] };
  if (config.panel === "log" || (config.panel === "flow" && config.voie !== "scene") || config.panel === "route") return { main, cells: [] };
  return { main, cells: [done] };
}

/** « Tour 3 : 1:32 » : the last lap, in seconds of effort. */
export function lastLap(state: LiveState): { n: number; seconds: number } | null {
  const laps = state.beats.filter((b) => b.kind === "lap");
  if (!laps.length) return null;
  return { n: laps.length, seconds: laps.at(-1)!.at - (laps.at(-2)?.at ?? 0) };
}

/** « Encore 15 min avant ton objectif » for a goal kept by the live engine (no GPS). */
export function goalLine(state: LiveState, view: LiveView): { text: string; ratio: number } | null {
  if (!view.goal || !state.goal) return null;
  const left = Math.max(0, view.goal.target - view.goal.value);
  const config = LiveVoies.resolve(state.sport);
  const text = view.goal.ratio >= 1 ? t("live.go.goalDone")
    : state.goal.kind === "time" ? t("live.go.goalMinutes", { time: GpsText.span(Math.max(60, Math.ceil(left) * 60)) })
    : state.goal.kind === "distance" ? t("live.go.goalKm", { km: formatNumber(left, 1) })
    : t("live.go.goalBeats", { n: `${Math.ceil(left)} ${beatWord(config.beat, left > 1)}` });
  return { text, ratio: view.goal.ratio };
}
