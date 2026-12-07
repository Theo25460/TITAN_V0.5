/* V1.7.7 — the sheets of the GPS outing: the « Plus » menu, back to the start, a personal point, the goal, the structured session
   and the settings. Each one says what it does and what it cannot do: no computed road is promised where none is wired, a way
   back is the athlete's own trace walked backwards, an estimate is a range. Nothing here prescribes an intensity, nothing speaks. */
import { useEffect, useMemo, useState } from "react";
import { View } from "react-native";
import { GpsEngine, GpsNav, GpsSession, type GpsAnalysis, type GpsFieldKey, type GpsGoal, type GpsStep, type GpsStepInput } from "../core";
import { getLocale, t } from "../i18n";
import { fieldsFor, type GpsPrefs } from "../lib/gpsPrefs";
import { GpsText } from "./GpsDashboard";
import { backtrackOf, type Recording } from "../lib/gpsRecorder";
import { PLACE_KINDS, type PlaceKind } from "../lib/places";
import { tilesConfigured } from "../lib/tiles";
import { colors, radius, space } from "../theme/tokens";
import { Button } from "./Button";
import { Chip } from "./Chip";
import { Field } from "./Field";
import { ListRow } from "./ListRow";
import { Segmented } from "./Segmented";
import { Sheet } from "./Sheet";
import { T } from "./Text";
import { ToggleRow } from "./Toggle";

export type GpsSheetName = "more" | "back" | "place" | "goal" | "plan" | "settings";
type SheetProps = { visible: boolean; onClose: () => void };
const group = { backgroundColor: colors.bg3, borderRadius: radius.r3, overflow: "hidden" } as const;
const block = { backgroundColor: colors.bg3, borderRadius: radius.r3, padding: space.s4, gap: space.s2 } as const;
const num = (s: string) => {
  const n = Number(String(s).replace(",", ".").trim());
  return String(s).trim() !== "" && Number.isFinite(n) ? n : null;
};
const minutesRange = (lowS: number, highS: number) => GpsText.range(lowS, highS);

/* ---- Plus ---- */
export function GpsMoreSheet({ visible, onClose, onPick, backOn }: SheetProps & { onPick: (s: GpsSheetName) => void; backOn: boolean }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={t("live.rec.more")}>
      <View style={group}>
        <ListRow icon="flag" title={t("live.gps.follow.back")} subtitle={backOn ? t("live.sheet.backOn") : t("live.sheet.backOff")} onPress={() => onPick("back")} testID="gps-more-back" />
        <ListRow icon="pin" title={t("live.sheet.addPlace")} subtitle={t("live.sheet.addPlaceSub")} onPress={() => onPick("place")} testID="gps-more-place" />
        <ListRow icon="target" title={t("live.rec.goal")} subtitle={t("live.sheet.goalSub")} onPress={() => onPick("goal")} testID="gps-more-goal" />
        <ListRow icon="timer" title={t("live.rec.plan")} subtitle={t("live.sheet.planSub")} onPress={() => onPick("plan")} testID="gps-more-plan" />
        <ListRow icon="settings" title={t("live.rec.settings")} subtitle={t("live.sheet.settingsSub")} onPress={() => onPick("settings")} testID="gps-more-settings" last />
      </View>
    </Sheet>
  );
}

