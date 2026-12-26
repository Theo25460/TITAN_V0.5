/* V1.7.7 — the sheets of the GPS outing: the « Plus » menu, back to the start, a personal point, the goal, the structured session
   and the settings. Each one says what it does and what it cannot do: no computed road is promised where none is wired, a way
   back is the athlete's own trace walked backwards, an estimate is a range. Nothing here prescribes an intensity, nothing speaks. */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";
import { GpsEngine, GpsNav, GpsSession, type GpsAnalysis, type GpsFieldKey, type GpsGoal, type GpsStep, type GpsStepInput } from "../core";
import { getLocale, t } from "../i18n";
import { extraFields, fieldsFor, type GpsPrefs } from "../lib/gpsPrefs";
import { GpsText, measureWord } from "./GpsDashboard";
import { backtrackOf, type Recording } from "../lib/gpsRecorder";
import { PLACE_KINDS, type PlaceKind } from "../lib/places";
import { tilesConfigured } from "../lib/tiles";
import { colors } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Chip, FieldRow, MeasureField, TextField } from "../ui/Controls";
import { ListRow } from "../ui/Rows";
import { LocalSheet } from "../ui/Sheet";
import { Txt } from "../ui/Txt";
import { Icon, type IconName } from "./Icon";
import { TitanSwitch } from "./Toggle";

export type GpsSheetName = "more" | "back" | "place" | "goal" | "plan" | "settings";
type SheetProps = { visible: boolean; onClose: () => void };
const Sheet = ({ children, ...rest }: SheetProps & { title: string; children: ReactNode; footer?: ReactNode }) => <LocalSheet {...rest}><View style={{ gap: 16, paddingBottom: 8 }}>{children}</View></LocalSheet>;
const block = { gap: 8 } as const;
/** One of four ways: chips, which wrap, where three segments no longer fit. */
function Choices<V extends string>({ label, options, value, onChange, testID }: { label: string; options: { value: V; label: string }[]; value: V; onChange: (v: V) => void; testID: string }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }} accessibilityLabel={label}>
      {options.map((o) => <Chip key={o.value} label={o.label} selected={o.value === value} onPress={() => onChange(o.value)} testID={`${testID}-${o.value}`} />)}
    </View>
  );
}
const icon = (name: IconName) => <Icon name={name} size={24} color={colors.tx} />;
/** A choice that is on or off: the switch is the target. */
const Toggle = ({ label, hint, value, onChange, last, testID }: { label: string; hint?: string; value: boolean; onChange: (on: boolean) => void; last?: boolean; testID: string }) => (
  <ListRow title={label} detail={hint} last={last} control={<TitanSwitch label={label} value={value} onValueChange={onChange} testID={testID} />} />
);
const num = (s: string) => {
  const n = Number(String(s).replace(",", ".").trim());
  return String(s).trim() !== "" && Number.isFinite(n) ? n : null;
};
const minutesRange = (lowS: number, highS: number) => GpsText.range(lowS, highS);

