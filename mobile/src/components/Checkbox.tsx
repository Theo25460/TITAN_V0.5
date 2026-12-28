import { useContext } from "react";
import { View } from "react-native";
import { feuille } from "../theme/mode";
import { colors, TOUCH } from "../theme/tokens";
import { InsetContext } from "../ui/Txt";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";

export function Checkbox({ checked, onChange, children, accessibilityLabel, error }: { checked: boolean; onChange: (v: boolean) => void; children: React.ReactNode; accessibilityLabel: string; error?: boolean }) {
  return (
    <Tap onPress={() => onChange(!checked)} accessibilityRole="checkbox" accessibilityState={{ checked }} accessibilityLabel={accessibilityLabel} style={styles.row} haptics>
      <View style={[styles.box, checked && styles.on, error && !checked && { borderColor: colors.err }]}>{checked ? <Icon name="check" size={16} color={colors.bg} strokeWidth={2.6} /> : null}</View>
      {/* The box (24 points) and the gap (12) share the line of the text. */}
      <InsetContext.Provider value={useContext(InsetContext) + 36}><View style={{ flex: 1 }}>{children}</View></InsetContext.Provider>
    </Tap>
  );
}
const styles = feuille(() => ({
  row: { flexDirection: "row", gap: 12, alignItems: "center", minHeight: TOUCH, paddingVertical: 6 },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 2, borderColor: colors.line3, alignItems: "center", justifyContent: "center" },
  on: { backgroundColor: colors.tx, borderColor: colors.tx },
}));