/* ---- Retour au départ ---- */
export function GpsBackSheet({ visible, onClose, rec, analysis, onToggle, busy }: SheetProps & { rec: Recording; analysis: GpsAnalysis; onToggle: (on: boolean) => void; busy: boolean }) {
  const last = rec.track.segs.at(-1)?.at(-1) ?? null;
  const points = rec.track.segs.reduce((n, s) => n + s.length, 0);
  // Computed when the sheet opens (and when the trace grew), not at every tick of the clock.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const way = useMemo(() => (visible && last ? backtrackOf(rec, last.t) : null), [visible, points, last?.t]);
  const first = rec.track.segs.find((s) => s.length)?.[0] ?? null;
  const here = rec.live && Number.isFinite(rec.live.lat) && Number.isFinite(rec.live.lon) && (rec.live.acc ?? 0) <= GpsEngine.MAX_ACCURACY_M ? { lat: rec.live.lat as number, lon: rec.live.lon as number } : last;
  const straight = first && here ? GpsNav.straight(here, first) : null;
  const eta = way ? GpsNav.eta(way.route.distanceM, analysis) : null;
  const on = !!rec.back;
  return (
    <Sheet visible={visible} onClose={onClose} title={t("live.gps.follow.back")}>
      <View style={block} testID="gps-back-same">
        <T variant="title">{t("live.sheet.sameWay")}</T>
        <T tone="muted">{t("live.sheet.sameWayText")}</T>
        {way ? (
          <>
            <T>{t("live.sheet.wayDistance", { km: GpsText.km(way.route.distanceM) })}</T>
            <T tone="muted">{eta ? t("live.sheet.wayEta", { range: minutesRange(eta.lowS, eta.highS) }) : t("live.sheet.wayEtaLater")}</T>
            {way.holes > 0 ? <T variant="small" tone="warn">{t("live.sheet.holes", { count: way.holes, km: GpsText.km(way.holesStraightM) })}</T> : null}
            <Button label={on ? t("live.sheet.backStop") : t("live.sheet.backFollow")} kind={on ? "secondary" : "primary"} icon={on ? "close" : "flag"} disabled={busy} onPress={() => onToggle(!on)} testID={on ? "gps-back-off" : "gps-back-on"} />
          </>
        ) : (
          <T tone="muted">{t("live.sheet.notEnough")}</T>
        )}
      </View>
      <View style={block} testID="gps-back-routed">
        <T variant="title">{t("live.sheet.routed")}</T>
        <T tone="muted">{t("live.sheet.routedText")}</T>
      </View>
      {straight ? <T tone="muted" testID="gps-back-straight">{t("live.sheet.straight", { distance: straight.distanceM < 1000 ? `${straight.distanceM} m` : `${GpsText.km(straight.distanceM)} km`, direction: GpsText.cardinal(straight.cardinal) })}</T> : <T tone="muted">{t("live.sheet.startUnknown")}</T>}
      <T variant="small" tone="faint">{t("live.sheet.indication")}</T>
    </Sheet>
  );
}

/* ---- Ajouter un point ---- */
export function GpsPlaceSheet({ visible, onClose, position, onAdd, busy }: SheetProps & { position: { lat: number; lon: number; acc: number | null } | null; onAdd: (name: string, kind: PlaceKind) => void; busy: boolean }) {
  const [name, setName] = useState("");
  const [kind, setKind] = useState<PlaceKind>("water");
  useEffect(() => {
    if (visible) { setName(""); setKind("water"); }
  }, [visible]);
  const clean = name.replace(/\s+/g, " ").trim();
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("live.sheet.addPlace")}
      footer={<Button label={t("live.sheet.addThis")} icon="pin" disabled={!clean || !position || busy} onPress={() => onAdd(clean, kind)} testID="gps-place-add" />}
    >
      {position ? (
        <T tone="muted">{position.acc !== null ? t("live.sheet.placeAtAcc", { acc: Math.round(position.acc) }) : t("live.sheet.placeAt")}</T>
      ) : (
        <T tone="warn" accessibilityRole="alert">{t("live.sheet.placeNoFix")}</T>
      )}
      <Field label={t("live.sheet.placeName")} value={name} onChangeText={setName} maxLength={60} placeholder={t("live.sheet.placeNameHint")} testID="gps-place-name" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }} accessibilityRole="radiogroup" accessibilityLabel={t("live.sheet.placeKind")}>
        {(Object.keys(PLACE_KINDS) as PlaceKind[]).map((k) => <Chip key={k} label={PLACE_KINDS[k]} selected={kind === k} onPress={() => setKind(k)} testID={`gps-place-kind-${k}`} />)}
      </View>
      <T variant="small" tone="faint">{t("live.sheet.placePrivate")}</T>
    </Sheet>
  );
}

