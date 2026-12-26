/* What a session in progress counts, sport by sport (L2): one button on the effort screen, one sheet when there is something to say about
   it (the weight of a set, the grade of an attempt), nothing otherwise. The engine receives the same beats as before. */
import { useState } from "react";
import { View } from "react-native";
import { LiveEngine, LiveVoies, type LiveConfig, type LiveInput, type LiveState, type LiveView } from "../../core/live";
import { exerciseKey } from "../../core/session";
import { t } from "../../i18n";
import { beatWord, capital } from "../../lib/direct";
import { typed } from "../../lib/entry";
import { liveLine } from "../../lib/liveCompanion";
import { Button, ButtonRow } from "../../ui/Button";
import { Chip, FieldRow, MeasureField, TextField } from "../../ui/Controls";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import type { SideAction } from "./Controls";

const number = (s: string) => Number(s.replace(",", ".")) || 0;
type Send = (input: LiveInput) => void;

/** « Tour » for a practice without a count of its own, one large button like the pause; never where TITAN stays silent (a cliff, a track). */
const LAPS = ["route", "rounds"];

/** The third button. `sheet` opens what must be written; null: this practice counts nothing during the effort. */
export function useLog(state: LiveState | null, view: LiveView | null, send: Send): { action: SideAction | null; sheet: React.ReactNode } {
  const [open, setOpen] = useState(false);
  const config = state ? LiveVoies.resolve(state.sport) : null;
  if (!state || !view || !config) return { action: null, sheet: null };
  const word = capital(beatWord(config.beat, false));
  const silent = !view.tapsAllowed;
  const ask = (testID: string): SideAction => ({ label: word, icon: "plus", onPress: () => setOpen(true), disabled: silent, testID });
  const count = (kind: string, testID: string): SideAction => ({ label: word, icon: "check", onPress: () => send({ type: "beat", kind }), disabled: silent, accessibilityHint: silent ? t("live.go.paused") : undefined, testID });
  const close = () => setOpen(false);
  const props = { state, view, config, send, open, close, word };
  if (config.panel === "sets") return { action: ask("live-set"), sheet: <SetSheet {...props} /> };
  if (config.panel === "wall") return { action: ask("live-try"), sheet: <WallSheet {...props} /> };
  if (config.voie === "stade") return { action: ask("live-try"), sheet: <MarkSheet {...props} /> };
  if (config.voie === "cible") return { action: { ...ask("live-end"), disabled: false }, sheet: <EndSheet {...props} /> };
  if (config.voie === "joute") return { action: { ...ask("live-score"), label: t("live.log.score") }, sheet: <ScoreSheet {...props} /> };
  if (config.voie === "scene") return { action: ask("live-run"), sheet: <RunSheet {...props} /> };
  if (config.voie === "dojo") return { action: { ...ask("live-note"), label: t("live.log.note"), icon: "edit" }, sheet: <TechniqueSheet {...props} /> };
  if (config.voie === "escouade") return { action: count("period", "live-period"), sheet: null };
  if (config.panel === "legs") return { action: count("leg", "live-leg"), sheet: null };
  if (LAPS.includes(config.panel) && view.safety !== "aucune") return { action: { label: t("live.go.lap"), icon: "flag", onPress: () => send({ type: "beat", kind: "lap" }), disabled: state.status !== "active", testID: "live-lap" }, sheet: null };
  return { action: null, sheet: null };
}

type SheetProps = { state: LiveState; view: LiveView; config: LiveConfig; send: Send; open: boolean; close: () => void; word: string };

/** The exercises of the last sessions, the most recent first. */
const knownOf = (state: LiveState): string[] => {
  const reference = state.reference as { exercises?: Record<string, { name?: string }> } | null | undefined;
  const known = (state.known as { exercises?: string[] } | undefined)?.exercises ?? [];
  return [...new Set([...state.beats.filter((b) => b.kind === "set").map((b) => String(b.data.exercise ?? "")).reverse(), ...Object.values(reference?.exercises ?? {}).map((e) => e.name ?? ""), ...known.slice().reverse()].filter(Boolean))];
};

