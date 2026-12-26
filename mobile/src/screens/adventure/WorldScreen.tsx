import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { t } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { IconButton } from "../../ui/Button";
import { AdventureMap } from "./AdventureMap";

const back = (navigation: { goBack: () => void }) => <IconButton icon="chevronLeft" label={t("common.back")} onPress={navigation.goBack} testID="map-back" />;

/** One world, opened by a link, a news item or Accueil: the same map, with the way back. */
export const WorldScreen = ({ navigation, route }: NativeStackScreenProps<RootParams, "World">) => <AdventureMap opened={route.params.id} before={back(navigation)} />;
/** The places found on foot, opened by a link or the steps card: they are on the map, their sheet is already open. */
export const SentiersScreen = ({ navigation }: NativeStackScreenProps<RootParams, "Sentiers">) => <AdventureMap places before={back(navigation)} />;
