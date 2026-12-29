import { DateTimePickerAndroid } from "../../components/Picker";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { Screen } from "../../components/Screen";
import { EmptyState } from "../../components/States";
import { T } from "../../components/Text";
import { useToast } from "../../components/Toast";
import { Accords, Format, Progress, Reperes, Sports, Structure, Training } from "../../core";
import { accords } from "../../data/accords";
import { askHealth } from "../../lib/askHealth";
import { draftDuration, durationFields, exerciseDraftError, exerciseDraftPayload, exerciseDrafts, metricCheck, num, type ExerciseDraft } from "../../core/session";
import { nommerChamps } from "../../lib/repereNoms";
import { metricFields, metricPatch, metricValue, metricVisible, storedUnitLabel, withoutFollowedResult } from "../../core/sportMetrics";
import { t } from "../../i18n";
import type { SessionPatch } from "../../data/api";
import { useLogs, useProfile, useUpdateSession } from "../../data/hooks";
import { toAppError } from "../../lib/errors";
import type { RootParams } from "../../navigation/types";
import { space } from "../../theme/tokens";
import { ExerciseEditor } from "./ExerciseEditor";
import { DurationField } from "../../ui/Controls";
import { SportMetricsEditor } from "./SportMetricsEditor";
import { useOnline } from "../../lib/network";
import { useOwner } from "../../data/auth";
import { nomSeance } from "../../lib/structure";

