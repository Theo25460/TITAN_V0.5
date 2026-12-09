/* The sport view of a live session: one panel per kind of practice. Big targets (≥ 56 dp) because hands are sweaty and
   eyes are busy; nothing here asks for a tap while the safety class forbids it (the screen says why instead). */
import { useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Chip } from "../../components/Chip";
import { Field } from "../../components/Field";
import { Tap } from "../../components/Pressable";
import { T } from "../../components/Text";
import { Format, Sports } from "../../core";
import { LiveText, type LiveConfig, type LiveInput, type LiveView } from "../../core/live";
import { getLocale, getLocaleTag, t } from "../../i18n";
import { liveLine } from "../../lib/liveCompanion";
import { colors, radius, space } from "../../theme/tokens";

export type PanelProps = {
  view: LiveView; config: LiveConfig; send: (input: LiveInput) => void; known: string[];
  /** What the athlete did last time on an exercise (LiveEngine.referenceFor on the running session), or null. */
  referenceFor: (exercise: string) => { last: string; suggest: string | null } | null;
};

export const clock = (sec: number) => {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s).padStart(2, "0")}`;
};

function BigTap({ label, sub, onPress, tone = "default", testID, disabled }: { label: string; sub?: string; onPress: () => void; tone?: "default" | "accent" | "muted"; testID?: string; disabled?: boolean }) {
  const bg = tone === "accent" ? colors.cySoft : colors.bg2;
  const border = tone === "accent" ? colors.cyLine : colors.line2;
  return (
    <Tap onPress={disabled ? undefined : onPress} accessibilityRole="button" accessibilityLabel={sub ? `${label}, ${sub}` : label} accessibilityState={{ disabled: !!disabled }} testID={testID}
      style={{ flex: 1, minHeight: 72, borderRadius: radius.r3, backgroundColor: bg, borderWidth: 1, borderColor: border, padding: space.s3, justifyContent: "center", alignItems: "center", opacity: disabled ? 0.45 : 1 }}>
      <T variant="title" center>{label}</T>
      {sub ? <T variant="caption" tone="muted" center>{sub}</T> : null}
    </Tap>
  );
}

function Locked({ view }: { view: LiveView }) {
  if (view.tapsAllowed) return null;
  return <T variant="small" tone="muted" center>{t("live.panel.locked")}</T>;
}

/** Endurance with a route: distance, pace or speed, elevation; the trail does the rest. */
export function RoutePanel({ view, config }: PanelProps) {
  const km = view.gps.distanceM / 1000;
  const minutes = view.activeS / 60;
  const pace = km > 0.05 ? (Sports.paceMode(config.sport) === "pace" ? Format.pace(km, minutes) : `${decimal((km / Math.max(minutes, 0.1)) * 60, 1)} km/h`) : "–";
  return (
    <View style={{ flexDirection: "row", gap: space.s3 }}>
      <Metric label={t("live.panel.distance")} value={view.gps.available ? `${decimal(km, 2)} km` : t("live.panel.noGps")} />
      <Metric label={Sports.paceMode(config.sport) === "pace" ? t("live.panel.avgPace") : t("live.panel.avgSpeed")} value={view.gps.available ? pace : "–"} />
      <Metric label={t("live.panel.climb")} value={view.gps.elevationM ? `${Math.round(view.gps.elevationM)} m` : "–"} />
    </View>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flex: 1, padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2 }}>
      <T variant="caption" tone="muted">{label}</T>
      <T variant="num">{value}</T>
    </View>
  );
}

/** Strength and bodyweight: one tap per set, rest as the cooling ember. */
export function SetsPanel({ view, config, send, known, referenceFor }: PanelProps) {
  const [exercise, setExercise] = useState(known[0] || "");
  const [reps, setReps] = useState("8");
  const [load, setLoad] = useState("");
  const [rir, setRir] = useState<number | null>(2);
  const hold = config.voie === "corps";
  // A sport fact shown for every intent, read again at each keystroke so it follows the exercise being typed; the step
  // above it only exists when surpassing was chosen (the engine decides).
  const ref = referenceFor(exercise);
  // E4.1 (E4-10): the engine writes « 40 kg × 8 » / « 8 répétitions » in French; liveLine rebuilds it in the app language.
  const refLast = ref ? t("live.panel.refLast", { last: liveLine(ref.last).text }) : "";
  const refSuggest = ref?.suggest ? t("live.panel.refSuggest", { suggest: liveLine(ref.suggest).text }) : "";
  const log = () => {
    const data: Record<string, unknown> = { exercise: exercise.trim().slice(0, 40) || "Exercice", reps: Number(reps.replace(",", ".")) || 0 };
    if (load) data.load = Number(load.replace(",", ".")) || 0;
    if (rir !== null) data.rir = rir;
    send({ type: "beat", kind: "set", data });
  };
  return (
    <View style={{ gap: space.s3 }}>
      {view.restLeftS !== null ? (
        <View style={{ alignItems: "center", gap: space.s1 }}>
          <T variant="eyebrow" tone={view.restLeftS > 0 ? "muted" : "accent"}>{view.restLeftS > 0 ? t("live.panel.restCooling") : t("live.panel.restReady")}</T>
          <T variant="numLarge">{clock(view.restLeftS)}</T>
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            <Chip label="+15 s" onPress={() => send({ type: "rest_start", targetS: (view.restLeftS ?? 0) + 15 })} />
            <Chip label={t("live.panel.skip")} onPress={() => send({ type: "rest_start", targetS: 10 })} />
          </View>
        </View>
      ) : null}
      <View style={{ gap: space.s1 }}>
        <Field label={t("live.panel.exercise")} value={exercise} onChangeText={setExercise} placeholder={hold ? t("live.panel.exerciseBodyweight") : t("live.panel.exerciseWeighted")} accessibilityHint={ref ? `${refLast}${refSuggest ? ` ${refSuggest}` : ""}` : undefined} testID="live-exercise" />
        {ref ? <T variant="small" tone="muted" testID="live-ref">{refLast}</T> : null}
        {refSuggest ? <T variant="small" tone="default" testID="live-ref-suggest">{refSuggest}</T> : null}
      </View>
      {known.length ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>{known.slice(0, 6).map((k) => <Chip key={k} label={k} selected={k === exercise} onPress={() => setExercise(k)} />)}</View> : null}
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <View style={{ flex: 1 }}><Field compact label={hold ? t("live.panel.repsOrSeconds") : t("live.panel.reps")} value={reps} onChangeText={setReps} keyboardType="number-pad" /></View>
        {!hold ? <View style={{ flex: 1 }}><Field compact label={t("live.panel.load")} value={load} onChangeText={setLoad} keyboardType="decimal-pad" suffix="kg" placeholder="–" /></View> : null}
      </View>
      <T variant="caption" tone="muted">{t("live.panel.rir")}</T>
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        {[0, 1, 2, 3, 4].map((r) => <Chip key={r} label={r === 4 ? "4+" : String(r)} selected={rir === r} onPress={() => setRir(rir === r ? null : r)} />)}
      </View>
      <Button label={t("live.panel.logBeat", { beat: LiveText.beat(config.beat, false) })} icon="check" onPress={log} testID="live-log-set" />
      <T variant="caption" tone="faint" center>{view.planCount ? t("live.panel.beatsPlanned", { n: view.beats, beat: beatLabel(view, config), plan: view.planCount }) : t("live.panel.beats", { n: view.beats, beat: beatLabel(view, config) })}</T>
    </View>
  );
}

/** Climbing: between attempts only. */
export function WallPanel({ view, config, send }: PanelProps) {
  const [grade, setGrade] = useState("");
  const [project, setProject] = useState(false);
  const log = (result: "flash" | "send" | "fall") => send({ type: "beat", kind: "attempt", data: { result, grade: grade.trim().slice(0, 8), project } });
  return (
    <View style={{ gap: space.s3 }}>
      {view.restLeftS ? <T variant="small" tone="muted" center>{t("live.panel.restLeft", { time: clock(view.restLeftS) })}</T> : null}
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <View style={{ flex: 1 }}><Field compact label={t("live.panel.grade")} value={grade} onChangeText={setGrade} autoCapitalize="none" placeholder="6a, V3…" /></View>
        <View style={{ justifyContent: "flex-end" }}><Chip label={t("live.panel.project")} selected={project} onPress={() => setProject(!project)} /></View>
      </View>
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <BigTap label={t("live.panel.flash")} sub={t("live.panel.flashSub")} onPress={() => log("flash")} tone="accent" testID="live-flash" />
        <BigTap label={t("live.panel.send")} onPress={() => log("send")} testID="live-send" />
        <BigTap label={t("live.panel.fall")} sub={t("live.panel.fallSub")} onPress={() => log("fall")} testID="live-fall" />
      </View>
      <T variant="caption" tone="faint" center>{t("live.panel.wallTally", { n: view.beats, beat: beatLabel(view, config), sends: Number(view.fields.sends || 0), falls: Number(view.fields.falls || 0) })}</T>
    </View>
  );
}

/** Rackets (points and games), teams (periods), precision (score per unit). */
export function ScorePanel({ view, config, send }: PanelProps) {
  const [score, setScore] = useState("");
  if (config.voie === "escouade") {
    return (
      <View style={{ gap: space.s3 }}>
        <Locked view={view} />
        <BigTap label={t("live.panel.beatDone", { beat: capital(LiveText.beat(config.beat, false)) })} sub={view.planCount ? t("live.panel.ofPlan", { n: view.beats, plan: view.planCount }) : `${view.beats}`} onPress={() => send({ type: "beat", kind: "period" })} disabled={!view.tapsAllowed} testID="live-period" />
      </View>
    );
  }
  if (config.voie === "cible") {
    return (
      <View style={{ gap: space.s3 }}>
        <T variant="small" tone="muted" center>{t("live.panel.targetQuiet", { beat: LiveText.beat(config.beat, false) })}</T>
        <Field label={t("live.panel.targetScore", { beat: LiveText.beat(config.beat, false) })} value={score} onChangeText={setScore} keyboardType="decimal-pad" testID="live-end-score" />
        <Button label={t("live.panel.beatDone", { beat: capital(LiveText.beat(config.beat, false)) })} icon="target" onPress={() => { const s = Number(score.replace(",", ".")); send({ type: "beat", kind: "end", data: Number.isFinite(s) && score ? { score: s } : {} }); setScore(""); }} testID="live-end" />
        <T variant="caption" tone="faint" center>{t("live.panel.targetTally", { n: view.beats, beat: beatLabel(view, config), steady: Number(view.fields.steadyEnds || 0) })}</T>
      </View>
    );
  }
  const won = Number(view.fields.pointsWon || 0), lost = Number(view.fields.pointsLost || 0);
  return (
    <View style={{ gap: space.s3 }}>
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <BigTap label={t("live.panel.pointMine", { n: won })} onPress={() => send({ type: "beat", kind: "point", data: { won: true } })} tone="accent" testID="live-point-won" />
        <BigTap label={t("live.panel.pointTheirs", { n: lost })} onPress={() => send({ type: "beat", kind: "point", data: { won: false } })} testID="live-point-lost" />
      </View>
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <Button small kind="secondary" label={t("live.panel.beatWon", { beat: capital(LiveText.beat(config.beat, false)) })} onPress={() => send({ type: "beat", kind: "game", data: { won: true, trailing: lost > won } })} style={{ flex: 1 }} />
        <Button small kind="secondary" label={t("live.panel.beatLost", { beat: capital(LiveText.beat(config.beat, false)) })} onPress={() => send({ type: "beat", kind: "game", data: { won: false } })} style={{ flex: 1 }} />
      </View>
      <T variant="caption" tone="faint" center>{t("live.panel.scoreOptional", { beats: LiveText.beat(config.beat, true) })}</T>
    </View>
  );
}

/** Combat rounds and intervals: the bell counts for you. Track and field: attempts with full recovery. */
export function RoundsPanel({ view, config, send }: PanelProps) {
  const [mark, setMark] = useState("");
  if (config.voie === "stade") {
    return (
      <View style={{ gap: space.s3 }}>
        {view.restLeftS ? <T variant="small" tone="muted" center>{t("live.panel.stadeRest", { time: clock(view.restLeftS) })}</T> : null}
        <Field label={t("live.panel.mark")} value={mark} onChangeText={setMark} keyboardType="decimal-pad" placeholder={t("live.panel.markPlaceholder")} />
        <Button label={t("live.panel.attemptLogged")} icon="flag" onPress={() => { send({ type: "beat", kind: "attempt", data: mark ? { mark: Number(mark.replace(",", ".")) || 0 } : {} }); setMark(""); }} testID="live-attempt" />
      </View>
    );
  }
  const bell = view.bell;
  return (
    <View style={{ alignItems: "center", gap: space.s2 }}>
      {bell ? (
        <>
          <T variant="eyebrow" tone={bell.phase === "work" ? "accent" : "muted"}>{bell.phase === "work" ? t("live.panel.roundOf", { beat: capital(LiveText.beat(config.beat, false)), round: bell.round, of: bell.of }) : bell.phase === "rest" ? t("live.panel.bellRest") : t("live.panel.bellDone")}</T>
          <T variant="numLarge">{clock(bell.leftS)}</T>
        </>
      ) : <T tone="muted">{t("live.panel.noBell", { beats: LiveText.beat(config.beat, true) })}</T>}
      {config.voie === "dojo" ? <TechniqueNote send={send} /> : null}
    </View>
  );
}

function TechniqueNote({ send }: { send: PanelProps["send"] }) {
  const [note, setNote] = useState("");
  return (
    <View style={{ alignSelf: "stretch", flexDirection: "row", gap: space.s2, alignItems: "flex-end" }}>
      <View style={{ flex: 1 }}><Field compact label={t("live.panel.technique")} value={note} onChangeText={setNote} placeholder="Jab-cross, o-soto-gari…" /></View>
      <Button small kind="secondary" label={t("live.panel.note")} onPress={() => { if (note.trim()) send({ type: "field", id: "technique_note", value: note.trim().slice(0, 40) }); setNote(""); }} />
    </View>
  );
}

/** Mind-body (breath pacer) and stage practices (runs of a routine). */
export function FlowPanel({ view, config, send }: PanelProps) {
  if (config.voie === "scene") {
    return (
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <BigTap label={t("live.panel.routineClean")} sub={t("live.panel.routineCleanSub")} tone="accent" onPress={() => send({ type: "beat", kind: "routine", data: { clean: true } })} testID="live-routine-clean" />
        <BigTap label={t("live.panel.routineWorked")} sub={t("live.panel.routineWorkedSub")} onPress={() => send({ type: "beat", kind: "routine", data: { clean: false } })} testID="live-routine" />
      </View>
    );
  }
  const phase = view.activeS % 10 < 4 ? t("live.panel.inhale") : t("live.panel.exhale");
  return (
    <View style={{ alignItems: "center", gap: space.s2, paddingVertical: space.s4 }}>
      <T variant="h2" tone="accent">{phase}</T>
      <T variant="caption" tone="muted">{t("live.panel.breathGuide")}</T>
    </View>
  );
}

/** Practices where TITAN stays silent: the timer runs, everything is noted afterwards. */
export function LogPanel({ config }: PanelProps) {
  return (
    <View style={{ gap: space.s2, padding: space.s3, borderRadius: radius.r2, backgroundColor: colors.bg2 }}>
      <T variant="bodyStrong">{LiveText.safety(config.safety, "label", config.safetyLabel)}</T>
      <T variant="small" tone="muted">{LiveText.safety(config.safety, "why", config.safetyWhy)}</T>
      <T variant="small" tone="muted">{t("live.panel.logLater", { beats: LiveText.beat(config.beat, true) })}</T>
    </View>
  );
}

export function LegsPanel({ view, send }: PanelProps) {
  return <BigTap label={t("live.panel.nextLeg")} sub={t("live.panel.legN", { n: view.beats + 1 })} onPress={() => send({ type: "beat", kind: "leg" })} disabled={!view.tapsAllowed} testID="live-leg" />;
}

export const PANELS = { route: RoutePanel, sets: SetsPanel, wall: WallPanel, score: ScorePanel, rounds: RoundsPanel, flow: FlowPanel, log: LogPanel, legs: LegsPanel } as const;

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** The engine's beat word for the count on screen (its own label in French). */
const beatLabel = (view: LiveView, config: LiveConfig) => (getLocale() === "fr" ? view.beatLabel : LiveText.beat(config.beat, view.beats > 1));
/** « 2,35 » in French and German, « 2.35 » in English. */
const decimal = (v: number, digits: number) => (getLocale() === "fr" ? v.toFixed(digits).replace(".", ",") : new Intl.NumberFormat(getLocaleTag(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v));
