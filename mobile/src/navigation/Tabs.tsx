import { BottomTabBar, createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useEffect, useState } from "react";
import { Keyboard, Platform, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tap } from "../components/Pressable";
import { Icon, type IconName } from "../components/Icon";
import { useOwner } from "../data/auth";
import { t } from "../i18n";
import { useQueue } from "../data/queue";
import { haptic } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { AdventureScreen } from "../screens/adventure/AdventureScreen";
import { HomeScreen } from "../screens/home/HomeScreen";
import { CommunityScreen } from "../screens/community/CommunityScreen";
import { FriendsButton } from "../screens/community/FriendsButton";
import { ProgressTab } from "../screens/progress/ProgressTab";
import { RecordScreen } from "../screens/session/RecordScreen";
import { spaceOfRoute } from "../theme/space";
import { colors, fonts, spaces } from "../theme/tokens";
import { dayTitle, framed, TabBell, TabPortrait } from "./TabTop";
import type { TabParams } from "./types";

const Tab = createBottomTabNavigator<TabParams>();

/* One navigation, the same on Android, iOS and the website (NAV-02): Accueil, Progrès, Séance, Aventure, Communauté. The route of Accueil
   keeps its first name, « QG »: links and notifications already sent use it. Profil is a screen of the stack, behind the portrait. */
const ICONS: Record<keyof TabParams, IconName> = { QG: "home", Progress: "chart", Record: "plus", Adventure: "compass", Community: "group" };

// The screens keep their own props; the frame passes them through.
/* eslint-disable @typescript-eslint/no-explicit-any */
const HomeTab = framed(HomeScreen as any, dayTitle, "tab-home-screen");
const RecordTab = framed(RecordScreen as any, () => t("common.tab.record"), "tab-record-screen");
const CommunityInTab = framed(CommunityScreen as any, () => t("common.tab.community"), "tab-community-screen", { Action: FriendsButton });
/* eslint-enable @typescript-eslint/no-explicit-any */
/** The map fills this tab, title included: it takes the bell and the portrait instead of the frame of the four others. */
const SANS_DEFI = { defi: undefined, epreuve: undefined };
const AdventureTab = ({ navigation, route }: { navigation: { navigate: (...args: never[]) => void; setParams: (p: object) => void }; route: { params?: TabParams["Adventure"] } }) => <View style={{ flex: 1 }} testID="tab-adventure-screen"><AdventureScreen params={route.params} onParams={() => navigation.setParams(SANS_DEFI)} bell={<TabBell navigation={navigation as never} />} portrait={<TabPortrait navigation={navigation as never} />} /></View>;

/** Android: a filled bar and a pill behind the active mark. iOS: the ground of the screen and a thin line. */
const ANDROID = Platform.OS === "android";
const bar = () => colors.bg;

/** What a fifth of the bar must hold: « Communauté » in the label's own size (77 points at 12 sp, 71 at 11 pt) and a little air. */
const LONGEST = ANDROID ? 81 : 75;
/** The space kept on each side of an enlarged word. */
const AROUND = 4;

/** Enlarged words keep their size and go on as many rows as they need. `columns`: how many of the longest word fit side by side; five, and the
    library draws the bar. `tight`: places shared by the length of the words. */
