/* Strength and body weight (SEA-07 to SEA-10): one table per exercise. Set, last time, kilos, reps, tick. A touch on « last time »
   copies it; a tick starts the rest. The rare settings (variant, reps in reserve, rest, removing) are behind « … », and the names of
   exercises are suggested in the search, never in the form. */
import { useMemo, useRef, useState } from "react";
import { View, type TextInput } from "react-native";
import { COMMON_EXERCISES, COMMON_MOVES, emptyExercise, emptySet, exerciseFromInput, exerciseKey, exerciseLabel, num, type ExerciseDraft, type LastPerformance, type SetDraft } from "../../core/session";
import { t } from "../../i18n";
import { typed } from "../../lib/entry";
import { haptic } from "../../lib/haptics";
import { DEFAULT_REST, REST_PRESETS, restLabel } from "../../lib/restTimer";
import { Button, IconButton } from "../../ui/Button";
import { Chip, SearchField, Segmented, SeriesHead, SeriesRow, TextField } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import type { Rest } from "./RestBar";

const MAX = 30;
const said = (kind: ExerciseDraft["kind"], s: SetDraft) => {
  if (kind === "hold") return `${s.seconds} s`;
  const kilos = num(s.weight);
  return kilos ? `${typed(kilos)} × ${s.reps}` : s.reps;
};
/** The figures of a set, as this person types them (« 82,5 »). */
const again = ({ weight, reps, seconds, rir }: SetDraft): Partial<SetDraft> => ({ weight: typed(weight), reps, seconds, rir });
/** A set that will be kept: it has reps, or seconds when it is held. */
export const isFilled = (kind: ExerciseDraft["kind"], s: SetDraft) => (kind === "hold" ? num(s.seconds) : num(s.reps)) !== null;

