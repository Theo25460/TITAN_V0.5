import { StyleSheet, View } from "react-native";
import { useOnline } from "../lib/network";
import { colors, radius } from "../theme/tokens";
import { Icon } from "./Icon";
import { T } from "./Text";

const OFFLINE_TEXT = "Hors ligne : tes séances sont gardées sur ce téléphone et partiront au retour du réseau.";

/** `compact` (B2, GPS outing): one line that never wraps, for the fixed state slot of a screen whose figures must not move;
    a screen reader still hears the whole sentence. */
export function OfflineBanner({ compact = false }: { compact?: boolean } = {}) {
  const online = useOnline();
  if (online) return null;
  if (compact)
    return (
      <View style={styles.chip} accessible accessibilityRole="alert" accessibilityLabel={OFFLINE_TEXT} accessibilityLiveRegion="polite" testID="offline-banner">
        <Icon name="offline" size={14} color={colors.warn} />
        <T variant="caption" color={colors.warn} numberOfLines={1}>Hors ligne</T>
      </View>
    );
  return (
    <View style={styles.bar} accessibilityRole="alert" accessibilityLiveRegion="polite" testID="offline-banner">
      <Icon name="offline" size={16} color={colors.warn} />
      <T variant="caption" color={colors.warn} style={{ flex: 1 }}>
        {OFFLINE_TEXT}
      </T>
    </View>
  );
}
const styles = StyleSheet.create({
  bar: { flexDirection: "row", gap: 8, alignItems: "center", paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.warnSoft, borderBottomWidth: 1, borderBottomColor: "rgba(240,162,74,0.3)" },
  chip: { flexDirection: "row", gap: 6, alignItems: "center", paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.r1, backgroundColor: colors.warnSoft, flexShrink: 0 },
});
