/* L2 (SEA-28): every sport of the catalogue, by name. Three letters are enough for a rare one; without a word, the whole list by
   family. Offline: the catalogue is in the application. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo, useState } from "react";
import { SectionList, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Sports } from "../../core";
import { getLocale, t, useLocale } from "../../i18n";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { SearchField } from "../../ui/Controls";
import { ListRow, Sport } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";

type Item = { id: string; label: string; family: string; word?: string };
type Group = { key: string; title: string; data: Item[] };

export function searchSports(query: string): { items: Item[]; near: boolean } {
  const found = Sports.search(query, { limit: 40 });
  return { items: found, near: !!found[0]?.approximate };
}

export function AllSportsScreen({ navigation, route }: NativeStackScreenProps<RootParams, "AllSports">) {
  const locale = useLocale();
  const insets = useSafeAreaInsets();
  const [query, setQuery] = useState("");
  const words = query.trim();
  const families = useMemo<Group[]>(() => {
    const groups = new Map<string, Item[]>();
    for (const s of Sports.all().sort((a, b) => a.label.localeCompare(b.label, getLocale()))) groups.set(s.family, [...(groups.get(s.family) ?? []), s]);
    return Object.keys(Sports.FAMILY_LABEL).filter((f) => groups.has(f)).map((f) => ({ key: f, title: Sports.FAMILY_LABEL[f as keyof typeof Sports.FAMILY_LABEL], data: groups.get(f)! }));
  }, [locale]); // eslint-disable-line react-hooks/exhaustive-deps
  const found = useMemo(() => (words ? searchSports(words) : null), [words]);
  const sections: Group[] = found ? [{ key: "found", title: !found.items.length ? t("entry.all.none") : found.near ? t("entry.all.near") : "", data: found.items.length && !found.near ? found.items : [...found.items, { id: Sports.OTHER, label: Sports.label(Sports.OTHER), family: Sports.familyOf(Sports.OTHER), word: words }] }] : families;
  /** A sport the catalogue does not have (F36) is recorded as « Autre sport »: the word typed goes in the note. */
  const pick = (sport: string, note?: string) => {
    const from = route.params?.change, word = note ? { note } : {};
    if (from) navigation.popTo("SessionForm", sport === from ? { sport } : { sport, from, ...word });
    else navigation.replace("SessionForm", { sport, ...word });
  };
  return (
    <SpaceProvider space="seance">
      <View style={styles.page}>
        <View style={styles.search}>
          <SearchField label={t("entry.all.search")} value={query} onChangeText={setQuery} autoFocus testID="sport-search" onSubmitEditing={() => { const first = found?.items[0]; if (first && !found?.near) pick(first.id); }} />
        </View>
        <SectionList
          sections={sections} keyExtractor={(s) => s.id} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" stickySectionHeadersEnabled={false} initialNumToRender={14}
          contentContainerStyle={{ paddingHorizontal: layout.margin, paddingBottom: insets.bottom + layout.section }}
          renderSectionHeader={({ section }) => (section.title ? <Txt as={found ? "text" : "section"} style={styles.title} accessibilityLiveRegion={found ? "polite" : undefined}>{section.title}</Txt> : null)}
          renderItem={({ item, index, section }) => (
            <ListRow testID={found ? `sport-result-${item.id}` : `sport-${item.id}`} visual={<Sport icon={Sports.iconOf(item.id)} family={item.family} />} title={item.label} detail={item.word ? t("entry.all.other", { word: item.word }) : undefined} onPress={() => pick(item.id, item.word)} chevron={false} last={index === section.data.length - 1} />
          )}
        />
      </View>
    </SpaceProvider>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, width: "100%", maxWidth: 720, alignSelf: "center", backgroundColor: colors.bg },
  search: { paddingHorizontal: layout.margin, paddingVertical: 8 },
  title: { paddingTop: 20, paddingBottom: 8 },
});