/* ---- Carte et options ---- */
export function GpsMoreSheet({ visible, onClose, onPick, backOn, map, mapForced, onMap, onDetail }: SheetProps & { onPick: (s: GpsSheetName) => void; backOn: boolean; map: boolean; /** A route or the way back is followed: the map stays. */ mapForced: boolean; onMap: (on: boolean) => void; onDetail: () => void }) {
  return (
    <Sheet visible={visible} onClose={onClose} title={t("live.go.more")}>
      <View>
        {mapForced ? null : <Toggle label={t("live.go.view")} value={map} onChange={onMap} testID="gps-more-map" />}
        <ListRow visual={icon("flag")} title={t("live.gps.follow.back")} detail={backOn ? t("live.sheet.backOn") : undefined} onPress={() => onPick("back")} testID="gps-more-back" />
        <ListRow visual={icon("pin")} title={t("live.sheet.addPlace")} onPress={() => onPick("place")} testID="gps-more-place" />
        <ListRow visual={icon("target")} title={t("live.rec.goal")} onPress={() => onPick("goal")} testID="gps-more-goal" />
        <ListRow visual={icon("timer")} title={t("live.rec.plan")} onPress={() => onPick("plan")} testID="gps-more-plan" />
        <ListRow visual={icon("chart")} title={t("live.end.detail")} onPress={onDetail} testID="gps-more-detail" />
        <ListRow visual={icon("settings")} title={t("live.rec.settings")} onPress={() => onPick("settings")} testID="gps-more-settings" last />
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
        <Txt as="row">{t("live.sheet.sameWay")}</Txt>
        <Txt as="secondary">{t("live.sheet.sameWayText")}</Txt>
        {way ? (
          <>
            <Txt>{t("live.sheet.wayDistance", { km: GpsText.km(way.route.distanceM) })}</Txt>
            <Txt as="secondary">{eta ? t("live.sheet.wayEta", { range: minutesRange(eta.lowS, eta.highS) }) : t("live.sheet.wayEtaLater")}</Txt>
            {way.holes > 0 ? <Txt as="secondary" tone="attention">{t("live.sheet.holes", { count: way.holes, km: GpsText.km(way.holesStraightM) })}</Txt> : null}
            <Button label={on ? t("live.sheet.backStop") : t("live.sheet.backFollow")} kind={on ? "secondary" : "primary"} icon={on ? "close" : "flag"} disabled={busy} onPress={() => onToggle(!on)} testID={on ? "gps-back-off" : "gps-back-on"} />
          </>
        ) : (
          <Txt as="secondary">{t("live.sheet.notEnough")}</Txt>
        )}
      </View>
      <View style={block} testID="gps-back-routed">
        <Txt as="row">{t("live.sheet.routed")}</Txt>
        <Txt as="secondary">{t("live.sheet.routedText")}</Txt>
      </View>
      {straight ? <Txt as="secondary" testID="gps-back-straight">{t("live.sheet.straight", { distance: straight.distanceM < 1000 ? `${straight.distanceM} m` : `${GpsText.km(straight.distanceM)} km`, direction: GpsText.cardinal(straight.cardinal) })}</Txt> : <Txt as="secondary">{t("live.sheet.startUnknown")}</Txt>}
      <Txt as="secondary">{t("live.sheet.indication")}</Txt>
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
        <Txt as="secondary">{position.acc !== null ? t("live.sheet.placeAtAcc", { acc: Math.round(position.acc) }) : t("live.sheet.placeAt")}</Txt>
      ) : (
        <Txt as="secondary" tone="attention" accessibilityRole="alert">{t("live.sheet.placeNoFix")}</Txt>
      )}
      <TextField label={t("live.sheet.placeName")} value={name} onChangeText={setName} maxLength={60} placeholder={t("live.sheet.placeNameHint")} testID="gps-place-name" />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }} accessibilityRole="radiogroup" accessibilityLabel={t("live.sheet.placeKind")}>
        {(Object.keys(PLACE_KINDS) as PlaceKind[]).map((k) => <Chip key={k} label={PLACE_KINDS[k]} selected={kind === k} onPress={() => setKind(k)} testID={`gps-place-kind-${k}`} />)}
      </View>
      <Txt as="secondary">{t("live.sheet.placePrivate")}</Txt>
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
    <Sheet visible={visible} onClose={onClose} title={t("live.rec.goal")} footer={<View style={{ gap: 8 }}>{tried && parsed.error ? <Txt as="secondary" tone="error" accessibilityRole="alert">{parsed.error}</Txt> : null}<Button label={kind === "none" ? t("live.sheet.goalNoneApply") : t("live.sheet.goalApply")} icon="check" onPress={apply} testID="gps-goal-apply" /></View>}>
      <Txt as="secondary">{t("live.sheet.goalIntro")}</Txt>
      {planned ? (
        <View style={block}>
          <Txt as="row">{GpsText.planned(planned)}</Txt>
          <Txt as="secondary">{t("live.sheet.plannedFrom")}</Txt>
          <Button kind="secondary" label={t("live.sheet.plannedUse")} onPress={() => { onChange(planned.goal); onClose(); }} testID="gps-goal-planned" />
        </View>
      ) : null}
      <Choices<GoalKind> label={t("live.rec.goal")} testID="gps-goal-kind" value={kind} onChange={setKind} options={[{ value: "none", label: t("live.session.goalNone") }, { value: "distance", label: t("live.session.goalDistance") }, { value: "time", label: t("live.session.goalTime") }, { value: "return", label: t("live.sheet.goalReturn") }]} />
      {kind === "distance" ? <MeasureField label={t("live.sheet.goalKm")} value={v.km} onChangeText={(km) => setV({ ...v, km })} keyboardType="decimal-pad" unit="km" placeholder="20" testID="gps-goal-km" /> : null}
      {kind === "time" ? (
        <>
          <FieldRow>
            <MeasureField label={t("live.sheet.hours")} value={v.hours} onChangeText={(hours) => setV({ ...v, hours })} keyboardType="number-pad" unit={t("live.sheet.unitH")} placeholder="1" testID="gps-goal-hours" />
            <MeasureField label={t("live.sheet.minutes")} value={v.minutes} onChangeText={(minutes) => setV({ ...v, minutes })} keyboardType="number-pad" unit={t("live.session.unitMin")} placeholder="30" testID="gps-goal-minutes" />
          </FieldRow>
          <Txt as="secondary">{t("live.sheet.timeNote")}</Txt>
        </>
      ) : null}
      {kind === "return" ? (
        <>
          <FieldRow>
            <MeasureField label={t("live.sheet.backBy")} value={v.hh} onChangeText={(hh) => setV({ ...v, hh })} keyboardType="number-pad" unit={t("live.sheet.unitH")} placeholder="18" testID="gps-goal-hh" />
            <MeasureField label={t("live.sheet.minutes")} value={v.mm} onChangeText={(mm) => setV({ ...v, mm })} keyboardType="number-pad" unit={t("live.session.unitMin")} placeholder="30" testID="gps-goal-mm" />
          </FieldRow>
          <Txt as="secondary">{parsed.goal?.kind === "return" ? t(new Date(parsed.goal.at).toDateString() === new Date().toDateString() ? "live.sheet.returnToday" : "live.sheet.returnTomorrow", { time: GpsText.hhmm(parsed.goal.at) }) : t("live.sheet.returnNote")}</Txt>
        </>
      ) : null}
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
    <View style={{ gap: 8 }} testID={`gps-plan-${id}`}>
      <Txt as="row">{label}</Txt>
      <Choices<PlanPart["by"]> label={t("live.sheet.partBy", { label })} testID={`gps-plan-${id}`} value={part.by} onChange={(by) => onChange({ by, text: by === part.by ? part.text : "" })} options={[{ value: "none", label: t("live.session.goalNone") }, { value: "time", label: t("live.sheet.byTime") }, { value: "distance", label: t("live.session.goalDistance") }, { value: "manual", label: t("live.sheet.byManual") }]} />
      {part.by === "time" ? <TextField label={t("live.sheet.partTimeA11y", { label })} value={part.text} onChangeText={(text) => onChange({ ...part, text })} keyboardType="numbers-and-punctuation" placeholder="5:00" error={part.text && parsed.error ? parsed.error : undefined} testID={`gps-plan-${id}-value`} /> : null}
      {part.by === "distance" ? <TextField label={t("live.sheet.partDistanceA11y", { label })} value={part.text} onChangeText={(text) => onChange({ ...part, text })} placeholder="400" error={part.text && parsed.error ? parsed.error : undefined} testID={`gps-plan-${id}-value`} /> : null}
      {part.by === "manual" ? <Txt as="secondary">{t("live.sheet.manualNote")}</Txt> : null}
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
        <View style={{ gap: 8 }}>
          <Button label={current ? t("live.sheet.planReplace") : t("live.sheet.planApply")} icon="check" disabled={!built.steps.length || built.invalid} onPress={() => { onApply({ steps: built.steps, alerts: form.alerts }); onClose(); }} testID="gps-plan-apply" />
          {current ? <Button kind="text" label={t("live.sheet.planRemove")} onPress={() => { onRemove(); onClose(); }} testID="gps-plan-remove" /> : null}
        </View>
      }
    >
      <Txt as="secondary">{t("live.sheet.planIntro")}</Txt>
      {current ? (
        <View style={block} testID="gps-plan-current">
          <Txt as="row">{t("live.sheet.planCurrent", { pos: current.position || "–" })}</Txt>
          {current.steps.map((s, i) => <Txt as="secondary" key={i}>{GpsText.describeStep(s)}</Txt>)}
        </View>
      ) : null}
      <PartEditor id="warmup" label={t("live.gps.step.warmup")} part={form.warmup} onChange={(warmup) => set({ warmup })} />
      <PartEditor id="work" label={t("live.gps.step.work")} part={form.work} onChange={(work) => set({ work })} />
      {form.work.by !== "none" ? (
        <>
          <MeasureField label={t("live.sheet.reps")} value={form.reps} onChangeText={(reps) => set({ reps })} keyboardType="number-pad" unit="×" placeholder="1" testID="gps-plan-reps" />
          <Txt as="secondary">{t("live.sheet.repsHint")}</Txt>
          <PartEditor id="recover" label={t("live.sheet.recoverBetween")} part={form.recover} onChange={(recover) => set({ recover })} />
        </>
      ) : null}
      <PartEditor id="cooldown" label={t("live.gps.step.cooldown")} part={form.cooldown} onChange={(cooldown) => set({ cooldown })} />
      <View style={block} testID="gps-plan-preview">
        <Txt as="row">{built.steps.length ? t("live.rec.planSteps", { count: built.steps.length }) : t("live.sheet.planEmpty")}</Txt>
        {built.steps.length ? built.steps.map((s, i) => <Txt as="secondary" key={i}>{GpsText.describeStep(s)}</Txt>) : <Txt as="secondary">{t("live.sheet.planEmptyHint")}</Txt>}
        {built.invalid ? <Txt as="secondary" tone="attention">{t("live.sheet.planInvalid")}</Txt> : null}
      </View>
      <View>
        <Toggle label={t("live.sheet.alerts")} hint={t("live.sheet.alertsHint")} value={form.alerts} onChange={(alerts) => set({ alerts })} last testID="gps-plan-alerts" />
      </View>
    </Sheet>
  );
}

