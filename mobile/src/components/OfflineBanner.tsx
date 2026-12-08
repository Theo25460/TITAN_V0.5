import { StyleSheet, View } from "react-native";
import { useOnline } from "../lib/network";
import { colors, radius } from "../theme/tokens";
import { Icon } from "./Icon";
import { T } from "./Text";
import { t } from "../i18n";

const offlineText = () => t("common.offlineBanner");

/** `compact` (B2, GPS outing): one line that never wraps, for the fixed state slot of a screen whose figures must not move;
    a screen reader still hears the whole sentence. */
export function OfflineBanner({ compact = false }: { compact?: boolean } = {}) {
  const online = useOnline();
  if (online) return null;
  if (compact)
    return (
      <View style={styles.chip} accessible accessibilityRole="alert" accessibilityLabel={offlineText()} accessibilityLiveRegion="polite" testID="offline-banner">
        <Icon name="offline" size={14} color={colors.warn} />
        <T variant="caption" color={colors.warn} numberOfLines={1}>{t("common.offline")}</T>
      </View>
    );
  return (
    <View style={styles.bar} accessibilityRole="alert" accessibilityLiveRegion="polite" testID="offline-banner">
      <Icon name="offline" size={16} color={colors.warn} />
      <T variant="caption" color={colors.warn} style={{ flex: 1 }}>
        {offlineText()}
      </T>
    </View>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.warnSoft, borderBottomWidth: 1, borderBottomColor: "rgba(240,162,74,0.3)" },
  chip: { flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.r1, backgroundColor: colors.warnSoft, flexShrink: 0 },
});
