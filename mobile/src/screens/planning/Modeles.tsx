/* Trois programmes prêts, quand rien n'est prévu (PLA-04) : un toucher ouvre les trois questions, déjà remplies. */
import { Sports } from "../../core";
import type { Programmes, Rythme } from "../../core/planning";
import { t } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { shortSport } from "../../lib/repeat";
import { ListRow } from "../../ui/Rows";
import { VisuelSport } from "./Commun";

type Modele = ReturnType<typeof Programmes.modeles>[number];
// i18n-dynamic: "programme.modeles."
export const nomModele = (m: { rythme: Rythme; sport: string }) => (m.rythme === "endurance" && Sports.unitOf(m.sport) !== "km" ? t("programme.modeleLongue") : t(`programme.modeles.${m.rythme}` as MessageKey));
/** suite : d'autres rangées suivent, le trait reste sous la dernière. */
export const Modeles = ({ liste, suite = false, onChoisir }: { liste: Modele[]; suite?: boolean; onChoisir: (rythme: Rythme) => void }) => liste.map((m, i) => (
  <ListRow key={m.rythme} visual={<VisuelSport sport={m.sport} />} title={nomModele(m)} detail={t("programme.modeleDetail", { sport: shortSport(m.sport), count: m.semaines })} last={!suite && i === liste.length - 1} onPress={() => onChoisir(m.rythme)} testID={`modele-${m.rythme}`} />
));
