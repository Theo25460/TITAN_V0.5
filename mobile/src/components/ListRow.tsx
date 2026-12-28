import { View } from "react-native";
import { useSpace } from "../theme/space";
import { feuille } from "../theme/mode";
import { colors, space, TOUCH } from "../theme/tokens";
import { Icon, type IconName } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";

/** `selected` (true/false) turns the row into one choice of a list: a check mark instead of the chevron, read as « selected » by VoiceOver and TalkBack. */
export function ListRow({ icon, title, subtitle, value, onPress, danger, right, testID, last, selected }: { icon?: IconName; title: string; subtitle?: string; value?: string; onPress?: () => void; danger?: boolean; right?: React.ReactNode; testID?: string; last?: boolean; selected?: boolean }) {
  const theme = useSpace();
  // What the icon, the end of the row and its own edges take on the line.
  const beside = 2 * space.s4 + (icon ? 28 + space.s3 : 0) + (right || value ? 60 + space.s3 : 0) + (selected !== undefined || onPress ? 20 + space.s3 : 0);
  const content = (
    <View style={[styles.row, !last && styles.border]}>
      {icon ? (
        <View style={styles.icon}>
          <Icon name={icon} size={20} color={danger ? colors.err : theme.accent} />
        </View>
      ) : null}
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="bodyStrong" beside={beside} color={danger ? colors.err : undefined}>
          {title}
        </T>
        {subtitle ? <T variant="small" beside={beside}>{subtitle}</T> : null}
      </View>
      {value ? (
        <T variant="small" tone="faint" numberOfLines={1} style={{ maxWidth: "40%" }}>
          {value}
        </T>
      ) : null}
      {right}
      {selected !== undefined ? (selected ? <Icon name="check" size={20} color={theme.accent} /> : <View style={{ width: 20 }} />) : onPress ? <Icon name="chevron" size={18} color={colors.tx4} /> : null}
    </View>
  );
  if (!onPress) return content;
  return (
    <Tap onPress={onPress} testID={testID} accessibilityLabel={subtitle ? `${title}. ${subtitle}` : title} accessibilityRole={selected !== undefined ? "radio" : "button"} accessibilityState={selected !== undefined ? { selected, checked: selected } : undefined}>
      {content}
    </Tap>
  );
}

export function Group({ children, title }: { children: React.ReactNode; title?: string }) {
  return (
    <View style={{ gap: space.s2 }}>
      {title ? <T variant="h3" style={{ paddingTop: space.s2 }}>{title}</T> : null}
      <View style={styles.group}>{children}</View>
    </View>
  );
}

const styles = feuille(() => ({
  row: { flexDirection: "row", alignItems: "center", gap: space.s3, minHeight: TOUCH + 12, paddingHorizontal: space.s4, paddingVertical: space.s3 },
  border: { borderBottomWidth: 1, borderBottomColor: colors.line },
  icon: { width: 28, height: 36, alignItems: "flex-start", justifyContent: "center" },
  group: { backgroundColor: colors.bg2, borderRadius: 12, overflow: "hidden" },
}));