/** The set shown in grey: the one before it in this session, otherwise the best one of the last time. */
function beforeOf(state: LiveState, name: string): { load: number; reps: number } | null {
  const same = (other: unknown) => !!name.trim() && exerciseKey(String(other ?? "")) === exerciseKey(name);
  const set = state.beats.filter((b) => b.kind === "set" && same(b.data.exercise)).at(-1)?.data;
  if (set) return { load: Number(set.load) || 0, reps: Number(set.reps) || 0 };
  const reference = (state.reference as { exercises?: Record<string, { name?: string; load?: number; reps: number }> } | null | undefined)?.exercises ?? {};
  const last = Object.entries(reference).find(([key, e]) => same(e.name ?? key))?.[1];
  return last ? { load: last.load ?? 0, reps: last.reps } : null;
}

function SetSheet({ state, config, send, open, close }: SheetProps) {
  const known = knownOf(state);
  const [exercise, setExercise] = useState<string | null>(null);
  const [reps, setReps] = useState("");
  const [load, setLoad] = useState("");
  const [rir, setRir] = useState<number | null>(2);
  const [missing, setMissing] = useState(false);
  const name = exercise ?? known[0] ?? "";
  const hold = config.voie === "corps";
  // A sport fact for every intention; the step above it only exists when « Me dépasser » was chosen (the engine decides).
  const ref = LiveEngine.referenceFor(state, name);
  const sets = state.beats.filter((b) => b.kind === "set").length;
  const before = beforeOf(state, name);
  // As in the form: an empty set copies what is shown in grey (the set before it, or the last time).
  const add = () => {
    const done = { reps: number(reps) || (before?.reps ?? 0), load: load ? number(load) : reps ? 0 : before?.load ?? 0 };
    if (!done.reps) return setMissing(true);
    send({ type: "beat", kind: "set", data: { exercise: name.trim().slice(0, 40) || t("live.log.exercise"), reps: done.reps, ...(done.load ? { load: done.load } : {}), ...(rir !== null ? { rir } : {}) } });
    setMissing(false);
    close();
  };
  return (
    <LocalSheet visible={open} onClose={close} title={t("live.log.setN", { n: sets + 1 })} footer={<Button session label={t("live.log.addSet")} onPress={add} testID="live-log-set" />}>
      <View style={{ gap: 20 }}>
        <View style={{ gap: 4 }}>
          <TextField label={t("live.log.exercise")} value={name} onChangeText={setExercise} placeholder={hold ? t("live.panel.exerciseBodyweight") : t("live.panel.exerciseWeighted")} testID="live-exercise" />
          {ref ? <Txt as="secondary" testID="live-ref">{t("live.log.last", { last: liveLine(ref.last).text })}</Txt> : null}
          {ref?.suggest ? <Txt as="secondary" testID="live-ref-suggest">{t("live.log.next", { next: liveLine(ref.suggest).text })}</Txt> : null}
          {known.length > 1 ? <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 8 }}>{known.slice(0, 4).map((k) => <Chip key={k} label={k} selected={k === name} onPress={() => setExercise(k)} />)}</View> : null}
        </View>
        <FieldRow>
          {hold ? null : <MeasureField label={t("live.log.load")} unit="kg" value={load} placeholder={before?.load ? typed(before.load) : undefined} onChangeText={setLoad} keyboardType="decimal-pad" testID="live-load" />}
          <MeasureField label={hold ? t("live.panel.repsOrSeconds") : t("live.log.reps")} value={reps} placeholder={before ? String(before.reps) : undefined} onChangeText={(v) => { setReps(v); setMissing(false); }} keyboardType="number-pad" error={missing ? t("live.log.repsMissing") : undefined} testID="live-reps" />
        </FieldRow>
        <View>
          <Txt as="secondary">{t("live.log.spare")}</Txt>
          <View style={{ flexDirection: "row", columnGap: 8 }}>
            {[0, 1, 2, 3, 4].map((r) => <Chip key={r} label={r === 4 ? "4+" : String(r)} selected={rir === r} onPress={() => setRir(rir === r ? null : r)} testID={`live-rir-${r}`} />)}
          </View>
        </View>
      </View>
    </LocalSheet>
  );
}

