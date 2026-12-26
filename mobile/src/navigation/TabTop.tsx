/* The top of the five tabs (NAV-13): one title, then the bell and the portrait, 44 points each (48 on Android), and nothing else on the
   right, except the friends of Communauté. The bar takes the status bar, so the screens inside receive a top inset of zero and start right under it. The bell and the
   portrait only read what this phone already holds: a tab never costs a call because of them. */
import { useQuery } from "@tanstack/react-query";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { Animated, AppState, StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar } from "../components/Avatar";
import { Tap } from "../components/Pressable";
import { useOwner } from "../data/auth";
import { adventureQuery, profileQuery } from "../data/hooks";
import { useInbox } from "../data/inbox";
import { formatDate, t, useLocale } from "../i18n";
import { colors } from "../theme/tokens";
import { IconButton, TARGET } from "../ui/Button";
import { ScreenHead } from "../ui/Rows";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TabProps = { navigation: Nav } & Record<string, any>;

/** « Jeudi »: the title of Accueil. */
export const dayTitle = () => {
  const day = formatDate(new Date(), { weekday: "long" });
  return day.charAt(0).toUpperCase() + day.slice(1);
};

function Portrait({ navigation }: { navigation: Nav }) {
  const owner = useOwner();
  const avatar = useQuery({ ...adventureQuery(owner), enabled: false }).data;
  const profile = useQuery({ ...profileQuery(owner), enabled: false }).data;
  const frame = (profile?.appearance as Record<string, unknown> | undefined)?.frame;
  return (
    <Tap onPress={() => navigation.navigate("Profile")} accessibilityRole="button" accessibilityLabel={t("common.nav.profile")} testID="tab-profile-button" borderless style={styles.portrait}>
      <Avatar id={avatar?.owner === owner ? avatar.avatar : null} person={owner} frame={typeof frame === "string" ? frame : null} size={30} />
    </Tap>
  );
}

function Bell({ navigation }: { navigation: Nav }) {
  const { waiting } = useInbox();
  const name = t("common.nav.inbox");
  return <IconButton icon="bell" dot={waiting > 0} label={waiting ? t("common.inbox.waiting", { label: name, count: waiting }) : name} onPress={() => navigation.navigate("Inbox")} testID="tab-inbox-button" dotTestID="inbox-dot" />;
}

/** The bell and the portrait, for the one tab that draws its own title over a map (screens/adventure/AdventureMap.tsx). */
export const TabTools = ({ navigation }: { navigation: Nav }) => <><Bell navigation={navigation} /><Portrait navigation={navigation} /></>;

export function TabFrame({ title, navigation, action, under, behind, children, testID }: { title: string; navigation: Nav; /** One icon of the tab itself, before the bell. */ action?: ReactNode; /** A choice of views, fixed under the title. */ under?: ReactNode; /** A painting under the title and the top of the content. */ behind?: ReactNode; children: ReactNode; testID: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={styles.frame} testID={testID}>
      {behind}
      <View style={{ paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }} testID="tab-top-bar">
        <View style={styles.width}>
          <ScreenHead title={title}>
            {action}
            <Bell navigation={navigation} />
            <Portrait navigation={navigation} />
          </ScreenHead>
          {under}
        </View>
      </View>
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>{children}</SafeAreaInsetsContext.Provider>
    </View>
  );
}

/** A tab screen in its frame, built once. The title is a function read at each render, so it follows the language, and the day.
    `Behind`: what is painted under the title; it follows the scroll of the screen, which receives the same value. `Action`: the icon of the
    tab itself, before the bell. */
export function framed(Screen: ComponentType<TabProps>, title: () => string, testID: string, { Behind, Action }: { Behind?: ComponentType<{ scroll: Animated.Value }>; Action?: ComponentType<{ navigation: Nav }> } = {}) {
  function Framed(props: TabProps) {
    useLocale();
    // The application comes back after midnight: the day in the title is the new one.
    const [, wake] = useState(0);
    const scroll = useRef(new Animated.Value(0)).current;
    useEffect(() => {
      const sub = AppState.addEventListener("change", (state) => { if (state === "active") wake((n) => n + 1); });
      return () => sub.remove();
    }, []);
    return <TabFrame title={title()} navigation={props.navigation} testID={testID} action={Action ? <Action navigation={props.navigation} /> : null} behind={Behind ? <Behind scroll={scroll} /> : null}><Screen {...props} {...(Behind ? { scroll } : null)} /></TabFrame>;
  }
  Framed.displayName = `Framed(${testID})`;
  return Framed;
}

const styles = StyleSheet.create({
  frame: { flex: 1, backgroundColor: colors.bg },
  // On a tablet the title and the content share one column (components/Screen.tsx).
  width: { width: "100%", maxWidth: 720, alignSelf: "center" },
  portrait: { width: TARGET, height: TARGET, alignItems: "center", justifyContent: "center" },
});
