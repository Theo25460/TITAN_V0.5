/* The Progrès tab (NAV-05, NAV-06, NAV-07): one title, three views, Séances, Statistiques, Records. A view that has been opened stays
   mounted, hidden, so its filters and its place are still there when it comes back; the tab reopens the last view chosen on this phone. */
import type { BottomTabScreenProps } from "@react-navigation/bottom-tabs";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { StyleSheet, View } from "react-native";
import { AdVisible } from "../../components/AdBanner";
import { useOwner } from "../../data/auth";
import { t, useLocale } from "../../i18n";
import { choisirFiltre } from "../../lib/progresFiltre";
import { ownerKey, readJSON, writeJSON } from "../../lib/storage";
import { TabFrame } from "../../navigation/TabTop";
import type { ProgressView, TabParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { layout } from "../../theme/tokens";
import { Segmented } from "../../ui/Controls";
import { JournalScreen } from "./JournalScreen";
import { ProgressScreen } from "./ProgressScreen";
import { RecordsScreen } from "./RecordsScreen";

const VIEWS: readonly ProgressView[] = ["sessions", "stats", "records"];
const isView = (v: unknown): v is ProgressView => VIEWS.includes(v as ProgressView);
// The three screens keep their own way of reading the navigation: the list of sessions takes it as props.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const SCREENS: Record<ProgressView, ComponentType<any>> = { sessions: JournalScreen, stats: ProgressScreen, records: RecordsScreen };
export const progressViewKey = (owner: string) => ownerKey("progress-view", owner);

export function ProgressTab({ navigation, route }: BottomTabScreenProps<TabParams, "Progress">) {
  useLocale();
  const owner = useOwner();
  const asked = isView(route.params?.tab) ? route.params.tab : null;
  const { sport, periode } = route.params ?? {};
  const [view, setView] = useState<ProgressView | null>(asked);
  const opened = useRef(new Set<ProgressView>());

  // Without a link, the last view chosen on this phone. A choice made while it is being read wins.
  useEffect(() => {
    let live = true;
    readJSON<unknown>(progressViewKey(owner), null).then((v) => { if (live) setView((now) => now ?? (isView(v) ? v : "sessions")); });
    return () => { live = false; };
  }, [owner]);
  // A link names a view. It is read once, then forgotten, so that the same link works again later.
  useEffect(() => {
    if (!asked) return;
    setView(asked);
    if (sport || periode) choisirFiltre(owner, { ...(sport ? { sport } : {}), ...(periode ? { periode } : {}) });
    navigation.setParams({ tab: undefined, sport: undefined, periode: undefined });
  }, [asked, sport, periode, owner, navigation]);

  const choose = (v: ProgressView) => {
    setView(v);
    writeJSON(progressViewKey(owner), v).catch(() => {});
  };
  if (view) opened.current.add(view);
  // i18n-dynamic: "common.tab." (the three views)
  const title = t("common.tab.progress");
  return (
    <TabFrame title={title} navigation={navigation} testID="tab-progress-screen" under={
      <SpaceProvider space="progres">
        <View style={styles.views}>
          <Segmented<ProgressView> tabs testID="progress-view" label={title} value={view ?? "sessions"} onChange={choose} options={VIEWS.map((v) => ({ value: v, label: t(`common.tab.${v}`) }))} />
        </View>
      </SpaceProvider>
    }>
      {VIEWS.filter((v) => opened.current.has(v)).map((v) => {
        const Screen = SCREENS[v], on = v === view;
        return (
          <View key={v} style={on ? styles.shown : styles.hidden} accessibilityElementsHidden={!on} importantForAccessibility={on ? "auto" : "no-hide-descendants"}>
            {/* A hidden view shows no advertisement: arriving on a view is what counts as opening it. */}
            <AdVisible.Provider value={on}><Screen navigation={navigation} route={route} tab /></AdVisible.Provider>
          </View>
        );
      })}
    </TabFrame>
  );
}

const styles = StyleSheet.create({
  views: { paddingHorizontal: layout.margin, paddingBottom: 12 },
  shown: { flex: 1 },
  hidden: { display: "none" },
});
