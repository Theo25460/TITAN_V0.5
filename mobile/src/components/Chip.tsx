import { StyleSheet, View } from "react-native";
import { useSpace } from "../theme/space";
import { colors, radius, TOUCH } from "../theme/tokens";
import { Icon, type IconName } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";

/** `wrap` (E4.1, E2 R-30): the label may go on several lines within the width of its row instead of being cut, for chips whose
    text is a sentence (applied filters: a long discipline name in German at 200 % text size). */
export function Chip({ label, icon, selected = false, onPress, tone = "default", testID, wrap = false }: { label: string; icon?: IconName; selected?: boolean; onPress?: () => void; tone?: "default" | "amber" | "ok" | "warn" | "err"; testID?: string; wrap?: boolean }) {
  const theme = useSpace();
  const fg = selected ? theme.ink : tone === "amber" ? colors.am : tone === "ok" ? colors.ok : tone === "warn" ? colors.warn : tone === "err" ? colors.err : colors.tx2;
  const bg = selected ? theme.accent : tone === "amber" ? colors.amSoft : tone === "ok" ? colors.okSoft : tone === "warn" ? colors.warnSoft : tone === "err" ? colors.errSoft : colors.bg3;
  const content = (
    <View style={[styles.row, wrap && styles.wrapRow]}>
      {icon ? <Icon name={icon} size={15} color={fg} strokeWidth={2} /> : null}
      <T variant="caption" color={fg} numberOfLines={wrap ? undefined : 1} style={wrap ? styles.wrapText : undefined}>
        {label}
      </T>
    </View>
  );
  if (!onPress) return <View style={[styles.chip, wrap && styles.wrapChip, { backgroundColor: bg }]}>{content}</View>;
  return (
    <Tap onPress={onPress} testID={testID} accessibilityRole="button" accessibilityState={{ selected }} accessibilityLabel={label} style={[styles.chip, styles.tappable, wrap && styles.wrapChip, { backgroundColor: bg, borderColor: selected ? theme.accent : colors.line2 }]}>
      {content}
    </Tap>
  );
}

const styles = StyleSheet.create({
  chip: { borderRadius: radius.r1, paddingHorizontal: 10, paddingVertical: 5, alignSelf: "flex-start", overflow: "hidden" },
  tappable: { minHeight: TOUCH, minWidth: TOUCH, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  wrapChip: { maxWidth: "100%", paddingVertical: 8 },
  wrapRow: { flexShrink: 1 },
  wrapText: { flexShrink: 1 },
});
