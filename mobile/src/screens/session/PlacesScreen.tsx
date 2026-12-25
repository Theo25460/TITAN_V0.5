import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootParams } from "../../navigation/types";
import { RoutesScreen } from "./RoutesScreen";

/** « Mes points » (SEA-31): the map of my routes, opened on my points. The route stays, for every link that names it. */
export function PlacesScreen({ navigation }: NativeStackScreenProps<RootParams, "Places">) {
  return <RoutesScreen navigation={navigation} route={undefined} points />;
}
