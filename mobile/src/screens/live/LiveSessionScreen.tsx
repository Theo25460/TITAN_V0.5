import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect } from "react";
import { View } from "react-native";
import { useOwner } from "../../data/auth";
import { useLiveFlag, useLiveFlagKnown } from "../../data/live";
import { t } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { colors } from "../../theme/tokens";
import { EffortScreen, type EffortNavigation } from "./EffortScreen";

type Props = NativeStackScreenProps<RootParams, "LiveSession">;

/** B2 (critique C-01): titan://seance-live/<sport> is a public scheme, so the screen itself honours screens.live. Closed flag → « Nouvelle
    séance », as before the link existed; while the flag is unread, nothing is started. */
export function LiveSessionGate(props: Props) {
  const owner = useOwner();
  const enabled = useLiveFlag();
  const known = useLiveFlagKnown(owner);
  const { navigation } = props;
  useEffect(() => {
    if (known && !enabled) navigation.replace("Tabs", { screen: "Record" });
  }, [known, enabled, navigation]);
  if (!enabled) return <View style={{ flex: 1, backgroundColor: colors.bg }} accessibilityLabel={t("live.session.gateA11y")} testID="live-gate" />;
  return <LiveSessionScreen {...props} />;
}

export { CONTROL_MIN as LIVE_CONTROL_MIN } from "./Controls";

export function LiveSessionScreen({ navigation, route }: Props) {
  // The settings of « Démarrer » are an object; a text here comes from a link, and a link starts nothing.
  const { sport, start } = route.params;
  return <EffortScreen navigation={navigation as unknown as EffortNavigation} sport={sport} start={typeof start?.intent === "string" ? start : undefined} engine />;
}
