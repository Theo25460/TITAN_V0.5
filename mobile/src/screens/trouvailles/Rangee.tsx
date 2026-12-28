/* F25 — the way in, on Accueil and in the notebook: the last find not seen yet, else the next one. Nothing while the flag is closed. */
import { useNavigation } from "@react-navigation/native";
import { direAttente } from "../../components/AttenteJournal";
import { Icon } from "../../components/Icon";
import { Trouvailles } from "../../core/trouvailles";
import { type VueTrouvailles } from "../../data/trouvailles";
import { t } from "../../i18n";
import { ditTrouvaille as dit } from "../../i18n/trouvailles";
import { colors } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";
import { compter, nomDe } from "./dire";
import { Vignette } from "./Images";

export function LigneTrouvailles({ vue, last = false }: { vue: VueTrouvailles; last?: boolean }) {
  const navigation = useNavigation();
  const { etat: { carnet }, neuves, attente } = vue, neuve = attente ? undefined : neuves.at(-1), [suite] = attente ? [] : Trouvailles.aChercher(carnet), id = neuve ?? suite?.id;
  const detail = attente ? direAttente(attente) : neuve ? nomDe(neuve) : suite?.dans ? dit("bientot", { count: suite.dans, nom: nomDe(suite.id) }) : compter({ eues: carnet.total, sur: carnet.sur });
  return <ListRow visual={id ? <Vignette id={id} ombre={!neuve} /> : <Icon name="journal" size={24} color={colors.tx2} />} visualWidth={id ? 56 : 44} title={t(neuve ? "trouvailles.nouvelle" : "trouvailles.titre")} detail={detail} last={last} onPress={() => navigation.navigate("Trouvailles")} testID="ligne-trouvailles" />;
}