/* ---- Objectif ---- */
type GoalKind = "none" | GpsGoal["kind"];
const two = (n: number) => String(n).padStart(2, "0");
/** The goal typed in the sheet, or the reason it cannot be used. « Être rentré pour » is today at that hour, or tomorrow when it has passed. */
export function goalFromInput(kind: GoalKind, v: { km: string; hours: string; minutes: string; hh: string; mm: string }, now = Date.now()): { goal: GpsGoal | null; error: string | null } {
  if (kind === "none") return { goal: null, error: null };
  if (kind === "distance") {
    const goal = GpsSession.goalOf({ kind, km: num(v.km) });
    return goal ? { goal, error: null } : { goal: null, error: t("live.sheet.errKm") };
  }
  if (kind === "time") {
    const goal = GpsSession.goalOf({ kind, minutes: (num(v.hours) ?? 0) * 60 + (num(v.minutes) ?? 0) });
    return goal ? { goal, error: null } : { goal: null, error: t("live.sheet.errTime") };
  }
  const h = num(v.hh), m = num(v.mm) ?? 0;
  if (h === null || !Number.isInteger(h) || h < 0 || h > 23 || !Number.isInteger(m) || m < 0 || m > 59) return { goal: null, error: t("live.sheet.errHour") };
  const at = new Date(now);
  at.setHours(h, m, 0, 0);
  if (at.getTime() <= now) at.setDate(at.getDate() + 1);
  return { goal: { kind: "return", at: at.getTime() }, error: null };
}

export function GpsGoalSheet({ visible, onClose, goal, onChange, planned }: SheetProps & { goal: GpsGoal | null; onChange: (g: GpsGoal | null) => void; planned?: { goal: GpsGoal; label: string } | null }) {
  const [kind, setKind] = useState<GoalKind>("none");
  const [v, setV] = useState({ km: "", hours: "", minutes: "", hh: "", mm: "" });
  const [tried, setTried] = useState(false);
  useEffect(() => {
    if (!visible) return;
    setTried(false);
    setKind(goal?.kind ?? "none");
    const at = goal?.kind === "return" ? new Date(goal.at) : null;
    setV({
      km: goal?.kind === "distance" ? (getLocale() === "en" ? String(goal.km) : String(goal.km).replace(".", ",")) : "",
      hours: goal?.kind === "time" && goal.minutes >= 60 ? String(Math.floor(goal.minutes / 60)) : "",
      minutes: goal?.kind === "time" ? String(goal.minutes % 60) : "",
      hh: at ? String(at.getHours()) : "",
      mm: at ? two(at.getMinutes()) : "",
    });
  }, [visible, goal]);
  const parsed = goalFromInput(kind, v);
  const apply = () => {
    setTried(true);
    if (parsed.error) return;
    onChange(parsed.goal);
    onClose();
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t("live.rec.goal")} footer={<Button label={kind === "none" ? t("live.sheet.goalNoneApply") : t("live.sheet.goalApply")} icon="check" onPress={apply} testID="gps-goal-apply" />}>
      <T tone="muted">{t("live.sheet.goalIntro")}</T>
      {planned ? (
        <View style={block}>
          <T variant="bodyStrong">{GpsText.planned(planned)}</T>
          <T variant="small" tone="muted">{t("live.sheet.plannedFrom")}</T>
          <Button small kind="secondary" label={t("live.sheet.plannedUse")} onPress={() => { onChange(planned.goal); onClose(); }} testID="gps-goal-planned" />
        </View>
      ) : null}
      <Segmented<GoalKind> accessibilityLabel={t("live.session.goalKindA11y")} value={kind} onChange={setKind} options={[{ value: "none", label: t("live.session.goalNone") }, { value: "distance", label: t("live.session.goalDistance") }, { value: "time", label: t("live.session.goalTime") }, { value: "return", label: t("live.sheet.goalReturn") }]} />
      {kind === "distance" ? <Field label={t("live.sheet.goalKm")} value={v.km} onChangeText={(km) => setV({ ...v, km })} keyboardType="decimal-pad" suffix="km" placeholder="20" testID="gps-goal-km" /> : null}
      {kind === "time" ? (
        <>
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            <Field compact label={t("live.sheet.hours")} value={v.hours} onChangeText={(hours) => setV({ ...v, hours })} keyboardType="number-pad" suffix={t("live.sheet.unitH")} placeholder="1" testID="gps-goal-hours" />
            <Field compact label={t("live.sheet.minutes")} value={v.minutes} onChangeText={(minutes) => setV({ ...v, minutes })} keyboardType="number-pad" suffix={t("live.session.unitMin")} placeholder="30" testID="gps-goal-minutes" />
          </View>
          <T variant="small" tone="faint">{t("live.sheet.timeNote")}</T>
        </>
      ) : null}
      {kind === "return" ? (
        <>
          <View style={{ flexDirection: "row", gap: space.s2 }}>
            <Field compact label={t("live.sheet.backBy")} value={v.hh} onChangeText={(hh) => setV({ ...v, hh })} keyboardType="number-pad" suffix={t("live.sheet.unitH")} placeholder="18" testID="gps-goal-hh" />
            <Field compact label={t("live.sheet.minutes")} value={v.mm} onChangeText={(mm) => setV({ ...v, mm })} keyboardType="number-pad" suffix={t("live.session.unitMin")} placeholder="30" testID="gps-goal-mm" />
          </View>
          <T variant="small" tone="faint">{parsed.goal?.kind === "return" ? t(new Date(parsed.goal.at).toDateString() === new Date().toDateString() ? "live.sheet.returnToday" : "live.sheet.returnTomorrow", { time: GpsText.hhmm(parsed.goal.at) }) : t("live.sheet.returnNote")}</T>
        </>
      ) : null}
      {tried && parsed.error ? <T tone="err" accessibilityRole="alert">{parsed.error}</T> : null}
    </Sheet>
  );
}

