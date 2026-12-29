/* The day of a maintenance, one line under the title says so, and leads to the list behind the bell. Nothing else ever shows here. */
import { NavigationContext, NavigationRouteContext } from "@react-navigation/native";
import { useContext } from "react";
import { StyleSheet, View } from "react-native";
import { useAnnonces } from "../data/annonces";
import { t } from "../i18n";
import { colors } from "../theme/tokens";
import { TARGET } from "../ui/Button";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";

export function AnnonceBanner() {
  const a = useAnnonces().find((x) => x.bandeau);
  return a ? <Ligne titre={a.titre} /> : null;
}
function Ligne({ titre }: { titre: string }) {
  const navigation = useContext(NavigationContext) as unknown as { navigate(name: string): void } | undefined, ici = useContext(NavigationRouteContext)?.name === "Inbox";
  const mots = <><Icon name="info" size={16} color={colors.warn} /><T variant="label" color={colors.warn} style={styles.titre}>{titre}</T></>;
  if (ici || !navigation) return <View style={styles.bar} testID="annonce-bandeau">{mots}</View>;
  return <Tap onPress={() => navigation.navigate("Inbox")} accessibilityLabel={`${titre}. ${t("common.inbox.see")}`} style={styles.bar} testID="annonce-bandeau">{mots}<T variant="label" color={colors.warn}>{t("common.inbox.see")}</T></Tap>;
}
const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 8, alignItems: "center", minHeight: TARGET, paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.warnSoft },
  titre: { flex: 1 },
});
