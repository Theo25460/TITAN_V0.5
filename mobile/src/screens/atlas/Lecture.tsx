/* A page of the Atlas opened from a link before the phone holds anything: it waits, or says that nothing answers. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, type ReactNode } from "react";
import { View } from "react-native";
import { Screen } from "../../components/Screen";
import { dit } from "../../core/atlas";
import { relireAtlas, useAtlas, useAtlasOuvert, type AtlasVue } from "../../data/atlas";
import { useOwner } from "../../data/auth";
import { t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { Button } from "../../ui/Button";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";

export function Lecture({ children }: { children: (vue: AtlasVue) => ReactNode }) {
  const owner = useOwner(), { vue } = useAtlas(), ouvert = useAtlasOuvert(), navigation = useNavigation();
  // A link kept from a time when the Atlas was open leads to Aventure, whatever Aventure shows now.
  useEffect(() => { if (!ouvert) navigation.navigate("Tabs", { screen: "Adventure" }); else if (!vue) void relireAtlas(owner); }, [owner, vue, ouvert, navigation]);
  return vue ? <>{children(vue)}</> : <Screen><Attente /></Screen>;
}
/** While nothing is known: bars, or one sentence and one button. */
export function Attente() {
  const owner = useOwner(), { statut } = useAtlas(), online = useOnline();
  return statut === "erreur" || statut === "ferme" || !online
    ? <View style={{ gap: 16 }}><Txt accessibilityRole="alert">{dit("fait.erreur")}</Txt><Button kind="secondary" label={t("common.retry")} onPress={() => relireAtlas(owner)} testID="atlas-reessayer" /></View>
    : <Skeleton rows={3} />;
}