/* ---- Séance structurée ---- */
export type PlanPart = { by: "none" | GpsStepInput["by"]; text: string };
export type PlanForm = { warmup: PlanPart; reps: string; work: PlanPart; recover: PlanPart; cooldown: PlanPart; alerts: boolean };
export const EMPTY_PLAN_FORM: PlanForm = { warmup: { by: "none", text: "" }, reps: "1", work: { by: "none", text: "" }, recover: { by: "none", text: "" }, cooldown: { by: "none", text: "" }, alerts: true };

/** « 5:30 » or « 5 » (minutes) → seconds; « 400 », « 400 m » or « 1,5 km » → metres. Null when it cannot be read. */
export function parsePart(p: PlanPart): { input: GpsStepInput | null; error: string | null } {
  if (p.by === "none") return { input: null, error: null };
  if (p.by === "manual") return { input: { by: "manual" }, error: null };
  const raw = p.text.trim().toLowerCase();
  if (p.by === "time") {
    const m = /^(\d{1,3})(?::([0-5]?\d))?$/.exec(raw.replace(/\s*min$/, ""));
    const value = m ? Number(m[1]) * 60 + Number(m[2] ?? 0) : NaN;
    return value >= 5 && value <= 21600 ? { input: { by: "time", value }, error: null } : { input: null, error: t("live.sheet.errPartTime") };
  }
  const m = /^(\d+(?:[.,]\d+)?)\s*(km|m)?$/.exec(raw);
  const value = m ? Math.round(Number(m[1]!.replace(",", ".")) * (m[2] === "km" ? 1000 : 1)) : NaN;
  return value >= 50 && value <= 200000 ? { input: { by: "distance", value }, error: null } : { input: null, error: t("live.sheet.errPartDistance") };
}
/** The steps the form describes (the engine builds them), and whether a typed value could not be read. */
export function stepsOfForm(f: PlanForm): { steps: GpsStep[]; invalid: boolean } {
  const parts = { warmup: parsePart(f.warmup), work: parsePart(f.work), recover: parsePart(f.recover), cooldown: parsePart(f.cooldown) };
  const reps = Math.max(1, Math.min(30, Math.round(num(f.reps) ?? 1)));
  return {
    steps: GpsSession.buildPlan({ warmup: parts.warmup.input, reps: parts.work.input ? reps : 0, work: parts.work.input, recover: parts.recover.input, cooldown: parts.cooldown.input }),
    invalid: Object.values(parts).some((p) => p.error),
  };
}

