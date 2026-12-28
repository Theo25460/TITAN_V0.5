import { useEffect, useState } from "react";
import { View } from "react-native";
import { t } from "../i18n";
import { feuille } from "../theme/mode";
import { colors, layout, motion, radius } from "../theme/tokens";

/** No two rows alike: a list of names, not a grid. */
const WIDTHS = [58, 72, 46, 64, 38];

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
            <View style={[styles.bar, { width: `${WIDTHS[i % WIDTHS.length]}%` }]} />
            <View style={[styles.bar, { width: `${WIDTHS[i % WIDTHS.length]! * 0.62}%` }]} />
          </View>
          <View style={[styles.bar, styles.value]} />
        </View>
      ))}
    </View>
  );
}

const styles = feuille(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: 14, minHeight: layout.row },
  mark: { width: 32, height: 32, borderRadius: radius.r2, backgroundColor: colors.bg3 },
  value: { width: 52, height: 16 },
  bar: { height: 12, borderRadius: radius.r1, backgroundColor: colors.bg3 },
}));
