import type { NativeStackNavigationOptions } from "@react-navigation/native-stack";
import { NavigationContext } from "@react-navigation/native";
import { type ReactNode, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../i18n";
import { useReducedMotion } from "../lib/motion";
import { feuille } from "../theme/mode";
import { colors, layout, radius } from "../theme/tokens";
import { IconButton } from "./Button";
import { closed, closes, whenFree } from "./modalTurn";
import { Txt } from "./Txt";

const DETENTS = [0.5, 0.92];

/** A sheet is a screen of the native stack, so the back gesture, a swipe down and the cross all close it, and the screen below stays
    where it was. Half height first, then almost full; `short`: exactly the height of its content. */
export const sheetOptions = (short = false): NativeStackNavigationOptions => ({
  presentation: "formSheet",
  headerShown: false,
  sheetAllowedDetents: short ? "fitToContents" : DETENTS,
  sheetGrabberVisible: true,
  sheetCornerRadius: radius.r3,
  contentStyle: { backgroundColor: colors.bg1 },
});

/** Android lays the sheet out at its full height and slides it under the edge: at half height, what is hidden is given back as space, so that
    the last choice and the button stay on screen. iOS gives the content the height that is seen. */
function useHidden(short: boolean) {
  const navigation = useContext(NavigationContext);
  const [height, setHeight] = useState(0);
  const [detent, setDetent] = useState(0);
  useEffect(() => navigation?.addListener("sheetDetentChange" as never, ((e: { data: { index: number; stable: boolean } }) => { if (e.data.stable && DETENTS[e.data.index]) setDetent(e.data.index); }) as never), [navigation]);
  return { hidden: Platform.OS === "android" && !short ? Math.round(height * (1 - DETENTS[detent] / DETENTS[1])) : 0, setHeight };
}

/** What is inside a sheet: its title on the left, the cross on the right, always visible, then the choices. */
export function SheetBody({ title, onClose, children, footer, short = false, local = false }: { title: string; onClose: () => void; children: ReactNode; footer?: ReactNode; short?: boolean; /** Inside LocalSheet, which has one height only. */ local?: boolean }) {
  const insets = useSafeAreaInsets();
  // A short sheet is as high as its content; what a large text or a low window cannot hold scrolls inside it.
  const room = Math.round(useWindowDimensions().height * DETENTS[1]!) - 80;
  const { hidden, setHeight } = useHidden(short || local);
  const end = { paddingBottom: Math.max(layout.margin, insets.bottom + 8) };
  return (
    <View style={[styles.sheet, short ? local && styles.held : { flex: 1, paddingBottom: hidden }]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)} accessibilityViewIsModal testID="sheet">
      <View style={styles.head}>
        <Txt as="section" beside={56} style={{ flex: 1 }}>{title}</Txt>
        <IconButton icon="close" label={t("common.close")} onPress={onClose} testID="sheet-close" />
      </View>
      {short ? <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" bounces={false} style={{ flexGrow: 0, maxHeight: room - (footer ? 80 : 0) }} contentContainerStyle={[styles.body, !footer && end]}>{children}</ScrollView>
        : <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={{ flex: 1 }} contentContainerStyle={[styles.body, !footer && end]}>{children}</ScrollView>}
      {footer ? <View style={[styles.foot, end]}>{footer}</View> : null}
    </View>
  );
}

/** Its turn to be shown (see modalTurn.ts). A full-screen window asks for it too. */
export function useTurn(visible: boolean) {
  const sheet = useRef({}).current, shown = useRef(false);
  const [turn, setTurn] = useState(false);
  // The sheets that close say it first (layout), those that open ask next (effect), in the same change of screen.
  useLayoutEffect(() => {
    if (Platform.OS !== "ios" || !visible) return;
    return () => { if (shown.current) closes(sheet); shown.current = false; };
  }, [visible, sheet]);
  useEffect(() => {
    if (Platform.OS !== "ios" || !visible) return;
    const giveUp = whenFree(() => { shown.current = true; setTurn(true); });
    return () => { giveUp(); setTurn(false); };
  }, [visible]);
  return { shown: visible && (turn || Platform.OS !== "ios"), end: useCallback(() => closed(sheet), [sheet]) };
}

/** A sheet that belongs to one screen and changes what this screen holds (a day, the sets of an exercise): the same inside, closed by the
    cross, the back button or a touch outside. `tall`: a list to search, almost the whole height. */
export function LocalSheet({ visible, onClose, tall = false, ...body }: { visible: boolean; onClose: () => void; tall?: boolean; title: string; children: ReactNode; footer?: ReactNode }) {
  const reduced = useReducedMotion();
  const { shown, end } = useTurn(visible);
  return (
    <Modal visible={shown} onDismiss={end} transparent animationType={reduced ? "none" : "slide"} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.local}>
        <Pressable style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim }]} onPress={onClose} accessible={false} importantForAccessibility="no-hide-descendants" testID="sheet-outside" />
        <View style={[styles.panel, tall ? styles.tall : { flexShrink: 1 }]}><SheetBody local short={!tall} onClose={onClose} {...body} /></View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = feuille(() => ({
  local: { flex: 1, justifyContent: "flex-end" },
  panel: { width: "100%", maxWidth: 560, alignSelf: "center", borderTopLeftRadius: radius.r3, borderTopRightRadius: radius.r3, backgroundColor: colors.bg1, overflow: "hidden" },
  tall: { flex: 1, marginTop: 64 },
  sheet: { backgroundColor: colors.bg1, paddingTop: 16 },
  // A large text makes the title and the button taller: the choices give up the room, the button is never cut by the edge.
  held: { flexShrink: 1 },
  head: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: layout.margin, paddingRight: 8 },
  body: { paddingHorizontal: layout.margin },
  foot: { paddingHorizontal: layout.margin, paddingTop: 12 },
}));