/** Correction of a synchronised session through titan_update_training_session (revision check, server validation). */
export function SessionEditScreen({ navigation, route }: NativeStackScreenProps<RootParams, "SessionEdit">) {
  const { logs, archived } = useLogs();
  const update = useUpdateSession();
  const online = useOnline();
  const owner = useOwner();
  const currentOwner = useRef(owner);
  currentOwner.current = owner;
  const plus = useProfile().data?.is_elite || false;
  const toast = useToast();
  const log = [...logs, ...archived].find((l) => l.id === route.params.id);
  const d = log?.details || {};
  const hasExercises = !!d.exercises?.length;
  // Several sports on one line (N2): its minutes or its kilometres come from its parts, whatever is corrected in the sets.
  const byTime = log?.unit === "min" && (!hasExercises || Structure.estCombinee(log));
  // The date is corrected on the clock of the place of the session, the one the screens show (Training.shown).
  const shift = log ? Training.shown(log).getTime() - new Date(log.date).getTime() || 0 : 0;
  const [date, setDate] = useState(log ? new Date(new Date(log.date).getTime() + shift) : new Date());
  const [value, setValue] = useState(log && !hasExercises ? String(log.val).replace(".", ",") : "");
  const initialDur = Number(d.duration || d.val2) || 0;
  const [durM, setDurM] = useState(initialDur ? String(initialDur) : byTime ? String(log!.val) : "");
  // F6: where the answer of Progress turns on the seconds, they are corrected too. A duration left alone keeps its exact value.
  const precise = !!log && !hasExercises && Reperes.secondes(log.sport);
  const initialTime = durationFields(initialDur || (byTime ? Number(log!.val) : 0));
  const [time, setTime] = useState(initialTime);
  const [note, setNote] = useState(String(d.note || ""));
  // V1.6.6: the positive elevation (details.elevation) of a session measured in km, corrected like the website.
  const initialElev = d.elevation === undefined || d.elevation === null || String(d.elevation) === "" ? null : Number(d.elevation);
  const [elev, setElev] = useState(initialElev === null ? "" : String(initialElev));
  const [exercises, setExercises] = useState<ExerciseDraft[]>(
    exerciseDrafts(d.exercises),
  );
  const [extras, setExtras] = useState<Record<string, unknown>>({ ...d.extras });
  const [error, setError] = useState<string | null>(null);
  if (!log) return <Screen><EmptyState title={t("session.detail.notFound")} /></Screen>;

  const unit = log.unit;
  const valueLabel = unit === "km" ? t("session.edit.distanceKm") : unit === "m" ? t("session.edit.distanceM") : unit === "min" ? t("session.edit.durationMin") : t("session.form.valueUnit", { unit: storedUnitLabel(unit) });

  function pick(mode: "date" | "time") {
    DateTimePickerAndroid.open({
      value: date,
      mode,
      is24Hour: true,
      maximumDate: mode === "date" ? new Date() : undefined,
      onChange: (e, next) => {
        if (e.type !== "set" || !next) return;
        const merged = new Date(date);
        if (mode === "date") merged.setFullYear(next.getFullYear(), next.getMonth(), next.getDate());
        else merged.setHours(next.getHours(), next.getMinutes(), 0, 0);
        setDate(merged);
      },
    });
  }

  async function save() {
    if (!log || update.isPending) return;
    if (!online) return setError(t("session.edit.needsConnection"));
    setError(null);
    const patch: SessionPatch = {};
    const instant = date.getTime() - shift;
    if (Math.abs(instant - new Date(log.date).getTime()) > 30000) {
      if (instant > Date.now() + 60000) return setError(t("session.error.future"));
      patch.date = new Date(instant).toISOString();
    }
    if (!hasExercises && unit !== "min") {
      const v = num(value);
      if (!(v && v > 0)) return setError(t("session.edit.positive"));
      if (v !== Number(log.val)) patch.val = v;
    }
    const same = (["durH", "durM", "durS"] as const).every((k) => time[k] === initialTime[k]);
    const dm = !precise ? num(durM) : same ? (byTime ? Number(log.val) : initialDur || null) : draftDuration(time);
    if (byTime) {
      if (!(dm && dm > 0 && dm <= 1440)) return setError(t("session.edit.durationRange"));
      if (dm !== Number(log.val)) patch.val = dm;
    } else if ((dm ?? 0) !== initialDur) {
      if (dm !== null && (dm <= 0 || dm > 1440)) return setError(t("session.edit.durationRange"));
      patch.duration = dm;
    }
    if (note.trim() !== String(d.note || "")) patch.note = note.trim();
    if (unit === "km" && Sports.hasElevation(log.sport)) {
      const e = elev.trim() === "" ? null : num(elev);
      if (elev.trim() !== "" && !(e !== null && e >= 0 && e <= 12000)) return setError(t("session.edit.elevationRange"));
      const next = e === null ? null : Math.round(e);
      if (next !== initialElev) patch.elevation = next;
    }
    if (hasExercises) {
      const exerciseError = exerciseDraftError(exercises);
      if (exerciseError) return setError(exerciseError);
      const clean = exerciseDraftPayload(exercises);
      if (!clean.length) return setError(t("session.edit.keepExercise"));
      if (JSON.stringify(clean) !== JSON.stringify(exerciseDraftPayload(exerciseDrafts(d.exercises)))) patch.exercises = clean;
    }
    for (const f of metricFields(log.sport, plus)) if (extras[f.id] !== "" && extras[f.id] != null && metricVisible(f, extras) && metricValue(f, extras[f.id]) === undefined) return setError(metricCheck({ ...f, type: "text" }));
    const changedExtras = metricPatch(log.sport, d.extras || {}, extras, plus);
    // R7: a health value is added with the agreement only; erasing one asks for nothing.
    if (Accords.porteSante({ extras: changedExtras }) && !accords.get().healthAgreed) {
      const agreed = await askHealth();
      if (agreed === null || currentOwner.current !== owner) return;
      if (!agreed) {
        for (const id of Accords.CHAMPS_SANTE) if (changedExtras[id] != null) delete changedExtras[id];
        setExtras((x) => ({ ...x, ...Object.fromEntries(Accords.CHAMPS_SANTE.filter((id) => id in x).map((id) => [id, d.extras?.[id]])) }));
      }
    }
    if (Object.keys(changedExtras).length) patch.extras = changedExtras;
    if (!Object.keys(patch).length) return navigation.goBack();
    // Same plausibility as creation and the website's correction (shared bounds), on the values the session would keep: a marathon
    // corrected to 1 minute used to be sent, and became a record when the server accepted it.
    {
      const finalVal = patch.val !== undefined ? patch.val : Number(log.val);
      const finalMinutes = patch.duration !== undefined ? patch.duration : byTime ? finalVal : Training.duration(log);
      const issue = Training.measureIssues({ sport: log.sport, km: unit === "km" ? finalVal : null, meters: unit === "m" ? finalVal : null, minutes: finalMinutes })[0];
      if (issue) return setError(issue.message);
    }
    try {
      const row = await update.mutateAsync({ log, patch }).catch((e) => {
        const known = patch.extras && toAppError(e).code === "EXTRAS_INVALID" && currentOwner.current === owner ? withoutFollowedResult(log.sport, d.extras || {}, extras, patch.extras) : null;
        if (!known) throw e;
        return update.mutateAsync({ log, patch: { ...patch, extras: known } });
      });
      if (currentOwner.current !== owner) return;
      // What the correction changed: the time counted before and after, and the XP that does not move (same sentence as the website).
      const [before, after] = [log, row?.id ? { ...log, ...row } : log].map((l) => Math.round(Progress.minutesOf(l).minutes || 0)) as [number, number];
      toast({ kind: "ok", title: before && after && before !== after ? t("session.edit.doneTime", { after: Format.duration(after), before: Format.duration(before) }) : t("session.edit.done") });
      navigation.goBack();
    } catch (e) {
      if (currentOwner.current !== owner) return;
      const err = toAppError(e);
      // The shared message is written for a queued session (frozen payload); here the values are still open for correction.
      // F6: the values were checked above; a server refusal means that its catalogue does not hold this measure yet (migration not applied).
      const measures = Object.keys(patch.extras ?? {});
      setError(err.code === "TRAINING_REJECTED" ? t("session.edit.rejected") : err.code === "EXTRAS_INVALID" && measures.length ? t("session.edit.unknownMeasure", { champs: nommerChamps(measures, log.sport) }) : err.message);
    }
  }

  return (
    <Screen
      keyboard
      footer={
        <View style={{ gap: 6 }}>
          {error ? <T variant="small" tone="err" accessibilityRole="alert">{error}</T> : null}
          <Button label={t("session.edit.save")} disabled={!online} loading={update.isPending} onPress={save} />
        </View>
      }
    >
      <T variant="h2">{nomSeance(log)}</T>
      <View style={{ flexDirection: "row", gap: space.s2 }}>
        <Button kind="secondary" icon="calendar" label={Format.fullDay(date)} onPress={() => pick("date")} style={{ flex: 1.5 }} />
        <Button kind="secondary" icon="clock" label={Format.time(date)} onPress={() => pick("time")} style={{ flex: 1 }} />
      </View>
      {!hasExercises && unit !== "min" ? <Field label={valueLabel} value={value} onChangeText={setValue} keyboardType="decimal-pad" /> : null}
      {precise ? <DurationField label={t("session.form.duration")} value={{ h: time.durH, m: time.durM, s: time.durS }} seconds="always" testID="edit-duration" onChange={(p) => setTime((x) => ({ durH: p.h ?? x.durH, durM: p.m ?? x.durM, durS: p.s ?? x.durS }))} /> : <Field label={unit === "min" ? t("session.edit.durationMinutes") : t("session.edit.durationOptional")} value={durM} onChangeText={setDurM} keyboardType="decimal-pad" />}
      {unit === "km" && Sports.hasElevation(log.sport) ? <Field label={t("session.edit.elevation")} value={elev} onChangeText={setElev} keyboardType="number-pad" suffix="m" testID="edit-elevation" /> : null}
      {hasExercises ? <ExerciseEditor exercises={exercises} onChange={setExercises} bodyweight={Sports.formOf(log.sport) === "bodyweight"} /> : null}
      <SportMetricsEditor sport={log.sport} values={extras} onChange={setExtras} plus={plus} skip={[]} />
      <Field label={t("session.edit.note")} value={note} onChangeText={setNote} multiline style={{ minHeight: 84, textAlignVertical: "top" }} />
      <T variant="small" tone="faint">
        {t("session.edit.noRewardChange")}
      </T>
    </Screen>
  );
}
