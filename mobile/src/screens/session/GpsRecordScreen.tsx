import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { RootParams } from "../../navigation/types";
import { EffortScreen, type EffortNavigation } from "../live/EffortScreen";

/** An outing recorded with the GPS: the same screen as every session in progress (L2). This door is used by a route to follow, by an outing
    already waiting on this phone, and when the live engine is closed for the player (screens.live). */
export function GpsRecordScreen({ navigation, route }: NativeStackScreenProps<RootParams, "GpsRecord">) {
  return <EffortScreen navigation={navigation as unknown as EffortNavigation} sport={route.params.sport} start={route.params.start} follow={route.params.follow} engine={false} />;
}