export function tabLayout(width: number, fontScale: number, bottomInset: number) {
  const scale = Math.max(1, Math.min(2, fontScale));
  // At 320 points the five words fit at their usual size only.
  const even = scale > Math.min(1.2, Math.max(1, width / 320)) ? Math.max(1, Math.min(5, Math.floor(width / (LONGEST * scale + 2 * AROUND)))) : 5;
  // From 360 points, three short words and then the two long ones fit up to 200 %: two rows. A third one took almost a third of the screen.
  const columns = even === 2 && width >= 360 ? 3 : even, itemHeight = columns < 5 ? Math.ceil(30 + 16 * scale + 12) : 64;
  return { columns, itemHeight, tight: columns !== even || (columns === 5 && width < 5 * LONGEST * scale), height: Math.ceil(5 / columns) * itemHeight + bottomInset + 12 };
}
export function TabLabel({ children, color }: { children: string; color: string }) {
  return <Text maxFontSizeMultiplier={2} style={[styles.label, { color }]}>{children}</Text>;
}
export function AccessibleTabBar({ state, descriptors, navigation, insets, width, fontScale }: BottomTabBarProps & { width: number; fontScale: number }) {
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const layout = tabLayout(width - insets.left - insets.right, fontScale, insets.bottom);
  if (keyboardVisible) return null;
  // The rows are shared evenly (three and two): left to itself, the longest word went alone under the four others.
  const across = Math.ceil(state.routes.length / Math.ceil(state.routes.length / layout.columns)), rows = state.routes.flatMap((_, i) => (i % across ? [] : [i]));
  return <View accessibilityRole="tablist" accessibilityLabel={t("common.tab.main")} testID="accessible-tab-bar" style={[styles.adaptiveBar, { paddingBottom: insets.bottom + 6, paddingLeft: insets.left, paddingRight: insets.right }]}>
    {rows.map((row) => <View key={row} style={styles.adaptiveRow} testID="tab-row">{state.routes.slice(row, row + across).map((route, at) => {
      const index = row + at;
      const { options } = descriptors[route.key]!;
      const focused = state.index === index;
      const color = focused ? spaceOfRoute(route.name).accent : colors.tx3;
      const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : options.title ?? route.name;
      const badge = options.tabBarBadge, accessibilityLabel = options.tabBarAccessibilityLabel ?? label;
      return <Tap key={route.key} haptics={false} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={accessibilityLabel} testID={options.tabBarButtonTestID} style={[styles.adaptiveTab, { minHeight: layout.itemHeight }]} onPress={() => {
        const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
        if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
      }} onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}>
        {options.tabBarIcon?.({ color, focused, size: 24 })}
        <View style={styles.adaptiveWord}><TabLabel color={color}>{label}</TabLabel>{badge != null ? <Text maxFontSizeMultiplier={2} style={styles.pendingBadge}>{badge}</Text> : null}</View>
      </Tap>;
    })}</View>)}
  </View>;
}