function PartEditor({ id, label, part, onChange }: { id: string; label: string; part: PlanPart; onChange: (p: PlanPart) => void }) {
  const parsed = parsePart(part);
  return (
    <View style={{ gap: space.s2 }} testID={`gps-plan-${id}`}>
      <T variant="bodyStrong">{label}</T>
      <Segmented<PlanPart["by"]> accessibilityLabel={t("live.sheet.partBy", { label })} value={part.by} onChange={(by) => onChange({ by, text: by === part.by ? part.text : "" })} options={[{ value: "none", label: t("live.session.goalNone") }, { value: "time", label: t("live.sheet.byTime") }, { value: "distance", label: t("live.session.goalDistance") }, { value: "manual", label: t("live.sheet.byManual") }]} />
      {part.by === "time" ? <Field value={part.text} onChangeText={(text) => onChange({ ...part, text })} keyboardType="numbers-and-punctuation" suffix="min:s" placeholder="5:00" accessibilityLabel={t("live.sheet.partTimeA11y", { label })} error={part.text && parsed.error ? parsed.error : null} testID={`gps-plan-${id}-value`} /> : null}
      {part.by === "distance" ? <Field value={part.text} onChangeText={(text) => onChange({ ...part, text })} suffix={t("live.sheet.mOrKm")} placeholder="400" accessibilityLabel={t("live.sheet.partDistanceA11y", { label })} error={part.text && parsed.error ? parsed.error : null} testID={`gps-plan-${id}-value`} /> : null}
      {part.by === "manual" ? <T variant="small" tone="faint">{t("live.sheet.manualNote")}</T> : null}
    </View>
  );
}

export function GpsPlanSheet({ visible, onClose, form, onForm, current, onApply, onRemove }: SheetProps & { form: PlanForm; onForm: (f: PlanForm) => void; current: { steps: GpsStep[]; position: string } | null; onApply: (plan: { steps: GpsStep[]; alerts: boolean }) => void; onRemove: () => void }) {
  const built = stepsOfForm(form);
  const set = (patch: Partial<PlanForm>) => onForm({ ...form, ...patch });
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={t("live.rec.plan")}
      footer={
        <View style={{ gap: space.s2 }}>
          <Button label={current ? t("live.sheet.planReplace") : t("live.sheet.planApply")} icon="check" disabled={!built.steps.length || built.invalid} onPress={() => { onApply({ steps: built.steps, alerts: form.alerts }); onClose(); }} testID="gps-plan-apply" />
          {current ? <Button kind="ghost" label={t("live.sheet.planRemove")} onPress={() => { onRemove(); onClose(); }} testID="gps-plan-remove" /> : null}
        </View>
      }
    >
      <T tone="muted">{t("live.sheet.planIntro")}</T>
      {current ? (
        <View style={block} testID="gps-plan-current">
          <T variant="bodyStrong">{t("live.sheet.planCurrent", { pos: current.position || "–" })}</T>
          {current.steps.map((s, i) => <T key={i} variant="small" tone="muted">{GpsText.describeStep(s)}</T>)}
        </View>
      ) : null}
      <PartEditor id="warmup" label={t("live.gps.step.warmup")} part={form.warmup} onChange={(warmup) => set({ warmup })} />
      <PartEditor id="work" label={t("live.gps.step.work")} part={form.work} onChange={(work) => set({ work })} />
      {form.work.by !== "none" ? (
        <>
          <Field label={t("live.sheet.reps")} value={form.reps} onChangeText={(reps) => set({ reps })} keyboardType="number-pad" suffix="×" placeholder="1" hint={t("live.sheet.repsHint")} testID="gps-plan-reps" />
          <PartEditor id="recover" label={t("live.sheet.recoverBetween")} part={form.recover} onChange={(recover) => set({ recover })} />
        </>
      ) : null}
      <PartEditor id="cooldown" label={t("live.gps.step.cooldown")} part={form.cooldown} onChange={(cooldown) => set({ cooldown })} />
      <View style={block} testID="gps-plan-preview">
        <T variant="bodyStrong">{built.steps.length ? t("live.rec.planSteps", { count: built.steps.length }) : t("live.sheet.planEmpty")}</T>
        {built.steps.length ? built.steps.map((s, i) => <T key={i} variant="small" tone="muted">{GpsText.describeStep(s)}</T>) : <T variant="small" tone="muted">{t("live.sheet.planEmptyHint")}</T>}
        {built.invalid ? <T variant="small" tone="warn">{t("live.sheet.planInvalid")}</T> : null}
      </View>
      <View style={group}>
        <ToggleRow label={t("live.sheet.alerts")} hint={t("live.sheet.alertsHint")} value={form.alerts} onChange={(alerts) => set({ alerts })} last testID="gps-plan-alerts" />
      </View>
    </Sheet>
  );
}