function WallSheet({ send, open, close, word }: SheetProps) {
  const [grade, setGrade] = useState("");
  const [project, setProject] = useState(false);
  const log = (result: "flash" | "send" | "fall") => { send({ type: "beat", kind: "attempt", data: { result, grade: grade.trim().slice(0, 8), project } }); close(); };
  return (
    <LocalSheet visible={open} onClose={close} title={word}>
      <View style={{ gap: 20 }}>
        <TextField label={t("live.log.grade")} value={grade} onChangeText={setGrade} autoCapitalize="none" placeholder="6a, V3" testID="live-grade" />
        <View style={{ flexDirection: "row" }}><Chip label={t("live.log.project")} selected={project} onPress={() => setProject(!project)} testID="live-project" /></View>
        <View style={{ gap: 12 }}>
          <Button session label={t("live.log.sent")} onPress={() => log("send")} testID="live-send" />
          <ButtonRow buttons={[{ kind: "secondary", label: t("live.log.flash"), onPress: () => log("flash"), testID: "live-flash" }, { kind: "secondary", label: t("live.log.fall"), onPress: () => log("fall"), testID: "live-fall" }]} />
        </View>
      </View>
    </LocalSheet>
  );
}

function MarkSheet({ send, open, close, word }: SheetProps) {
  const [mark, setMark] = useState("");
  const log = () => { send({ type: "beat", kind: "attempt", data: mark ? { mark: number(mark) } : {} }); setMark(""); close(); };
  return (
    <LocalSheet visible={open} onClose={close} title={word} footer={<Button session label={t("live.log.add")} onPress={log} testID="live-attempt" />}>
      <MeasureField label={t("live.log.mark")} value={mark} onChangeText={setMark} keyboardType="decimal-pad" testID="live-mark" />
    </LocalSheet>
  );
}

function EndSheet({ send, open, close, word }: SheetProps) {
  const [score, setScore] = useState("");
  const log = () => { const s = Number(score.replace(",", ".")); send({ type: "beat", kind: "end", data: Number.isFinite(s) && score ? { score: s } : {} }); setScore(""); close(); };
  return (
    <LocalSheet visible={open} onClose={close} title={word} footer={<Button session label={t("live.log.add")} onPress={log} testID="live-end-add" />}>
      <MeasureField label={t("live.log.scoreOptional")} value={score} onChangeText={setScore} keyboardType="decimal-pad" testID="live-end-score" />
    </LocalSheet>
  );
}

function RunSheet({ send, open, close, word }: SheetProps) {
  const log = (clean: boolean) => { send({ type: "beat", kind: "routine", data: { clean } }); close(); };
  return (
    <LocalSheet visible={open} onClose={close} title={word}>
      <ButtonRow buttons={[{ kind: "secondary", label: t("live.log.runWhole"), onPress: () => log(true), testID: "live-routine-clean" }, { kind: "secondary", label: t("live.log.runParts"), onPress: () => log(false), testID: "live-routine" }]} />
    </LocalSheet>
  );
}

function TechniqueSheet({ send, open, close }: SheetProps) {
  const [note, setNote] = useState("");
  const log = () => { if (note.trim()) send({ type: "field", id: "technique_note", value: note.trim().slice(0, 40) }); setNote(""); close(); };
  return (
    <LocalSheet visible={open} onClose={close} title={t("live.log.technique")} footer={<Button session label={t("live.log.add")} onPress={log} testID="live-note-add" />}>
      <TextField label={t("live.log.technique")} value={note} onChangeText={setNote} placeholder="Jab-cross, o-soto-gari" testID="live-technique" />
    </LocalSheet>
  );
}

/** Points and games: the sheet stays open, a rally is counted in one touch. */
function ScoreSheet({ view, send, open, close, word }: SheetProps) {
  const won = Number(view.fields.pointsWon || 0), lost = Number(view.fields.pointsLost || 0);
  return (
    <LocalSheet visible={open} onClose={close} title={t("live.log.score")}>
      <View style={{ gap: 12 }}>
        <Txt as="figureBig" center accessibilityLabel={t("live.log.pointsA11y", { won, lost })} testID="live-points">{`${won}–${lost}`}</Txt>
        <ButtonRow buttons={[{ kind: "secondary", label: t("live.log.pointMine"), onPress: () => send({ type: "beat", kind: "point", data: { won: true } }), testID: "live-point-won" }, { kind: "secondary", label: t("live.log.pointTheirs"), onPress: () => send({ type: "beat", kind: "point", data: { won: false } }), testID: "live-point-lost" }]} />
        <ButtonRow buttons={[{ kind: "text", label: t("live.log.gameWon", { game: word }), onPress: () => send({ type: "beat", kind: "game", data: { won: true, trailing: lost > won } }), testID: "live-game-won" }, { kind: "text", label: t("live.log.gameLost", { game: word }), onPress: () => send({ type: "beat", kind: "game", data: { won: false } }), testID: "live-game-lost" }]} />
      </View>
    </LocalSheet>
  );
}
