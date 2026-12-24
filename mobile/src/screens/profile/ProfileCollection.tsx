/* PROVISOIRE (L7) : les jalons du niveau et les lettres restent atteignables depuis le Profil jusqu'à ce que le Carnet (L5) les montre.
   Le dernier commit du lot retire ce fichier et sa ligne dans ProfileScreen.tsx, comme js/app/profil-collection.js sur le site. */
import { useNavigation } from "@react-navigation/native";
import { View } from "react-native";
import { Icon } from "../../components/Icon";
import { CareerMilestones } from "../../components/JourneyCard";
import { useAuth } from "../../data/auth";
import { t } from "../../i18n";
import { colors, layout } from "../../theme/tokens";
import { ListRow } from "../../ui/Rows";

export function ProfileCollection() {
  const navigation = useNavigation();
  const { owner } = useAuth();
  return (
    <View style={{ marginTop: layout.section, gap: 16 }} testID="profile-collection">
      <ListRow visual={<Icon name="send" size={24} color={colors.tx2} />} title={t("common.nav.capsules")} onPress={() => navigation.navigate("Capsules")} testID="profile-letters" last />
      <CareerMilestones owner={owner ?? ""} />
    </View>
  );
}
