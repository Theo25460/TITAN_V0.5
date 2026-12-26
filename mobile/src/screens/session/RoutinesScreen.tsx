/* Mes routines : les séances de musculation gardées sous un nom. En toucher une ouvre une séance déjà remplie. Cinq, vingt avec TITAN+ ; quand
   TITAN+ finit, celles qui dépassent restent là : elles s'ouvrent, se renomment et se suppriment. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Nommer } from "../../components/Nommer";
import { Screen } from "../../components/Screen";
import { ROUTINE_NAME_MAX, ROUTINES_MAX, type Routine } from "../../core/routines";
import { useProfile, usePrefs } from "../../data/hooks";
import { routineLimit, useSaveRoutine } from "../../data/routines";
import { t, useLocale } from "../../i18n";
import { offreVisible } from "../../lib/offreVisible";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { useMessage } from "../../ui/Message";
import { Attente } from "../../ui/Panne";
import { Empty, ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Txt } from "../../ui/Txt";
import { RoutineRow, routineRefusal } from "./RoutineTools";

const SPORT = "muscu_gym";
export function RoutinesScreen({ navigation }: NativeStackScreenProps<RootParams, "Routines">) {
  useLocale();
  const q = useProfile(), { routines } = usePrefs();
  const save = useSaveRoutine(), say = useMessage();
  const [act, setAct] = useState<{ r: Routine; what: "options" | "rename" | "remove" } | null>(null);
  const [refusal, setRefusal] = useState("");
  const limit = routineLimit(q.data), plus = q.data?.is_elite === true, n = routines.length;
  const close = () => { setAct(null); setRefusal(""); };
  const rename = async (r: Routine, typed: string) => {
    const label = typed.trim();
    if (!label) return t("routines.sansNom");
    const outcome = await save.mutateAsync({ do: "rename", id: r.id, label });
    if (outcome !== "done") return routineRefusal(outcome, limit);
    close();
    say({ text: t("routines.renommee") });
  };
  const remove = async (r: Routine) => {
    const outcome = await save.mutateAsync({ do: "remove", id: r.id });
    if (outcome !== "done") { setRefusal(routineRefusal(outcome, limit)); return; }
    close();
    say({ text: t("routines.supprimee") });
  };
  // Ce que l'offre change, dit seulement à qui a atteint sa limite.
  const offer = !plus && n >= ROUTINES_MAX.free && offreVisible(false);
  return (
    <Screen refreshing={q.isRefetching} onRefresh={() => void q.refetch()}>
      {q.data === undefined ? <Attente q={q} phrase={t("routines.erreur")} rows={3} /> : !n ? (
        <View style={{ gap: 8 }} testID="routines-empty">
          <Txt as="section">{t("routines.aucune")}</Txt>
          <Empty sentence={t("routines.aucuneAide")} action={t("routines.noter")} onAction={() => navigation.navigate("SessionForm", { sport: SPORT })} />
        </View>
      ) : (
        <View style={styles.list} testID="routines-list">
          {n > limit ? null : <Txt as="secondary" testID="routines-count">{t("routines.compte", { n, total: limit })}</Txt>}
          <View>
            {routines.map((r, k) => (
              <View key={r.id} style={styles.line}>
                <View style={{ flex: 1 }}><RoutineRow r={r} onPress={() => navigation.navigate("SessionForm", { sport: SPORT, routine: r.id })} last={k === n - 1} /></View>
                <IconButton icon="more" label={t("routines.options", { nom: r.label })} onPress={() => setAct({ r, what: "options" })} testID={`routine-options-${r.id}`} />
              </View>
            ))}
          </View>
          {offer ? (
            <View style={{ gap: 12 }} testID="routines-offer">
              <Txt as="secondary">{n > ROUTINES_MAX.free ? t("routines.conservees", { n }) : t("routines.limite", { n: ROUTINES_MAX.free, plus: ROUTINES_MAX.plus })}</Txt>
              <Button kind="secondary" label={t("analyses.voirPlus")} onPress={() => navigation.navigate("TitanPlus")} testID="routines-plus" />
            </View>
          ) : null}
        </View>
      )}
      <LocalSheet visible={!!act} onClose={close} title={!act ? "" : act.what === "remove" ? t("routines.supprimerTitre", { nom: act.r.label }) : act.what === "rename" ? t("routines.renommer") : act.r.label}>
        {act?.what === "options" ? (
          <View>
            <ListRow title={t("routines.renommer")} onPress={() => setAct({ ...act, what: "rename" })} testID="routine-rename" />
            <ListRow title={t("routines.supprimer")} danger chevron={false} onPress={() => setAct({ ...act, what: "remove" })} last testID="routine-remove" />
          </View>
        ) : act?.what === "rename" ? (
          <Nommer label={t("routines.nom")} bouton={t("routines.enregistrer")} depart={act.r.label} max={ROUTINE_NAME_MAX} envoyer={(name) => rename(act.r, name)} testID="routine-name" />
        ) : act ? (
          <View style={{ gap: 12 }}>
            <Txt>{t("routines.supprimerTexte")}</Txt>
            {refusal ? <Txt as="secondary" tone="error" accessibilityRole="alert">{refusal}</Txt> : null}
            <Button kind="danger" label={t("routines.supprimer")} loading={save.isPending} onPress={() => remove(act.r)} testID="routine-remove-yes" />
            <Button kind="text" label={t("common.cancel")} onPress={close} />
          </View>
        ) : null}
      </LocalSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({ list: { gap: layout.titleGap }, line: { flexDirection: "row", alignItems: "center" } });
