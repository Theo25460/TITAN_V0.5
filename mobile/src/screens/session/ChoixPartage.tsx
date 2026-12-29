/* « Partager » : une image, ou ses amis. La même feuille après une séance et sur la page d'une sortie ; un tracé à montrer passe par PartageTrace (F41). */
import { useState } from "react";
import { useNomAvant } from "../../components/ChoisirNom";
import { Icon } from "../../components/Icon";
import { useToast } from "../../components/Toast";
import { sessionMetrics } from "../../core/moment";
import type { ApercuTrace } from "../../core/traceAmis";
import type { TrainingLog } from "../../core/types";
import { type ChoixTrace, usePartageTrace } from "../../data/tracesAmis";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { nomSeance } from "../../lib/structure";
import { colors } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { PartageTrace } from "./PartageTrace";

/** « Course à pied, 8,2 km, 1 h, 7:19 /km » : ce que dit le partage d'une séance. */
export const titrePartage = (log: TrainingLog) => `${nomSeance(log)}, ${sessionMetrics(log).filter(([k]) => k !== t("session.metric.rpe")).slice(0, 3).map(([, v]) => v).join(", ")}`;

type Props = {
  owner: string; /** La séance dont le tracé peut se montrer, ou null : un record, une séance non confirmée. */ seance: string | null; visible: boolean; onClose: () => void; onImage: () => void;
  /** Envoie le partage, avec le tracé choisi ou sans ; lève l'erreur du serveur. */ onShare: (trace: ChoixTrace | null) => Promise<void>;
};
export function ChoixPartage({ owner, seance, visible, onClose, onImage, onShare }: Props) {
  const nommer = useNomAvant(owner), demander = usePartageTrace(owner, seance, visible), toast = useToast(), [trace, setTrace] = useState<ApercuTrace | null>(null);
  const amis = async () => {
    onClose();
    if (!(await nommer())) return;
    const d = await demander();
    if (d) { setTrace(d); return; }
    try { await onShare(null); } catch (e) { toast({ kind: "err", title: t("session.result.shareFailed"), message: errorMessage(e) }); }
  };
  return (
    <>
      <LocalSheet visible={visible} onClose={onClose} title={t("entry.result.share")}>
        <ListRow visual={<Icon name="share" size={24} color={colors.tx} />} title={t("entry.result.image")} detail={t("entry.result.imageDetail")} onPress={onImage} testID="share-image" />
        <ListRow visual={<Icon name="group" size={24} color={colors.tx} />} title={t("entry.result.friends")} detail={t("entry.result.friendsDetail")} last onPress={() => { void amis(); }} testID="share-friends" />
      </LocalSheet>
      <PartageTrace apercu={trace} onShare={onShare} onClose={() => setTrace(null)} />
    </>
  );
}