/* ---- Réglages ---- */
export function GpsSettingsSheet({ visible, onClose, sport, prefs, onPrefs, basemap, onBasemap, voice, onVoice }: SheetProps & { sport: string; prefs: GpsPrefs; onPrefs: (patch: Partial<GpsPrefs>) => void; basemap: boolean; onBasemap: (on: boolean) => void; voice: boolean; onVoice: (on: boolean) => void }) {
  const family = GpsEngine.familyOf(sport);
  const lay = GpsSession.layout(sport, fieldsFor(prefs, sport));
  const own = fieldsFor(prefs, sport);
  // Beside the distance and the duration, three figures at most (SEA-17).
  const { fixed, picked, offered } = extraFields(prefs, sport);
  const label = (k: GpsFieldKey) => measureWord(k, lay.pace);
  const toggle = (k: GpsFieldKey) => {
    const cur = picked;
    const next = cur.includes(k) ? cur.filter((x) => x !== k) : cur.length < 3 - fixed.length ? [...cur, k] : cur;
    onPrefs({ fields: { ...prefs.fields, [family]: next.length ? next : undefined } });
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={t("live.sheet.settingsTitle")}>
      <View>
        <Toggle
          label={t("live.sheet.autoPause")}
          hint={prefs.autoPause ? t("live.sheet.autoPauseOn") : t("live.sheet.autoPauseOff")}
          value={prefs.autoPause}
          onChange={(autoPause) => onPrefs({ autoPause })}
          testID="gps-auto-pause"
        />
        <Toggle label={t("live.sheet.offAlert")} hint={t("live.sheet.offAlertHint")} value={prefs.offRouteAlert} onChange={(offRouteAlert) => onPrefs({ offRouteAlert })} testID="gps-off-alert" />
        <Toggle label={t("live.sheet.voice")} hint={t("live.sheet.voiceHint")} value={voice} onChange={onVoice} last testID="gps-voice" />
      </View>
      <Txt as="secondary">{t("live.sheet.durationNote")}</Txt>
      <View style={{ gap: 8 }}>
        <Txt as="row">{t("live.sheet.fields")}</Txt>
        <Txt as="secondary">{t("live.sheet.fieldsMost", { n: 3 - fixed.length })}</Txt>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          {offered.map((k) => <Chip key={k} label={label(k)} selected={picked.includes(k)} onPress={() => toggle(k)} testID={`gps-field-${k}`} />)}
        </View>
        {own ? <Button kind="text" label={t("live.sheet.fieldsReset")} onPress={() => onPrefs({ fields: { ...prefs.fields, [family]: undefined } })} testID="gps-fields-reset" /> : null}
      </View>
      {tilesConfigured() ? (
        <View>
          <Toggle label={t("live.sheet.basemap")} hint={t("live.sheet.basemapHint")} value={basemap} onChange={onBasemap} last testID="gps-basemap" />
        </View>
      ) : (
        <Txt as="secondary" testID="gps-basemap-off">{t("live.sheet.basemapOff")}</Txt>
      )}
    </Sheet>
  );
}