export function ExerciseEditor({ exercises, onChange, bodyweight, error, suggestions = [], lastFor, rest }: {
  exercises: ExerciseDraft[]; onChange: (e: ExerciseDraft[]) => void; bodyweight: boolean; /** The sentence under the first exercise. */ error?: string | null; suggestions?: string[]; lastFor?: (name: string) => LastPerformance | null; /** Without it (a session already saved) sets have no tick. */ rest?: Rest;
}) {
  const [open, setOpen] = useState(0);
  const [options, setOptions] = useState<number | null>(null);
  const [search, setSearch] = useState<number | "new" | null>(null);
  const reps = useRef<Record<string, TextInput | null>>({});
  const update = (i: number, patch: Partial<ExerciseDraft>) => onChange(exercises.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const setAt = (i: number, k: number, patch: Partial<SetDraft>) => update(i, { sets: exercises[i]!.sets.map((x, m) => (m === k ? { ...x, ...patch } : x)) });
  const current = Math.min(open, exercises.length - 1);

  const pick = (name: string) => {
    if (search === "new") {
      onChange([...exercises, { ...emptyExercise(bodyweight ? "bodyweight" : "weighted"), name }]);
      setOpen(exercises.length);
    } else if (search !== null) update(search, { name });
    setSearch(null);
  };

  function tick(i: number, k: number, on: boolean, before: SetDraft | undefined) {
    const ex = exercises[i]!;
    const row = ex.sets[k]!;
    if (!on) {
      setAt(i, k, { done: false });
      rest?.stop();
      return;
    }
    // An empty set that is ticked was done as last time, or as the set just before it.
    const source = isFilled(ex.kind, row) ? row : before ?? (k > 0 && isFilled(ex.kind, ex.sets[k - 1]!) ? ex.sets[k - 1] : undefined);
    if (!source) return reps.current[`${i}-${k}`]?.focus();
    haptic("light");
    setAt(i, k, { ...again(source), done: true });
    rest?.start(ex.rest ?? DEFAULT_REST);
  }

  return (
    <View style={{ gap: 20 }}>
      {exercises.map((ex, i) => {
        const last = ex.name.trim() && lastFor ? lastFor(ex.name) : null;
        const name = exerciseLabel(ex.name).trim();
        if (i !== current) {
          const summary = last ? t("entry.sets.lastAll", { sets: last.sets.map((s) => said(ex.kind, s)).join(", ") }) : undefined;
          return <ListRow key={i} testID={`exercise-${i}`} title={name || t("entry.sets.choose")} note={t("entry.sets.count", { count: ex.sets.length })} detail={summary} last onPress={() => setOpen(i)} />;
        }
        const next = ex.sets.findIndex((s) => !s.done);
        return (
          <View key={i}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8, marginBottom: name ? 0 : 12 }}>
              {name
                ? <Txt as="section" style={{ flex: 1 }} testID={`exercise-${i}-title`}>{ex.variant.trim() ? `${name}, ${ex.variant.trim()}` : name}</Txt>
                : <Button kind="secondary" icon="search" label={t(bodyweight ? "entry.sets.chooseMove" : "entry.sets.choose")} onPress={() => setSearch(i)} style={{ flex: 1, justifyContent: "flex-start" }} testID={`exercise-${i}-name`} />}
              <IconButton icon="more" label={name ? t("entry.sets.options", { name }) : t("entry.sets.optionsNth", { n: i + 1 })} onPress={() => setOptions(i)} testID={`exercise-${i}-options`} />
            </View>
            {i === 0 && error ? <Txt as="secondary" tone="error" accessibilityLiveRegion="polite" testID="exercise-error">{error}</Txt> : null}
            <SeriesHead hold={ex.kind === "hold"} tick={!!rest} load={bodyweight ? t("entry.sets.added") : undefined} />
            {ex.sets.map((s, k) => {
              const before = last?.sets[k];
              return (
                <SeriesRow
                  key={k} n={k + 1} testID={`exercise-${i}-set-${k}`} hold={ex.kind === "hold"} active={!!rest && k === next} done={!!s.done} repsRef={(node) => { reps.current[`${i}-${k}`] = node; }}
                  last={before && isFilled(ex.kind, before) ? said(ex.kind, before) : undefined} onLast={() => { haptic("light"); setAt(i, k, again(before!)); }}
                  load={s.weight} reps={ex.kind === "hold" ? s.seconds : s.reps} onLoad={(weight) => setAt(i, k, { weight })} onReps={(v) => setAt(i, k, ex.kind === "hold" ? { seconds: v } : { reps: v })}
                  onDone={rest ? (on) => tick(i, k, on, before && isFilled(ex.kind, before) ? before : undefined) : undefined}
                />
              );
            })}
            <Button kind="text" icon="plus" label={t("session.exEditor.addSet")} disabled={ex.sets.length >= MAX} testID={`exercise-${i}-add`} style={{ alignSelf: "flex-start", paddingHorizontal: 0 }}
              onPress={() => update(i, { sets: [...ex.sets, { ...(ex.sets.at(-1) ?? emptySet()), done: undefined }] })} />
          </View>
        );
      })}
      <Button kind="secondary" icon="plus" label={bodyweight ? t("session.exEditor.addMove") : t("session.exEditor.add")} disabled={exercises.length >= MAX} testID="exercise-new" onPress={() => setSearch("new")} />

      {options !== null && exercises[options] ? (
        <ExerciseOptions
          exercise={exercises[options]} bodyweight={bodyweight} timed={!!rest} onClose={() => setOptions(null)} onChange={(patch) => update(options, patch)}
          onRename={() => { setSearch(options); setOptions(null); }}
          onRemove={() => { onChange(exercises.length > 1 ? exercises.filter((_, j) => j !== options) : [emptyExercise(bodyweight ? "bodyweight" : "weighted")]); setOptions(null); setOpen(0); }}
        />
      ) : null}
      {search !== null ? <ExerciseSearch own={suggestions} common={bodyweight ? COMMON_MOVES : COMMON_EXERCISES} bodyweight={bodyweight} onClose={() => setSearch(null)} onPick={pick} /> : null}
    </View>
  );
}

