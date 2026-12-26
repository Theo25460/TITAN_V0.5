/* Ce qui manque à une analyse par discipline pour comparer (F2) : une phrase par groupe, jamais un reproche. La règle est celle du module
   commun (DisciplineAnalysis.need), les mots sont ceux du site (js/app/discipline.js). */
import { DisciplineAnalysis, type AnalysisView } from "../core";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";

export function cequiManque(vue: AnalysisView | null): string {
  const b = DisciplineAnalysis.need(vue);
  if (!b) return "";
  if (b.code === "duration") return t("progres.manque.duration");
  if (b.code === "grade") return t("progres.manque.grade");
  // i18n-dynamic: "progres.manque.none."
  if (b.code === "none") return t(`progres.manque.none.${b.discipline}` as MessageKey);
  const count = b.want - b.have;
  // i18n-dynamic: "progres.manque.current."
  if (b.code === "current") return t(`progres.manque.current.${b.discipline}` as MessageKey, { count });
  // i18n-dynamic: "progres.manque.reference."
  return t(`progres.manque.reference.${b.discipline}` as MessageKey, { count });
}
