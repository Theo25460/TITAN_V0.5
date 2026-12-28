/* F24 — the two ways into the hamlet: a line on Accueil, and a button beside the tools of the map. Nothing while the flag is closed. */
import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";
import { direAttente } from "../../components/AttenteJournal";
import { Icon } from "../../components/Icon";
import { useHameau } from "../../data/hameau";
import { t } from "../../i18n";
import { ditHameau as dit } from "../../i18n/hameau";
import { colors } from "../../theme/tokens";
import { IconButton } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { direBouge, nomVillage } from "./Village";

export function RangeeHameau() {
  const vue = useHameau(), navigation = useNavigation();
  // A first whole reading keeps what the history has earned: nothing is announced to someone who already had it.
  useEffect(() => { vue?.retenir(); }, [vue]);
  if (!vue) return null;
  const { etat, neuf, attente } = vue;
  const detail = attente ? direAttente(attente) : neuf ? direBouge(neuf) : etat.reste !== null && etat.suivant ? t("hameau.reste", { count: etat.reste, suite: dit(`suite.${etat.suivant}`) }) : dit(`etat.${etat.id}`);
  return <ListRow visual={<Icon name="home" size={24} color={colors.tx2} />} title={nomVillage(etat)} detail={detail} onPress={() => navigation.navigate("Hameau")} testID="accueil-hameau" />;
}

export function BoutonHameau() {
  const vue = useHameau(), navigation = useNavigation();
  return vue ? <IconButton icon="home" label={nomVillage(vue.etat)} dot={!!vue.neuf} onPress={() => navigation.navigate("Hameau")} testID="carte-hameau" /> : null;
}
