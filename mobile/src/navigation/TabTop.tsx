/* B2 navigation A (screens.nav_b1): the top of the tabs that have no header of their own (R-14 / C-10), and the way to Profil from every
   tab (R-15 / C-11), as the website's header carries the avatar on every page.
   - Journal and Communauté get a title under the status bar (their screens are a list and a scroll view that start at the very top).
   - Journal holds Progrès as its second segment (Journal | Progrès): Progrès stays its own registered tab, without a button, so
     titan://progres and every link to it keep working; the Journal button stays lit while Progrès is shown.
   - Séance and Aventure keep their full-bleed headers; the Profil button sits over their top-right corner.
   The screens inside are unchanged: the bar takes the status-bar inset, so they receive a top inset of zero. */
import type { ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import { SafeAreaInsetsContext, useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "../components/Icon";
import { Tap } from "../components/Pressable";
import { Segmented } from "../components/Segmented";
import { T } from "../components/Text";
import { SpaceProvider } from "../theme/space";
import { colors, space, TOUCH } from "../theme/tokens";
import { t } from "../i18n";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TabProps = { navigation: Nav } & Record<string, any>;

/** Profil, one tap away from every tab (the website's avatar in its header). */
export function ProfileButton({ navigation, onField = false }: { navigation: Nav; onField?: boolean }) {
  return (
    <Tap onPress={() => navigation.navigate("Profile")} accessibilityRole="button" accessibilityLabel={t("common.tab.profileA11y")} testID="tab-profile-button" style={styles.profile}>
      <View style={[styles.avatar, onField && styles.avatarOnField]}>
        <Icon name="user" size={20} color={colors.tx} />
      </View>
    </Tap>
  );
}

type Segment = "journal" | "progres";

function TabFrame({ title, navigation, segment, children, testID }: { title: string; navigation: Nav; segment?: Segment; children: React.ReactNode; testID: string }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }} testID={testID}>
      <View style={[styles.bar, { paddingTop: insets.top + space.s2, paddingLeft: insets.left + space.s4, paddingRight: insets.right + space.s2 }]} testID="tab-top-bar">
        <View style={styles.row}>
          <T variant="h2" accessibilityRole="header" numberOfLines={1} style={{ flex: 1 }}>{title}</T>
          <ProfileButton navigation={navigation} />
        </View>
        {segment ? (
          <View style={{ paddingRight: space.s2 }}>
            <SpaceProvider space="progres">
              <Segmented<Segment>
                value={segment}
                onChange={(v) => { if (v !== segment) navigation.navigate(v === "progres" ? "Progress" : "JournalTab"); }}
                options={[{ value: "journal", label: t("common.tab.journal") }, { value: "progres", label: t("common.tab.progress") }]}
                accessibilityLabel={t("common.tab.journalOrProgress")}
              />
            </SpaceProvider>
          </View>
        ) : null}
      </View>
      <SafeAreaInsetsContext.Provider value={{ ...insets, top: 0 }}>{children}</SafeAreaInsetsContext.Provider>
    </View>
  );
}

/** The tab screens of navigation A, built once (a stable component per tab). */
/** `title` may be a function, read at each render, so the header follows the app language (C2). */
export function framed(Screen: ComponentType<TabProps>, title: string | (() => string), testID: string, segment?: Segment) {
  function Framed(props: TabProps) {
    return <TabFrame title={typeof title === "function" ? title() : title} navigation={props.navigation} segment={segment} testID={testID}><Screen {...props} /></TabFrame>;
  }
  Framed.displayName = `Framed(${testID})`;
  return Framed;
}

/** Séance and Aventure: their own full-bleed header, with the Profil button over its top-right corner. */
export function withProfileButton(Screen: ComponentType<TabProps>, testID: string) {
  function WithProfile(props: TabProps) {
    const insets = useSafeAreaInsets();
    return (
      <View style={{ flex: 1 }} testID={testID}>
        <Screen {...props} />
        <View pointerEvents="box-none" style={[styles.overlay, { top: insets.top + space.s1, right: insets.right + space.s2 }]}>
          <ProfileButton navigation={props.navigation} onField />
        </View>
      </View>
    );
  }
  WithProfile.displayName = `WithProfile(${testID})`;
  return WithProfile;
}

/** While Progrès (a tab without a button) is shown, the Journal button is the lit one: Progrès is Journal's second segment. */
export function aliasB1<S extends { index: number; routes: { name: string }[] }>(state: S): S {
  if (state.routes[state.index]?.name !== "Progress") return state;
  const journal = state.routes.findIndex((r) => r.name === "JournalTab");
  return journal < 0 ? state : { ...state, index: journal };
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.bg, paddingBottom: space.s2, gap: space.s2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.line },
  row: { flexDirection: "row", alignItems: "center", gap: space.s2, minHeight: TOUCH },
  profile: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
  avatar: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg3 },
  avatarOnField: { backgroundColor: "rgba(0,0,0,0.38)" },
  overlay: { position: "absolute" },
});
