/* R7: the agreement on health data, asked before the first value and never again once answered. The age comes first when it is missing:
   a new health value is noted from 15 (js/app/accords-compte.js does the same on the website). */
import { Alert } from "../components/Dialog";
import { ageName } from "../components/AgeChoice";
import { Accords, type AgeBand } from "../core";
import { accords, answerHealth, declareAge } from "../data/accords";
import { t } from "../i18n";

/** The band, once written on the account. null: closed, or not written (it is said). */
function askAge(): Promise<AgeBand | null> {
  return new Promise((resolve) => {
    const say = (band: AgeBand) => async () => {
      try { await declareAge(band); resolve(band); } catch { Alert.alert(t("accords.age.title"), t("accords.age.failed")); resolve(null); }
    };
    Alert.alert(t("accords.age.first"), undefined, Accords.TRANCHES.map((band) => ({ text: ageName(band), onPress: say(band) })), { onDismiss: () => resolve(null) });
  });
}

/** true: agreed. false: refused, and kept with its date, or before 15. null: closed without an answer, nothing is written. */
export async function askHealth(): Promise<boolean | null> {
  const { owner } = accords.get();
  if (accords.get().healthRight === "age" && (!(await askAge()) || accords.get().owner !== owner)) return null;
  if (accords.get().healthRight !== "yes") { Alert.alert(t("accords.health.setting"), t("accords.health.fifteen")); return false; }
  if (accords.get().healthAgreed) return true;
  return new Promise((resolve) => {
    const answer = (yes: boolean) => async () => { try { await answerHealth(yes); resolve(yes); } catch { resolve(null); } };
    Alert.alert(t("accords.health.title"), `${t("accords.health.text")}\n\n${t("accords.health.after")}`, [
      { text: t("accords.health.yes"), onPress: answer(true) },
      { text: t("accords.health.no"), onPress: answer(false) },
    ], { onDismiss: () => resolve(null) });
  });
}
