import { BottomTabBar, createBottomTabNavigator, type BottomTabBarProps } from "@react-navigation/bottom-tabs";
import { useEffect, useState } from "react";
import { Keyboard, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Tap } from "../components/Pressable";
import { Icon, type IconName } from "../components/Icon";
import { useOwner } from "../data/auth";
import { t } from "../i18n";
import { NAV_B1_FLAG, useServerFlag } from "../data/flags";
import { useQueue } from "../data/queue";
import { haptic } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { AdventureScreen } from "../screens/adventure/AdventureScreen";
import { HomeScreen } from "../screens/home/HomeScreen";
import { CommunityScreen } from "../screens/community/CommunityScreen";
import { JournalScreen } from "../screens/progress/JournalScreen";
import { ProfileScreen } from "../screens/profile/ProfileScreen";
import { ProgressScreen } from "../screens/progress/ProgressScreen";
import { RecordScreen } from "../screens/session/RecordScreen";
import { spaceOfRoute } from "../theme/space";
import { colors, fonts, spaces } from "../theme/tokens";
import { aliasB1, framed, withProfileButton } from "./TabTop";
import type { TabParams } from "./types";

const Tab = createBottomTabNavigator<TabParams>();

const ICONS: Record<keyof TabParams, IconName> = { QG: "home", Progress: "chart", Record: "plus", Adventure: "compass", Profile: "user", JournalTab: "journal", CommunityTab: "group" };

/** B2 navigation A (screens.nav_b1, closed by default): Accueil, Journal, Séance, Aventure, Communauté. Progrès and Profil stay
    registered as tabs without a button, so every link to them (titan://progres, titan://profil, the QG avatar) keeps working. */
const HIDDEN_B1 = new Set<string>(["Progress", "Profile"]);
/* R-14 / R-15 (TabTop.tsx): a title and the status-bar inset for Journal and Communauté, Progrès as Journal's second segment, and
   Profil one tap away from every tab. Only with navigation A: the bar of today is untouched. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const JournalTabScreen = framed(JournalScreen as any, () => t("common.tab.journal"), "tab-journal-screen", "journal");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const ProgressTabScreen = framed(ProgressScreen as any, () => t("common.tab.journal"), "tab-progress-screen", "progres");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const CommunityTabScreen = framed(CommunityScreen as any, () => t("common.tab.community"), "tab-community-screen");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const RecordTabScreen = withProfileButton(RecordScreen as any, "tab-record-screen");
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const AdventureTabScreen = withProfileButton(AdventureScreen as any, "tab-adventure-screen");
/** The Journal button reads as lit while Progrès is shown: a press then goes back to Journal (the bar would see it as already there). */
export const journalFromProgress = ({ navigation }: { navigation: { getState: () => { index: number; routes: { name: string }[] }; navigate: (name: string) => void } }) => ({
  tabPress: () => {
    const s = navigation.getState();
    if (s.routes[s.index]?.name === "Progress") navigation.navigate("JournalTab");
  },
});

