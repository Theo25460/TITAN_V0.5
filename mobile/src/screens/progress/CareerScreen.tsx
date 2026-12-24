/* La page Carrière n'existe plus : elle est la période « Depuis le début » de Statistiques (PRO-30). L'adresse reste, pour les liens anciens. */
import { useNavigation } from "@react-navigation/native";
import { useEffect } from "react";

export function CareerScreen() {
  const navigation = useNavigation();
  useEffect(() => { navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats", periode: "tout" } }); }, [navigation]);
  return null;
}