/* ---- Réglages ---- */
export function GpsSettingsSheet({ visible, onClose, sport, prefs, onPrefs, basemap, onBasemap, voice, onVoice }: SheetProps & { sport: string; prefs: GpsPrefs; onPrefs: (patch: Partial<GpsPrefs>) => void; basemap: boolean; onBasemap: (on: boolean) => void; voice: boolean; onVoice: (on: boolean) => void }) {
  const family = GpsEngine.familyOf(sport);
  const lay = GpsSession.layout(sport, fieldsFor(prefs, sport));
  const own = fieldsFor(prefs, sport);
  const label = (k: GpsFieldKey) => GpsText.fieldLabel(k, lay.pace);
  const toggle = (k: GpsFieldKey) => {
    const cur = lay.more;
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : cur.length < 4 ? [...cur, k] : cur;
    onPrefs({ fields: { ...prefs.fields, [family]: next.length ? next : undefined } });
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t("live.sheet.settingsTitle")}>
      <View style={group}>
        <ToggleRow
          label={t("live.sheet.autoPause")}
          hint={prefs.autoPause ? t("live.sheet.autoPauseOn") : t("live.sheet.autoPauseOff")}
          value={prefs.autoPause}
          onChange={(autoPause) => onPrefs({ autoPause })}
          testID="gps-auto-pause"
        />
        <ToggleRow label={t("live.sheet.offAlert")} hint={t("live.sheet.offAlertHint")} value={prefs.offRouteAlert} onChange={(offRouteAlert) => onPrefs({ offRouteAlert })} testID="gps-off-alert" />
        <ToggleRow label={t("live.sheet.voice")} hint={t("live.sheet.voiceHint")} value={voice} onChange={onVoice} last testID="gps-voice" />
      </View>
      <T variant="small" tone="faint">{t("live.sheet.durationNote")}</T>
      <View style={{ gap: space.s2 }}>
        <T variant="bodyStrong">{t("live.sheet.fields")}</T>
        <T variant="small" tone="muted">{own ? t("live.sheet.fieldsOwn", { n: lay.more.length }) : t("live.sheet.fieldsSport")}</T>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space.s2 }}>
          {lay.options.map((k) => <Chip key={k} label={label(k)} selected={lay.more.includes(k)} onPress={() => toggle(k)} testID={`gps-field-${k}`} />)}
        </View>
        {own ? <Button small kind="ghost" label={t("live.sheet.fieldsReset")} onPress={() => onPrefs({ fields: { ...prefs.fields, [family]: undefined } })} testID="gps-fields-reset" /> : null}
      </View>
      {tilesConfigured() ? (
        <View style={group}>
          <ToggleRow label={t("live.sheet.basemap")} hint={t("live.sheet.basemapHint")} value={basemap} onChange={onBasemap} last testID="gps-basemap" />
        </View>
      ) : (
        <T variant="small" tone="muted" testID="gps-basemap-off">{t("live.sheet.basemapOff")}</T>
      )}
    </Sheet>
  );
}