/** What is changed now and then: the way of counting, the variant, the rest, the reserve of each set. */
function ExerciseOptions({ exercise, bodyweight, timed, onChange, onRename, onRemove, onClose }: { exercise: ExerciseDraft; bodyweight: boolean; timed: boolean; onChange: (patch: Partial<ExerciseDraft>) => void; onRename: () => void; onRemove: () => void; onClose: () => void }) {
  const hold = exercise.kind === "hold";
  const seconds = exercise.rest ?? DEFAULT_REST;
  return (
    <LocalSheet visible onClose={onClose} title={exerciseLabel(exercise.name).trim() || t("entry.sets.choose")}>
      <View style={{ gap: 20 }}>
        {bodyweight ? <Segmented label={t("session.exEditor.kindA11y")} testID="exercise-kind" value={hold ? "hold" : "reps"} onChange={(v) => onChange({ kind: v === "hold" ? "hold" : "bodyweight" })} options={[{ value: "reps", label: t("session.exEditor.reps") }, { value: "hold", label: t("entry.sets.hold") }]} /> : null}
        {timed ? (
          <View>
            <Txt as="secondary">{t("entry.sets.restTitle")}</Txt>
            <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>
              {REST_PRESETS.map((sec) => <Chip key={sec} testID={`exercise-rest-${sec}`} label={restLabel(sec)} selected={seconds === sec} onPress={() => onChange({ rest: sec })} />)}
            </View>
          </View>
        ) : null}
        {hold ? null : (
          <View>
            <Txt as="secondary">{t("entry.sets.reserve")}</Txt>
            {exercise.sets.map((s, k) => <Reserve key={k} n={k + 1} value={s.rir} onChange={(rir) => onChange({ sets: exercise.sets.map((x, m) => (m === k ? { ...x, rir } : x)) })} />)}
          </View>
        )}
        <TextField label={t("entry.sets.variant")} value={exercise.variant} onChangeText={(variant) => onChange({ variant })} maxLength={60} testID="exercise-variant" />
        <View>
          {exercise.name.trim() ? <ListRow title={t("entry.sets.rename")} onPress={onRename} testID="exercise-rename" /> : null}
          {exercise.sets.length > 1 ? <ListRow title={t("session.exEditor.removeSet", { n: exercise.sets.length })} chevron={false} onPress={() => onChange({ sets: exercise.sets.slice(0, -1) })} testID="exercise-remove-set" /> : null}
          <ListRow title={t("entry.sets.remove")} danger chevron={false} last onPress={onRemove} testID="exercise-remove" />
        </View>
      </View>
    </LocalSheet>
  );
}

/** Reps left in the tank, from 0 to 4 and more; the effort of the set (RPE) says the same thing the other way round. */
function Reserve({ n, value, onChange }: { n: number; value: string; onChange: (v: string) => void }) {
  const left = num(value);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 6 }} accessibilityLabel={t("session.exEditor.setRir", { n })}>
      <Txt as="label" style={{ minWidth: 58 }}>{t("ui.series.name", { n })}</Txt>
      {[0, 1, 2, 3, 4].map((r) => <Chip key={r} testID={`set-${n - 1}-rir-${r}`} label={r === 4 ? "4+" : String(r)} selected={left !== null && (r === 4 ? left >= 4 : left === r)} onPress={() => onChange(left === r ? "" : String(r))} />)}
      {left !== null ? <Txt as="secondary">{t("entry.sets.rpe", { n: Math.max(1, 10 - left) })}</Txt> : null}
    </View>
  );
}

/** The name of an exercise: what this person does first, then the common ones, or any other words. */
function ExerciseSearch({ own, common, bodyweight, onPick, onClose }: { own: string[]; common: string[]; bodyweight: boolean; onPick: (name: string) => void; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const all = useMemo(() => {
    const seen = new Set<string>();
    return [...own, ...common].filter((n) => { const k = exerciseKey(n); return k && !seen.has(k) && !!seen.add(k); });
  }, [own, common]);
  const words = exerciseKey(query);
  const found = words ? all.filter((n) => exerciseKey(exerciseLabel(n)).includes(words) || exerciseKey(n).includes(words)) : all;
  const exact = found.some((n) => exerciseKey(exerciseLabel(n)) === words);
  const free = exerciseFromInput(query.trim().slice(0, 80));
  return (
    <LocalSheet tall visible onClose={onClose} title={t(bodyweight ? "entry.sets.chooseMove" : "entry.sets.choose")}>
      <SearchField label={t(bodyweight ? "entry.sets.searchMove" : "entry.sets.search")} value={query} onChangeText={setQuery} autoFocus maxLength={80} testID="exercise-search" onSubmitEditing={() => { if (free) onPick(found[0] ?? free); }} />
      {words && !exact ? <ListRow title={t("entry.sets.use", { name: query.trim() })} chevron={false} onPress={() => onPick(free)} testID="exercise-use" /> : null}
      {found.map((n, i) => <ListRow key={n} testID={`exercise-result-${i}`} title={exerciseLabel(n)} chevron={false} last={i === found.length - 1} onPress={() => onPick(n)} />)}
    </LocalSheet>
  );
}
