/* Les routines de musculation, dans le formulaire et sur leur page : remplir la séance avec l'une d'elles, garder les exercices remplis sous un
   nom. Les mêmes que sur le site (js/app/seance.js), dans le même compte. */
import { randomUUID } from "expo-crypto";
import { useRef, useState } from "react";
import { View } from "react-native";
import { Nommer } from "../../components/Nommer";
import { ROUTINE_NAME_MAX, routineExercises, type Routine } from "../../core/routines";
import type { ExerciseDraft } from "../../core/session";
import { useProfile, usePrefs } from "../../data/hooks";
import { routineLimit, useSaveRoutine, type RoutineOutcome } from "../../data/routines";
import { t } from "../../i18n";
import { Button } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";

/** Pourquoi rien n'a changé. */
export const routineRefusal = (outcome: Exclude<RoutineOutcome, "done">, limit: number) =>
  outcome === "full" ? t("routines.pleine", { n: limit }) : outcome === "taken" ? t("routines.prise") : outcome === "offline" ? t("routines.horsLigne") : t("routines.nonGardee");

/** Une routine et ses exercices, dans une liste. */
export const RoutineRow = ({ r, onPress, last }: { r: Routine; onPress: () => void; last: boolean }) => (
  <ListRow title={r.label} detail={t("session.row.exercises", { count: r.exercises.length })} onPress={onPress} last={last} testID={`routine-${r.id}`} />
);

export function RoutineTools({ exercises, fill, onFill, onManage, keep = true }: { /** N2 : « Garder comme modèle » prend la place de « Garder comme routine », sauf pour qui a déjà des routines : elles se modifient encore. */ keep?: boolean; exercises: ExerciseDraft[]; /** Les exercices d'une routine, écrits comme on les tape. */ fill: (r: Routine) => ExerciseDraft[]; onFill: (exercises: ExerciseDraft[]) => void; onManage: () => void }) {
  const { routines } = usePrefs(), profile = useProfile().data;
  const say = useMessage();
  const [list, setList] = useState(false), [naming, setNaming] = useState(false);
  const last = useRef("");
  const filled = routineExercises(exercises).length > 0, keeps = filled && (keep || routines.length > 0);
  if (!routines.length && !keeps) return null;
  const choose = (r: Routine) => {
    const before = exercises;
    setList(false);
    last.current = r.label;
    onFill(fill(r));
    // Ce qui était déjà tapé n'est jamais perdu d'un seul geste.
    say({ text: t("routines.chargee", { nom: r.label }), action: filled ? { label: t("routines.annuler"), onPress: () => onFill(before) } : undefined });
  };
  return (
    <View testID="routine-tools">
      {routines.length ? <Button kind="text" icon="weight" label={t("routines.titre")} onPress={() => setList(true)} testID="routines-open" /> : null}
      {keeps ? <Button kind="text" icon="plus" label={t("routines.garder")} onPress={() => setNaming(true)} testID="routine-keep" /> : null}
      <LocalSheet visible={list} onClose={() => setList(false)} title={t("routines.titre")} tall={routines.length > 6}>
        {routines.map((r) => <RoutineRow key={r.id} r={r} onPress={() => choose(r)} last={false} />)}
        <Button kind="text" label={t("routines.gerer")} onPress={() => { setList(false); onManage(); }} testID="routines-manage" />
      </LocalSheet>
      <LocalSheet visible={naming} onClose={() => setNaming(false)} title={t("routines.garder")}>
        {naming ? <KeepForm exercises={exercises} name={last.current} limit={routineLimit(profile)} onKept={(name) => { last.current = name; setNaming(false); say({ text: t("routines.gardee") }); }} /> : null}
      </LocalSheet>
    </View>
  );
}

/** Le même identifiant repart après une réponse perdue : la routine n'est jamais gardée deux fois. */
function KeepForm({ exercises, name, limit, onKept }: { exercises: ExerciseDraft[]; name: string; limit: number; onKept: (name: string) => void }) {
  const save = useSaveRoutine(), [id] = useState(() => randomUUID());
  const send = async (typed: string) => {
    const label = typed.trim();
    if (!label) return t("routines.sansNom");
    if (!routineExercises(exercises).length) return t("routines.vide");
    const outcome = await save.mutateAsync({ do: "keep", id, label, exercises });
    if (outcome !== "done") return routineRefusal(outcome, limit);
    onKept(label);
  };
  return <Nommer label={t("routines.nom")} bouton={t("routines.garderCourt")} depart={name} max={ROUTINE_NAME_MAX} envoyer={send} testID="routine-name" />;
}
