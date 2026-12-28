/* F24 — what a session changed in the hamlet, for the result screen: one line always, and the big scene only for a new state or someone who moves in.
   A small change has its line and waits in the village: a scene after every session would weary. The same choice as js/app/hameau.js. */
import { useMemo, type ComponentType } from "react";
import { Hameau } from "../../core/hameau";
import type { TrainingLog } from "../../core/types";
import { useHameau } from "../../data/hameau";
import { t } from "../../i18n";
import { ditHameau as dit, existeHameau } from "../../i18n/hameau";
import { SceneHameau } from "./Scene";
import { direBouge } from "./Village";

export type MomentHameau = { ligne: string; detail?: string; /** Absent for a small change. */ Scene?: ComponentType<{ onContinue: () => void; onClose: () => void }>; /** Called once, when the scene opens. */ vu?: () => void };
/** `log`: null until the server has confirmed the session. The caller keeps the first answer: what is noted as seen no longer changes it. */
export function useMomentHameau(log: TrainingLog | null, logs: TrainingLog[]): MomentHameau | null {
  const vue = useHameau();
  return useMemo(() => {
    const m = vue && log ? Hameau.mouvement(log, logs, vue.options) : null;
    if (!vue || !m || (m.genre === "habitant" && !existeHameau(`habitant.${m.id}.nom`))) return null;
    const etat = Hameau.etat(logs, vue.options), detail = etat.suivant && etat.reste !== null ? t("hameau.reste", { count: etat.reste, suite: dit(`suite.${etat.suivant}`) }) : undefined;
    if (m.genre === "geste") return { ligne: direBouge(m), detail };
    const { montrer } = vue;
    return { ligne: direBouge(m), detail, vu: () => montrer(etat, m), Scene: (props) => <SceneHameau etat={etat} mouvement={m} {...props} /> };
  }, [vue, log, logs]);
}
