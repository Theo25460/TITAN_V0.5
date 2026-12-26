/* R7: the agreement on health data, asked before the first value and never again once answered. */
import { Alert } from "../components/Dialog";
import { accords, answerHealth } from "../data/accords";
import { t } from "../i18n";

/** true: agreed. false: refused, and kept with its date. null: closed without an answer, nothing is written. */
export function askHealth(): Promise<boolean | null> {
  if (accords.get().healthAgreed) return Promise.resolve(true);
  return new Promise((resolve) => {
    const answer = (yes: boolean) => async () => { try { await answerHealth(yes); resolve(yes); } catch { resolve(null); } };
    Alert.alert(t("accords.health.title"), `${t("accords.health.text")}\n\n${t("accords.health.after")}`, [
      { text: t("accords.health.yes"), onPress: answer(true) },
      { text: t("accords.health.no"), onPress: answer(false) },
    ], { onDismiss: () => resolve(null) });
  });
}
