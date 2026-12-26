import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import { t } from "../i18n";
import { colors, layout, motion, radius } from "../theme/tokens";

/** The shapes of the rows to come. Nothing at all before 300 ms: a fast answer never flashes. */
export function Skeleton({ rows = 3 }: { rows?: number }) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setShown(true), motion.wait);
    return () => clearTimeout(timer);
  }, []);
  if (!shown) return null;
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={t("ui.state.loading")} accessibilityState={{ busy: true }}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={styles.row}>
          <View style={styles.mark} />
          <View style={{ flex: 1, gap: 8 }}>
            <View style={[styles.bar, { width: "58%" }]} />
            <View style={[styles.bar, { width: "35%" }]} />
          </View>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row },
  mark: { width: 32, height: 32, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  bar: { height: 12, borderRadius: radius.r1, backgroundColor: colors.bg2 },
});
