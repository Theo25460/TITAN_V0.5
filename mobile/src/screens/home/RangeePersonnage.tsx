/* F23 — le petit rappel de l'Accueil : le personnage, ce qui vient, et le chemin vers le Profil. Rien tant que le drapeau est fermé. */
import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";
import { Figurine, pieceDite, PlaceFigurine } from "../../components/Personnage";
import { direAttente } from "../../components/AttenteJournal";
import { usePersonnage } from "../../data/personnage";
import { t } from "../../i18n";
import { ListRow } from "../../ui/Rows";

export function RangeePersonnage() {
  const vue = usePersonnage(), navigation = useNavigation();
  // Une première lecture complète retient ce que l'historique a gagné : rien ne s'annonce à quelqu'un qui le portait déjà.
  useEffect(() => { vue?.retenir(); }, [vue]);
  if (!vue) return null;
  const { etat, look, neuve, attente } = vue;
  const note = attente ? direAttente(attente) : !etat.entier ? undefined : neuve ? t("personnage.gagnee", { piece: pieceDite(neuve) }) : etat.suivante ? t("personnage.reste", { count: etat.suivante.reste }) : t("personnage.toutes");
  return <ListRow visual={attente ? <PlaceFigurine width={48} height={60} /> : <Figurine etat={etat} look={look} width={48} height={60} muet />} visualWidth={48} title={t("personnage.titre")} note={note} onPress={() => navigation.navigate("Profile")} testID="accueil-personnage" />;
}
