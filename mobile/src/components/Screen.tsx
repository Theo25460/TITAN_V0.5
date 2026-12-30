import { useHeaderHeight } from "@react-navigation/elements";
import { forwardRef, useEffect, useState, type ReactElement, type ReactNode, type Ref } from "react";
import { FlatList, Keyboard, KeyboardAvoidingView, Platform, RefreshControl, ScrollView, type ScrollViewProps, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useRoute } from "@react-navigation/native";
import { SpaceProvider, spaceOfRoute } from "../theme/space";
import { colors, space, type SpaceId } from "../theme/tokens";
import { AnnonceBanner } from "./AnnonceBanner";
import { OfflineBanner } from "./OfflineBanner";

/* C2 (P1-4): Android already resizes the window for the keyboard, so "height" only adjusts; iOS does not, and "padding"
   is the reliable way to keep the focused field and the action button above it. */
export const KEYBOARD_BEHAVIOR = Platform.OS === "ios" ? "padding" : "height";

/** Window height (dp) under which the footer stops being fixed. */
export const SHORT_WINDOW = 520;

/** Une longue liste sous le haut de l'écran : seules les lignes proches de la vue existent. */
export type Longue<V> = { lignes: V[]; cle: (v: V) => string; rendre: (v: V) => ReactElement; pied?: ReactElement | null };

type Props = ScrollViewProps & {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  longue?: Longue<any> | null;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  /** Screens inside the tab bar get no bottom inset (the tab bar handles it). */
  tab?: boolean;
  footer?: ReactNode;
  padded?: boolean;
  keyboard?: boolean;
  /** The space this screen belongs to. By default it follows the route (theme/space.tsx). */
  space?: SpaceId;
};

/** Standard scrolling screen: safe areas, pull-to-refresh, offline banner and keyboard handling. */
export const Screen = forwardRef<ScrollView, Props>(function Screen({ children, refreshing = false, onRefresh, tab = false, footer, padded = true, keyboard = false, space: spaceId, contentContainerStyle, longue = null, ...rest }, ref) {
  const insets = useSafeAreaInsets();
  // With the keyboard open the footer joins the layout instead of floating over it: it never hides the field being typed in.
  const [typing, setTyping] = useState(false);
  const hasFooter = Boolean(footer);
  // One button, or a rest that counts down above it: what scrolls always ends above the footer.
  const [footerHeight, setFooterHeight] = useState(84);
  useEffect(() => {
    if (!hasFooter) return;
    const show = Keyboard.addListener("keyboardDidShow", () => setTyping(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, [hasFooter]);
  // Landscape, split window, small fold: under this height a fixed footer would leave the form a sliver, so it scrolls with the content.
  const { height } = useWindowDimensions();
  const short = height < SHORT_WINDOW;
  const scrollsWithContent = !!footer && short;
  const floating = !!footer && !typing && !short;
  let routeName: string | undefined;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    routeName = useRoute().name;
  } catch {
    routeName = undefined;
  }
  const theme = spaceId ? spaceId : spaceOfRoute(routeName);
  let headerHeight = 0;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    headerHeight = useHeaderHeight();
  } catch {
    headerHeight = 0;
  }
  const commun: ScrollViewProps = {
    keyboardShouldPersistTaps: "handled", keyboardDismissMode: "on-drag",
    // E3: on iPhone the window does not shrink for the keyboard. A screen without the avoiding view still keeps the focused field
    // in sight: the scroll view takes the keyboard as an inset and scrolls the field above it (React Native 0.86, iOS only).
    automaticallyAdjustKeyboardInsets: Platform.OS === "ios" && !keyboard,
    refreshControl: onRefresh ? <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.tx2} colors={[colors.bg]} progressBackgroundColor={colors.tx} /> : undefined,
    contentContainerStyle: [styles.readableWidth, padded && styles.padded, { paddingBottom: (tab ? space.s7 : insets.bottom + space.s7) + (floating ? footerHeight : 0) }, contentContainerStyle],
  };
  const body = (
    <View style={styles.root}>
      <OfflineBanner />
      <AnnonceBanner />
      {longue ? (
        <FlatList
          ref={ref as unknown as Ref<FlatList>}
          data={longue.lignes} keyExtractor={longue.cle} renderItem={({ item }) => longue.rendre(item)}
          ListHeaderComponent={<>{children}</>} ListFooterComponent={longue.pied ?? null}
          initialNumToRender={10} windowSize={7}
          {...commun} {...rest}
        />
      ) : <ScrollView
        ref={ref}
        {...commun}
        {...rest}
      >
        {children}
        {scrollsWithContent ? <View style={{ paddingTop: space.s2 }}>{footer}</View> : null}
      </ScrollView>}
      {footer && !scrollsWithContent ? <View onLayout={(e) => setFooterHeight(Math.max(84, Math.round(e.nativeEvent.layout.height - insets.bottom)))} style={[floating ? styles.footer : styles.footerInline, { paddingBottom: typing ? space.s2 : insets.bottom + space.s3 }, typing && { paddingTop: space.s2 }]}><View style={[styles.readableWidth, padded && styles.footerWidth]}>{footer}</View></View> : null}
    </View>
  );
  if (!keyboard) return <SpaceProvider space={theme}>{body}</SpaceProvider>;
  return (
    <SpaceProvider space={theme}>
      <KeyboardAvoidingView style={styles.root} behavior={KEYBOARD_BEHAVIOR} keyboardVerticalOffset={headerHeight}>
        {body}
      </KeyboardAvoidingView>
    </SpaceProvider>
  );
});

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  // A readable maximum width prevents giant forms and cards on tablets and unfolded phones.
  // It remains 100% on compact devices and in Android split-screen mode.
  readableWidth: { width: "100%", maxWidth: 720, alignSelf: "center" },
  // The footer keeps its side space outside: its button is as wide as what scrolls above it.
  footerWidth: { maxWidth: 720 - 2 * space.s5 },
  padded: { paddingHorizontal: space.s5, paddingTop: space.s4, gap: space.s5 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: space.s5, paddingTop: space.s3, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line },
  footerInline: { paddingHorizontal: space.s5, paddingTop: space.s3, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line },
});
