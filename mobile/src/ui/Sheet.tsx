import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import type { ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../i18n";
import { colors, layout, radius } from "../theme/tokens";
import { IconButton } from "./Button";
import { Txt } from "./Txt";

/** A sheet is a screen of the native stack, so the back gesture, a swipe down and the cross all close it, and the screen below stays
    where it was. Half height first, then almost full; `short`: exactly the height of its content. */
export const sheetOptions = (short = false): NativeStackNavigationOptions => ({
  presentation: "formSheet",
  headerShown: false,
  sheetAllowedDetents: short ? "fitToContents" : [0.5, 0.92],
  sheetGrabberVisible: true,
  sheetCornerRadius: radius.r3,
  contentStyle: { backgroundColor: colors.bg2 },
});

/** What is inside a sheet: its title on the left, the cross on the right, always visible, then the choices. */
export function SheetBody({ title, onClose, children, footer, short = false }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; short?: boolean }) {
  const insets = useSafeAreaInsets();
  const end = { paddingBottom: Math.max(layout.margin, insets.bottom + 8) };
  return (
    <View style={[styles.sheet, !short && { flex: 1 }]} accessibilityViewIsModal>
      <View style={styles.head}>
        <Txt as="section" style={{ flex: 1 }}>{title}</Txt>
        <IconButton icon="close" label={t("common.close")} onPress={onClose} testID="sheet-close" />
      </View>
      {short ? <View style={[styles.body, !footer && end]}>{children}</View>
        : <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={[styles.body, !footer && end]}>{children}</ScrollView>}
      {footer ? <View style={[styles.foot, end]}>{footer}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  sheet: { backgroundColor: colors.bg2, paddingTop: 16 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: layout.margin, paddingRight: 8 },
  body: { paddingHorizontal: layout.margin },
  foot: { paddingHorizontal: layout.margin, paddingTop: 12 },
});
