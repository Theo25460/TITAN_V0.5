/* V1.7.7, L2 — the words of a live GPS outing: the figures of the engine in the app's language, the state of the signal, the line that
   says what the engine sees right now, and what guides the athlete (route followed, way back, goal, step). Everything shown here is
   read from the shared engine (core/web/gps-*.js); nothing is computed on the side, nothing is spoken. */
import { View } from "react-native";
import { GpsEngine, GpsNav, GpsSession, type GpsAnalysis, type GpsCell, type GpsGoal, type GpsGoalView, type GpsLap, type GpsPlanView, type GpsSignal, type GpsStep, type NavEta, type NavFollow } from "../core";
import { formatTime, getLocale, getLocaleTag, t } from "../i18n";
import { CATALOGS, type MessageKey } from "../i18n/messages";
import { Progress } from "../ui/Rows";
import { Txt } from "../ui/Txt";

/* C2 — the shared GPS modules (core/web/gps-*.js) write their words in French. French keeps their exact output; English and German
   rebuild the same sentence from the structure they return (kind, state, figures), with this app's own words. A fixed sentence of
   the engine is found again by its French text (live.gpsWeb.*); anything else stays as the engine wrote it. */
const fr = () => getLocale() === "fr";
const two = (n: number) => String(n).padStart(2, "0");
/** A figure of the engine (« 24,3 ») in the current language's decimal mark. */
const dec = (s: string) => (getLocale() === "en" ? s.replace(",", ".") : s);
const fixed = (v: number, digits: number) => (fr() ? v.toFixed(digits).replace(".", ",") : new Intl.NumberFormat(getLocaleTag(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v));
let webIndex: Map<string, MessageKey> | null = null;
// i18n-dynamic: "live.gpsWeb."
// i18n-dynamic: "live.gps.field."
// i18n-dynamic: "live.gps.short."
// i18n-dynamic: "live.gps.step."
// i18n-dynamic: "live.gps.cardinal."
/** A fixed sentence of the shared GPS modules, in the current language when it is known; unchanged otherwise. */
export function gpsWebLine(text: string): string;
export function gpsWebLine(text: string | null | undefined): string | null | undefined;
export function gpsWebLine(text: string | null | undefined) {
  if (!text || fr()) return text;
  if (!webIndex) {
    webIndex = new Map();
    for (const [k, v] of Object.entries(CATALOGS.fr)) if (k.startsWith("live.gpsWeb.") && typeof v === "string") webIndex.set(v, k as MessageKey);
  }
  const key = webIndex.get(text);
  return key ? t(key) : text;
}
const STEP_LABEL = /^(Effort|Récupération) (\d+\/\d+)$/;
const CARDINALS = ["nord", "nord-est", "est", "sud-est", "sud", "sud-ouest", "ouest", "nord-ouest"];
const CARDINAL_IDS = ["n", "ne", "e", "se", "s", "sw", "w", "nw"] as const;

/** The GPS words of the shared engine, in the current language (French: the engine's own text, byte for byte). */
export const GpsText = {
  km: (m: number) => dec(GpsSession.km(m)),
  span: (s: number) => {
    if (fr()) return GpsSession.span(s);
    const m = Math.max(0, Math.round(s / 60));
    return m >= 60 ? t("live.gps.spanHM", { h: Math.floor(m / 60), m: two(m % 60) }) : t("live.gps.spanM", { m });
  },
  hhmm: (at: number) => (fr() ? GpsSession.hhmm(at) : formatTime(at)),
  chrono: (s: number) => GpsSession.chrono(s),
  /** The engine's spoken-style duration (« 1 h 05 », « 12 min 30 », « 40 s »). */
  clock: (seconds: number) => {
    if (fr()) return GpsEngine.clock(seconds);
    const s = Math.max(0, Math.round(seconds)), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
    return h ? t("live.gps.spanHM", { h, m: two(m) }) : m ? (s % 60 ? t("live.gps.clockMS", { m, s: two(s % 60) }) : t("live.gps.spanM", { m })) : t("live.gps.clockS", { s });
  },
  cardinal: (word: string) => {
    const i = CARDINALS.indexOf(word);
    return fr() || i < 0 ? word : t(`live.gps.cardinal.${CARDINAL_IDS[i]}`);
  },
  /** The full name of a dashboard figure (the engine's own word in French). */
  fieldLabel: (k: keyof typeof GpsSession.FIELDS, pace: boolean) => {
    const paced = pace && (k === "speed" || k === "avgMoving" || k === "avgOverall");
    if (fr()) return paced ? (k === "speed" ? "Allure" : k === "avgMoving" ? "Allure moy. en mouvement" : "Allure moy. globale") : GpsSession.FIELDS[k].label;
    return t(paced ? `live.gps.field.${k as "speed" | "avgMoving" | "avgOverall"}Pace` : `live.gps.field.${k}`);
  },
  /** « 12–15 min », or « 1 h 40 à 2 h 05 » past 100 minutes. */
  range: (lowS: number, highS: number) => {
    const lo = Math.max(1, Math.round(lowS / 60)), hi = Math.max(lo, Math.round(highS / 60));
    return hi >= 100 ? t("live.gps.range", { lo: GpsText.span(lowS), hi: GpsText.span(highS) }) : lo === hi ? t("live.gps.rangeMin", { m: lo }) : t("live.gps.rangeMinMax", { lo, hi });
  },
  /** A cell of the engine with its label, short label, figure and note in the current language. */
  cell: (c: GpsCell, pace: boolean): GpsCell => {
    if (fr()) return c;
    const k = c.key as keyof typeof GpsSession.FIELDS;
    if (!GpsSession.FIELDS[k]) return c;
    const paced = pace && (k === "speed" || k === "avgMoving" || k === "avgOverall");
    return {
      ...c,
      label: t(paced ? `live.gps.field.${k as "speed" | "avgMoving" | "avgOverall"}Pace` : `live.gps.field.${k}`),
      short: t(paced ? `live.gps.short.${k as "speed" | "avgMoving" | "avgOverall"}Pace` : `live.gps.short.${k}`),
      value: k === "clock" ? c.value : dec(c.value),
      note: gpsWebLine(c.note) ?? undefined,
    };
  },
  /** The engine's full sentence for the signal. */
  signal: (s: GpsSignal) => {
    if (fr()) return s.label;
    if (s.state === "searching") return t("live.gps.signal.searching");
    if (s.state === "lost") return t("live.gps.signal.lost");
    if (s.state === "weak") return t("live.gps.signal.weak", { acc: s.accuracyM ?? "–" });
    if (s.state === "fair") return t("live.gps.signal.fair", { acc: s.accuracyM ?? "–" });
    return s.accuracyM === null ? t("live.gps.signal.good") : t("live.gps.signal.goodAcc", { acc: s.accuracyM });
  },
  /** A step's name: the engine's default words follow the language; a name typed by the athlete stays as typed. */
  stepLabel: (s: Pick<GpsStep, "kind" | "label">) => {
    if (fr()) return s.label;
    if (s.label === GpsSession.STEP_KINDS[s.kind]) return t(`live.gps.step.${s.kind}`);
    const m = STEP_LABEL.exec(s.label);
    if (m) return t(m[1] === "Effort" ? "live.gps.step.workN" : "live.gps.step.recoverN", { pos: m[2]! });
    return s.label;
  },
  describeStep: (s: GpsStep) => {
    if (fr()) return GpsSession.describeStep(s);
    const what = s.by === "time" ? GpsSession.chrono(s.value) : s.by === "distance" ? `${GpsText.km(s.value)} km` : t("live.gps.atSignal");
    return `${GpsText.stepLabel(s)}, ${what}`;
  },
  lap: (l: GpsLap & { text: string }) => {
    if (fr()) return l.text;
    const dit = { label: GpsText.stepLabel(l), time: GpsSession.chrono(l.seconds) };
    return [l.metres >= 50 ? t("live.gps.lapLineKm", { ...dit, km: GpsText.km(l.metres) }) : t("live.gps.lapLine", dit), l.manual ? t("live.gps.lapManual") : null].filter(Boolean).join(", ");
  },
  planned: (p: { label: string; goal: GpsGoal }) => (fr() || p.goal.kind !== "time" ? p.label : t("live.gps.plannedToday", { span: GpsText.span(p.goal.minutes * 60) })),
  /** Where the outing stands against its goal: the engine's reading, its sentences rebuilt from the same figures. */
  goalProgress: (goal: GpsGoal | null, a: GpsAnalysis, ctx: { now?: number; eta?: (distanceM: number) => NavEta | null; backM?: number | null }): GpsGoalView | null => {
    const v = GpsSession.goalProgress(goal, a, ctx);
    const g = GpsSession.goalOf(goal);
    if (!v || !g || fr()) return v;
    const S = GpsText.span;
    if (g.kind === "distance") {
      const left = Math.max(0, g.km * 1000 - a.distanceM), e = left > 0 && ctx.eta ? ctx.eta(left) : null;
      return { ...v, title: t("live.gps.goal.distanceTitle", { km: fixed(g.km, g.km % 1 ? 1 : 0) }),
        line: left <= 0 ? t("live.gps.goal.distanceDone") : t("live.gps.goal.distanceLeft", { km: GpsText.km(left) }),
        estimate: left <= 0 ? null : e ? t("live.gps.goal.estimate", { lo: S(e.lowS), hi: S(e.highS) }) : t("live.gps.goal.estimateLater"), note: e ? gpsWebLine(e.note) : null };
    }
    if (g.kind === "time") {
      const target = g.minutes * 60, left = Math.max(0, target - a.effortS);
      return { ...v, title: t("live.gps.goal.timeTitle", { span: S(target) }),
        line: left <= 0 ? t("live.gps.goal.timeDone") : t(a.autoPause ? "live.gps.goal.timeLeftMoving" : "live.gps.goal.timeLeftRecording", { span: S(left) }),
        note: a.autoPause ? t("live.gps.goal.timeNoteMoving") : t("live.gps.goal.timeNoteStops") };
    }
    const now = ctx.now || Date.now(), left = Math.round((g.at - now) / 1000), at = GpsText.hhmm(g.at);
    const back = Number.isFinite(ctx.backM) ? (ctx.backM as number) : null, e = back !== null && ctx.eta ? ctx.eta(back) : null;
    const base = { ...v, title: t("live.gps.goal.returnTitle", { time: at }) };
    if (left <= 0) return { ...base, line: t("live.gps.goal.returnPassed", { time: at }) };
    if (back === null || !e) return { ...base, line: t("live.gps.goal.returnLeft", { span: S(left), time: at }), estimate: back === null ? t("live.gps.goal.backUnknown") : t("live.gps.goal.backLater") };
    const margin = v.marginS ?? 0;
    return { ...base,
      line: v.status === "ok" ? t("live.gps.goal.returnOk", { span: S(margin / 2), time: GpsText.hhmm(now + (margin / 2) * 1000) }) : v.status === "tight" ? t("live.gps.goal.returnTight") : t("live.gps.goal.returnLate"),
      estimate: t("live.gps.goal.returnEstimate", { km: GpsText.km(back), lo: S(e.lowS), hi: S(e.highS) }),
      note: t("live.gps.goal.returnNote") };
  },
};

/** The words under a figure and on its chip, the same everywhere (the engine's own labels are made for a table). */
export function measureWord(k: keyof typeof GpsSession.FIELDS, pace: boolean): string {
  const plain: Partial<Record<typeof k, string>> = {
    avgMoving: t(pace ? "live.go.avgPace" : "live.go.avgSpeed"), avgOverall: t("live.go.withStops"), moving: t("live.go.moving"), elapsed: t("live.go.totalTime"),
    stopped: t("live.go.stopped"), ascent: t("live.go.climb"), remaining: t("live.go.left"),
  };
  return plain[k] ?? GpsText.fieldLabel(k, pace);
}

/** The state of the signal in a few words; a screen reader gets the engine's full sentence (GpsText.signal). */
export const signalShort = (s: GpsSignal) =>
  s.state === "searching" ? t("live.gps.chip.searching") : s.state === "lost" ? t("live.gps.chip.lost") : s.state === "weak" ? t("live.gps.chip.weak", { acc: s.accuracyM ?? "–" }) : s.state === "fair" ? t("live.gps.chip.fair", { acc: s.accuracyM ?? "–" }) : s.accuracyM === null ? "GPS" : `GPS ± ${s.accuracyM} m`;

export type GpsStateLine = { kind: "moving" | "stopped" | "paused" | "nosignal"; text: string };
/** What the engine sees right now. A stop is announced once it is a stop for the engine (the sport's own delay), never sooner:
    the same rule as the figures, so the line and the « à l’arrêt » time cannot disagree. */
export function gpsStateLine(status: "recording" | "paused" | "ended", a: GpsAnalysis, signal: GpsSignal): GpsStateLine {
  if (status !== "recording") return { kind: "paused", text: t("live.gps.state.paused") };
  const last = a.timeline[a.timeline.length - 1];
  if (signal.state === "searching" || signal.state === "lost" || last?.kind === "missing") return { kind: "nosignal", text: t("live.gps.state.noSignal") };
  const held = last && last.kind === "stopped" ? (last.to - last.from) / 1000 : 0;
  if (held >= a.params.stopDelayS) return { kind: "stopped", text: t("live.gps.state.stoppedFor", { time: GpsSession.chrono(held) }) };
  return { kind: "moving", text: t("live.gps.state.moving") };
}

const range = (e: NavEta) => GpsText.range(e.lowS, e.highS);

function Banner({ tone = "plain", title, line, note, testID, label }: { tone?: "plain" | "amber"; title: string; line?: string | null; note?: string | null; testID: string; label?: string }) {
  return (
    <View testID={testID} accessible accessibilityRole="text" accessibilityLabel={label ?? [title, line, note].filter(Boolean).join(". ")} accessibilityLiveRegion={tone === "amber" ? "polite" : "none"}>
      <Txt as="row" tone={tone === "amber" ? "attention" : undefined}>{title}</Txt>
      {line ? <Txt as="secondary">{line}</Txt> : null}
      {note ? <Txt as="secondary">{note}</Txt> : null}
    </View>
  );
}

/** Where the athlete stands on the line being followed: a route kept on the phone, or the way back by the same path.
    « Hors parcours » is the engine's verdict (beyond the sport's margin and twice the announced accuracy, for 10 s): GPS noise alone
    never shows it. The estimate is a range at the pace of this outing; it says what it ignores. */
export function GpsFollowBanner({ mode, name, state, analysis, missing = false }: { mode: "route" | "back"; name: string; state: NavFollow; analysis: GpsAnalysis; missing?: boolean }) {
  const head = mode === "back" ? t("live.gps.follow.back") : name || t("live.gps.follow.route");
  if (missing) return <Banner testID="gps-follow" title={head} line={t("live.gps.follow.missing")} />;
  if (state.offM === null || state.offM === undefined) return <Banner testID="gps-follow" title={head} line={t("live.gps.follow.waiting")} />;
  if (state.off)
    return <Banner testID="gps-follow" tone="amber" title={t("live.gps.follow.off", { m: state.offM })} line={mode === "back" ? t("live.gps.follow.offBack") : t("live.gps.follow.offRoute", { name: head })} />;
  if (!state.joined) return <Banner testID="gps-follow" title={head} line={state.offM < 1000 ? t("live.gps.follow.toM", { m: state.offM }) : t("live.gps.follow.toKm", { km: GpsText.km(state.offM) })} note={t("live.gps.follow.joinNote")} />;
  if (state.done) return <Banner testID="gps-follow" title={head} line={mode === "back" ? t("live.gps.follow.doneBack") : t("live.gps.follow.doneRoute")} />;
  const left = state.remainingM ?? 0, eta = GpsNav.eta(left, analysis);
  return (
    <Banner
      testID="gps-follow"
      title={head}
      line={eta ? t(mode === "back" ? "live.gps.follow.leftBackEta" : "live.gps.follow.leftRouteEta", { km: GpsText.km(left), range: range(eta) }) : t("live.gps.follow.left", { km: GpsText.km(left) })}
      note={eta ? gpsWebLine(eta.note) : t("live.gps.follow.etaLater")}
    />
  );
}

export function GpsGoalBanner({ view }: { view: GpsGoalView }) {
  const late = view.status === "late" || view.status === "tight";
  return (
    <View style={{ gap: 8 }}>
      {view.ratio !== null ? <Progress tone="space" value={view.ratio} max={1} label={t("live.gps.goalA11y", { pct: Math.round(view.ratio * 100) })} /> : null}
      <Banner testID="gps-goal" tone={late ? "amber" : "plain"} title={view.title} line={view.line} note={view.estimate} />
    </View>
  );
}

/** The current step of the session: what it is, what is left of it, what comes next. */
export function GpsStepBanner({ view }: { view: GpsPlanView }) {
  if (view.finished || !view.step) return <Banner testID="gps-step" title={t("live.gps.plan.done")} line={t("live.gps.plan.doneLine")} />;
  const amount = view.remaining ? `${dec(view.remaining.value)}${view.remaining.unit ? ` ${view.remaining.unit}` : ""}` : "";
  const left = view.remaining ? t(view.remaining.manual ? "live.gps.plan.since" : "live.gps.plan.left", { value: amount }) : "";
  return <Banner testID="gps-step" title={`${GpsText.stepLabel(view.step)}, ${left}`} line={view.next ? t("live.gps.plan.next", { step: GpsText.describeStep(view.next) }) : t("live.gps.plan.last")} />;
}