export function Tabs() {
  const insets = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const { width, fontScale } = useWindowDimensions();
  const layout = tabLayout(width - insets.left - insets.right, fontScale, insets.bottom);
  const queue = useQueue();
  const owner = useOwner();
  const pending = owner === queue.owner ? queue.items.length : 0;
  // The badge is drawn by the library or by AccessibleTabBar: what it counts is said once, here, for both.
  const progressLabel = pending ? t("common.tab.pending", { label: t("common.tab.progressA11y"), count: pending }) : t("common.tab.progressA11y");
  const pendingBadge = { tabBarBadge: pending ? pending : undefined, tabBarBadgeStyle: { backgroundColor: colors.warn, color: colors.bg, fontFamily: fonts.textSemi } };
  return (
    <Tab.Navigator
      backBehavior="history"
      tabBar={(props) => (layout.columns < 5 ? <AccessibleTabBar {...props} width={width} fontScale={fontScale} /> : <BottomTabBar {...props} />)}
      screenOptions={({ route }) => ({
        headerShown: false,
        // Each destination lights up in the colour of its space.
        tabBarActiveTintColor: spaceOfRoute(route.name).accent,
        tabBarInactiveTintColor: colors.tx3,
        tabBarHideOnKeyboard: true,
        // From 600 dp the library puts the label beside the icon, and the raised "+" then covers "Séance" (unfolded phone, tablet, split window).
        tabBarLabelPosition: "below-icon",
        animation: reduced ? "none" : "shift",
        tabBarStyle: { backgroundColor: bar(), borderTopColor: colors.line2, height: layout.height, paddingTop: 6, paddingBottom: insets.bottom + 8 },
        tabBarItemStyle: layout.tight ? styles.byWord : undefined,
        // The library keeps 5 points on each side of the word: they are given back to it.
        tabBarLabel: ({ children, color }) => <View style={styles.word}><TabLabel color={color}>{children}</TabLabel></View>,
        tabBarIcon: ({ color, focused }) =>
          route.name === "Record" ? (
            <View style={styles.record}>
              <Icon name="plus" size={26} color={colors.mark} strokeWidth={2.4} />
            </View>
          ) : (
            <View style={[styles.mark, ANDROID && focused && { backgroundColor: spaceOfRoute(route.name).soft }]}>
              <Icon name={ICONS[route.name]} size={24} color={color} strokeWidth={focused ? 2.1 : 1.65} />
            </View>
          ),
      })}
      screenListeners={{ tabPress: () => haptic("selection") }}
    >
      <Tab.Screen name="QG" component={HomeTab} options={{ title: t("common.tab.home"), tabBarAccessibilityLabel: t("common.tab.homeA11y"), tabBarButtonTestID: "tab-qg" }} />
      <Tab.Screen name="Progress" component={ProgressTab} options={{ title: t("common.tab.progress"), tabBarAccessibilityLabel: progressLabel, tabBarButtonTestID: "tab-progress", ...pendingBadge }} />
      {/* The centre button opens Nouvelle séance over the screen the person is on. The page of this tab is only where a link arrives. */}
      <Tab.Screen name="Record" component={RecordTab} listeners={({ navigation }) => ({ tabPress: (e) => { if (navigation.isFocused()) return; e.preventDefault(); navigation.getParent()?.navigate("NewSession"); } })} options={{ title: t("common.tab.record"), tabBarAccessibilityLabel: t("common.tab.recordA11y"), tabBarButtonTestID: "tab-record" }} />
      <Tab.Screen name="Adventure" component={AdventureTab} options={{ title: t("common.tab.adventure"), tabBarAccessibilityLabel: t("common.tab.adventureA11y"), tabBarButtonTestID: "tab-adventure" }} />
      <Tab.Screen name="Community" component={CommunityInTab} options={{ title: t("common.tab.community"), tabBarAccessibilityLabel: t("common.tab.communityA11y"), tabBarButtonTestID: "tab-community" }} />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  adaptiveRow: { flexDirection: "row", flexWrap: "wrap" },
  adaptiveBar: { paddingTop: 6, backgroundColor: bar(), borderTopWidth: 1, borderTopColor: colors.line2 },
  // Each place is as wide as its word, then shares what its row has left: no width is given to the word, so nothing can cut it.
  adaptiveTab: { flexGrow: 1, flexShrink: 0, flexBasis: "auto", minWidth: 56, alignItems: "center", justifyContent: "center", paddingHorizontal: AROUND, paddingVertical: 6 },
  adaptiveWord: { flexDirection: "row", alignItems: "center", gap: 6 },
  pendingBadge: { alignSelf: "center", fontFamily: fonts.textSemi, fontSize: 11, color: colors.warn },
  label: { fontFamily: fonts.textSemi, fontSize: ANDROID ? 12 : 11, textAlign: "center" },
  byWord: { flex: 0, flexGrow: 1, flexShrink: 0, flexBasis: "auto", minWidth: 56 },
  word: { marginHorizontal: -5 },
  mark: { width: 56, height: 30, borderRadius: 30 / 2, alignItems: "center", justifyContent: "center" },
  // The library centres the icon in a 28 dp slot with the label right under it: the plate (30 dp) is lifted so that it ends
  // 2 dp above the slot's lower edge and never touches the « Séance » label or its accent.
  record: { width: 52, height: 30, borderRadius: 30 / 2, backgroundColor: colors.signal, alignItems: "center", justifyContent: "center", transform: [{ translateY: -3 }] },
});
