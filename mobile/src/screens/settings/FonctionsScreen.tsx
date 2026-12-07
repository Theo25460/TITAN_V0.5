/* « Toutes les fonctions » (B2 SIM-01/02): the directory shared with the website (src/core/web/directory.js), searchable with the
   player's own words. A function behind a closed flag is not listed; one the website alone has is not listed here either. */
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { View } from "react-native";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { Group, ListRow } from "../../components/ListRow";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { Directory, type DirectoryEntry } from "../../core";
import { useServerFlags } from "../../data/flags";
import { space } from "../../theme/tokens";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };

/** Opens an entry's native destination: a tab of the bar, or a screen of the stack. */
export function openEntry(navigation: Nav, e: DirectoryEntry) {
  const to = e.app;
  if (!to) return;
  if ("tab" in to) return navigation.navigate("Tabs", { screen: to.tab });
  return navigation.navigate(to.screen, to.params);
}

export function FonctionsScreen() {
  const navigation = useNavigation();
  const enabled = useServerFlags();
  const [query, setQuery] = useState("");
  const found = useMemo(() => Directory.search(query, "app", enabled), [query, enabled]);
  const searching = query.trim().length > 0;
  return (
    <Screen keyboard>
      <T variant="small" tone="muted">Tout ce que TITAN permet de faire. Cherche avec tes mots : « boutique », « stats », « export »…</T>
      <Field label="Chercher une fonction" value={query} onChangeText={setQuery} autoCorrect={false} autoCapitalize="none" returnKeyType="search" placeholder="boutique, stats, export…" testID="fonctions-search" />
      {searching ? (
        found.length ? (
          <Group title={`${found.length} fonction${found.length > 1 ? "s" : ""}`}>
            {found.map((e, i) => <ListRow key={e.id} title={e.label} subtitle={e.hint} onPress={() => openEntry(navigation, e)} testID={`fonction-${e.id}`} last={i === found.length - 1} />)}
          </Group>
        ) : (
          <View style={{ gap: space.s2 }} testID="fonctions-empty" accessibilityLiveRegion="polite">
            <T variant="bodyStrong">Aucune fonction ne répond à « {query.trim()} ».</T>
            <T variant="small" tone="muted">Essaie un autre mot (« séance », « amis », « export »), ou demande à l’Assistance.</T>
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <Button small kind="secondary" label="Effacer la recherche" onPress={() => setQuery("")} />
              <Button small kind="ghost" label="Assistance" onPress={() => navigation.navigate("Help")} />
            </View>
          </View>
        )
      ) : (
        Directory.GROUPS.map((g) => {
          const items = found.filter((e) => e.group === g.id);
          return items.length ? (
            <Group key={g.id} title={g.label}>
              {items.map((e, i) => <ListRow key={e.id} title={e.label} subtitle={e.hint} onPress={() => openEntry(navigation, e)} testID={`fonction-${e.id}`} last={i === items.length - 1} />)}
            </Group>
          ) : null;
        })
      )}
    </Screen>
  );
}
