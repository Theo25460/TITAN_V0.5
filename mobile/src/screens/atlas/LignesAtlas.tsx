/* The lines of the Atlas in the notebook (N5): who carries it, what is carried, what was lived, and the quests of the week, which stood under the old map. */
import { useNavigation } from "@react-navigation/native";
import { View } from "react-native";
import { Format } from "../../core";
import { Atlas, dit } from "../../core/atlas";
import { useAtlas } from "../../data/atlas";
import { t } from "../../i18n";
import { ListRow } from "../../ui/Rows";
import { Mark } from "../adventure/sheets";
import { nomDe } from "./jeu";

export function LignesAtlas({ quetes, onQuetes }: { quetes: number; onQuetes: () => void }) {
  const navigation = useNavigation(), { vue } = useAtlas(), libres = vue ? Atlas.rangsLibres(vue.etat) : 0;
  return (
    <View testID="carnet-atlas">
      <ListRow visual={<Mark name="user" />} title={dit("perso.titre")} detail={vue ? nomDe(vue.etat.perso.nom) : undefined} alert={libres ? dit("perso.rangs", { count: libres }) : undefined} onPress={() => navigation.navigate("AtlasPersonnage")} testID="carnet-personnage" />
      <ListRow visual={<Mark name="gift" />} title={dit("sac.titre")} note={vue ? Format.number(vue.etat.objets.length) : undefined} onPress={() => navigation.navigate("AtlasSac")} testID="carnet-sac" />
      <ListRow visual={<Mark name="journal" />} title={dit("histoire.titre")} onPress={() => navigation.navigate("AtlasHistoire")} testID="carnet-histoire" />
      <ListRow last visual={<Mark name="flag" />} title={t("adventure.mission.allQuests")} note={quetes ? Format.number(quetes) : undefined} onPress={onQuetes} testID="carnet-quetes" />
    </View>
  );
}
