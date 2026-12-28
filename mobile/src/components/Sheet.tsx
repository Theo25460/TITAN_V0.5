import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { KEYBOARD_BEHAVIOR } from "./Screen";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useReducedMotion } from "../lib/motion";
import { feuille } from "../theme/mode";
import { colors, radius, space, TOUCH } from "../theme/tokens";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";
import { t } from "../i18n";

/** Bottom sheet: closes with the Android back gesture, a tap outside or the close button. */
export function Sheet({ visible, onClose, title, children, footer }: { visible: boolean; onClose: () => void; title?: string; children: ReactNode; footer?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  return (
    <Modal visible={visible} transparent animationType={reduced ? "none" : "slide"} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={KEYBOARD_BEHAVIOR} style={styles.wrap}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} importantForAccessibility="no-hide-descendants">
          <View style={styles.scrim} />
        </Pressable>
        <View style={[styles.sheet, { paddingBottom: insets.bottom + space.s4, paddingLeft: Math.max(space.s4, insets.left), paddingRight: Math.max(space.s4, insets.right) }]} accessibilityViewIsModal>
          <View style={styles.grip} />
          <View style={styles.head}>
            {title ? (
              <T variant="h3" accessibilityRole="header" style={{ flex: 1 }}>
                {title}
              </T>
            ) : (
              <View style={{ flex: 1 }} />
            )}
            <Tap onPress={onClose} accessibilityLabel={t("common.close")} style={styles.close} haptics={false}>
              <Icon name="close" size={20} color={colors.tx2} />
            </Tap>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: space.s4, paddingBottom: space.s2 }} style={{ flexShrink: 1 }}>
            {children}
          </ScrollView>
          {footer ? <View style={{ paddingTop: space.s3 }}>{footer}</View> : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = feuille(() => ({
  wrap: { flex: 1, justifyContent: "flex-end" },
  scrim: { flex: 1, backgroundColor: colors.scrim },
  sheet: { maxHeight: "88%", backgroundColor: colors.bg2, borderTopLeftRadius: radius.r4, borderTopRightRadius: radius.r4, borderWidth: 1, borderColor: colors.line2, paddingHorizontal: space.s4 },
  grip: { alignSelf: "center", width: 40, height: 4, borderRadius: 2, backgroundColor: colors.line3, marginTop: 10 },
  head: { flexDirection: "row", alignItems: "center", paddingVertical: space.s2 },
  close: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: "center", justifyContent: "center" },
}));