/** Reflow visible destinations at large text instead of shrinking the labels. */
export function tabLayout(width: number, fontScale: number, bottomInset: number) {
  const scale = Math.max(1, Math.min(2, fontScale));
  const columns = scale > 1.2 ? Math.max(2, Math.min(5, Math.floor(width / (72 + 44 * scale)))) : 5;
  const itemHeight = columns < 5 ? Math.max(48, Math.ceil(14 * scale + 24)) : 64;
  return { columns, itemHeight, height: Math.ceil(5 / columns) * itemHeight + bottomInset + 12 };
}
export function TabLabel({ children, color }: { children: string; color: string }) {
  return <Text maxFontSizeMultiplier={2} style={[styles.label, { color }]}>{children}</Text>;
}
export function AccessibleTabBar({ state, descriptors, navigation, insets, width, fontScale, hidden }: BottomTabBarProps & { width: number; fontScale: number; hidden?: Set<string> }) {
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener("keyboardDidShow", () => setKeyboardVisible(true));
    const hide = Keyboard.addListener("keyboardDidHide", () => setKeyboardVisible(false));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const layout = tabLayout(width - insets.left - insets.right, fontScale, insets.bottom);
  if (keyboardVisible) return null;
  return <View accessibilityRole="tablist" accessibilityLabel={t("common.tab.main")} testID="accessible-tab-bar" style={[styles.adaptiveBar, { paddingBottom: insets.bottom + 6, paddingLeft: insets.left, paddingRight: insets.right }]}>
    {state.routes.map((route, index) => {
      if (hidden?.has(route.name)) return null;
      const { options } = descriptors[route.key]!;
      const focused = state.index === index;
      const color = focused ? spaceOfRoute(route.name).accent : colors.tx3;
      const label = typeof options.tabBarLabel === "string" ? options.tabBarLabel : options.title ?? route.name;
      const badge = options.tabBarBadge;
      const base = options.tabBarAccessibilityLabel ?? label;
      const accessibilityLabel = badge != null ? t("common.tab.pending", { label: base, count: Number(badge) }) : base;
      return <Tap key={route.key} haptics={false} accessibilityRole="tab" accessibilityState={{ selected: focused }} accessibilityLabel={accessibilityLabel} testID={options.tabBarButtonTestID} style={[styles.adaptiveTab, { width: `${100 / layout.columns}%`, minHeight: layout.itemHeight }]} onPress={() => {
        const event = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
        if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
      }} onLongPress={() => navigation.emit({ type: "tabLongPress", target: route.key })}>
        {options.tabBarIcon?.({ color, focused, size: 24 })}
        <View style={{ flex: 1 }}><TabLabel color={color}>{label}</TabLabel>{badge != null ? <Text maxFontSizeMultiplier={2} style={styles.pendingBadge}>{badge}</Text> : null}</View>
      </Tap>;
    })}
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
  const b1 = useServerFlag(NAV_B1_FLAG);
  const hiddenTab = { tabBarButton: () => null, tabBarItemStyle: { display: "none" as const } };
  const pendingBadge = { tabBarBadge: pending ? pending : undefined, tabBarBadgeStyle: { backgroundColor: colors.warn, color: "#1D1302", fontFamily: fonts.textBold } };
  return (
    <Tab.Navigator
      backBehavior="history"
      tabBar={(raw) => {
        // Navigation A: while Progrès is shown, Journal is the lit button (Progrès is its second segment).
        const props = b1 ? { ...raw, state: aliasB1(raw.state) } : raw;
        return layout.columns < 5 ? <AccessibleTabBar {...props} width={width} fontScale={fontScale} hidden={b1 ? HIDDEN_B1 : undefined} /> : <BottomTabBar {...props} />;
      }}
      screenOptions={({ route }) => ({
        headerShown: false,
        // Each destination lights up in the colour of its space.
        tabBarActiveTintColor: spaceOfRoute(route.name).accent,
        tabBarInactiveTintColor: colors.tx3,
        tabBarHideOnKeyboard: true,
        // From 600 dp the library puts the label beside the icon, and the raised "+" then covers "Séance" (unfolded phone, tablet, split window).
        tabBarLabelPosition: "below-icon",
        animation: reduced ? "none" : "shift",
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line2, height: layout.height, paddingTop: 6, paddingBottom: insets.bottom + 8 },
        tabBarLabel: ({ children, color }) => <TabLabel color={color}>{children}</TabLabel>,
        tabBarIcon: ({ color, focused }) =>
          route.name === "Record" ? (
            <View style={[styles.record, focused && styles.recordOn]}>
              <Icon name="plus" size={26} color={spaces.seance.ink} strokeWidth={2.6} />
            </View>
          ) : (
            <Icon name={ICONS[route.name]} size={24} color={color} strokeWidth={focused ? 2.1 : 1.65} />
          ),
      })}
      screenListeners={{ tabPress: () => haptic("selection") }}
    >
      {b1 ? (
        <>
          <Tab.Screen name="QG" component={HomeScreen} options={{ title: t("common.tab.home"), tabBarAccessibilityLabel: t("common.tab.homeA11y"), tabBarButtonTestID: "tab-qg" }} />
          <Tab.Screen name="JournalTab" component={JournalTabScreen} listeners={journalFromProgress} options={{ title: t("common.tab.journal"), tabBarAccessibilityLabel: t("common.tab.journalA11y"), tabBarButtonTestID: "tab-journal", ...pendingBadge }} />
          <Tab.Screen name="Record" component={RecordTabScreen} options={{ title: t("common.tab.record"), tabBarAccessibilityLabel: t("common.tab.recordA11y"), tabBarButtonTestID: "tab-record" }} />
          <Tab.Screen name="Adventure" component={AdventureTabScreen} options={{ title: t("common.tab.adventure"), tabBarAccessibilityLabel: t("common.tab.adventureA11y"), tabBarButtonTestID: "tab-adventure" }} />
          <Tab.Screen name="CommunityTab" component={CommunityTabScreen} options={{ title: t("common.tab.community"), tabBarAccessibilityLabel: t("common.tab.communityA11y"), tabBarButtonTestID: "tab-community" }} />
          <Tab.Screen name="Progress" component={ProgressTabScreen} options={{ title: t("common.tab.progress"), ...hiddenTab }} />
          <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t("common.tab.profile"), ...hiddenTab }} />
        </>
      ) : (
        <>
          <Tab.Screen name="QG" component={HomeScreen} options={{ title: t("common.tab.qg"), tabBarAccessibilityLabel: t("common.tab.qgA11y"), tabBarButtonTestID: "tab-qg" }} />
          <Tab.Screen name="Progress" component={ProgressScreen} options={{ title: t("common.tab.progress"), tabBarAccessibilityLabel: t("common.tab.progressA11y"), tabBarButtonTestID: "tab-progress", ...pendingBadge }} />
          <Tab.Screen name="Record" component={RecordScreen} options={{ title: t("common.tab.record"), tabBarAccessibilityLabel: t("common.tab.recordA11y"), tabBarButtonTestID: "tab-record" }} />
          <Tab.Screen name="Adventure" component={AdventureScreen} options={{ title: t("common.tab.adventure"), tabBarAccessibilityLabel: t("common.tab.adventureA11y"), tabBarButtonTestID: "tab-adventure" }} />
          <Tab.Screen name="Profile" component={ProfileScreen} options={{ title: t("common.tab.profile"), tabBarAccessibilityLabel: t("common.tab.profileA11y"), tabBarButtonTestID: "tab-profile" }} />
        </>
      )}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  adaptiveBar: { flexDirection: "row", flexWrap: "wrap", paddingTop: 6, backgroundColor: colors.bg, borderTopWidth: 1, borderTopColor: colors.line2 },
  adaptiveTab: { flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 10, paddingVertical: 8 },
  pendingBadge: { alignSelf: "center", fontFamily: fonts.textBold, fontSize: 11, color: colors.warn },
  label: { fontFamily: fonts.textBold, fontSize: 11, textAlign: "center" },
  // The library centres the icon in a 28 dp slot with the label right under it: the plate (30 dp) is lifted so that it ends
  // 2 dp above the slot's lower edge and never touches the « Séance » label or its accent.
  record: { width: 52, height: 30, borderRadius: 8, backgroundColor: colors.signal, alignItems: "center", justifyContent: "center", transform: [{ translateY: -3 }] },
  recordOn: { backgroundColor: "#E6FA8C" },
});
