/* « Toutes les fonctions » (B2 SIM-01/02): the directory shared with the website (src/core/web/directory.js), searchable with the
   player's own words. A function behind a closed flag is not listed.
   R-8 (D-2): up to three functions pinned on this phone, for this account (data/pins.ts), shown first here and on the QG with the
   navigation of B1. FF-14: what the website alone has is listed apart, under « Sur le site », and opens in the browser. */
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { Icon } from "../../components/Icon";
import { Group, ListRow } from "../../components/ListRow";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { Directory, type DirectoryEntry } from "../../core";
import { useServerFlags } from "../../data/flags";
import { PINS_FULL, usePins } from "../../data/pins";
import { siteUrl } from "../../lib/webHub";
import { useSpace } from "../../theme/space";
import { colors, space, TOUCH } from "../../theme/tokens";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };

/** Opens an entry's native destination: a tab of the bar, or a screen of the stack. */
export function openEntry(navigation: Nav, e: DirectoryEntry) {
  const to = e.app;
  if (!to) return;
  if ("tab" in to) return navigation.navigate("Tabs", { screen: to.tab });
  return navigation.navigate(to.screen, to.params);
}

/** The pin beside a row: one tap pins or unpins; with three pinned, it says why nothing happens. */
function PinButton({ entry, pinned, full, onPress, testID }: { entry: DirectoryEntry; pinned: boolean; full: boolean; onPress: () => void; testID: string }) {
  const theme = useSpace();
  const label = pinned ? `Retirer « ${entry.label} » des raccourcis` : full ? `Trois raccourcis au plus : retire-en un pour épingler « ${entry.label} »` : `Épingler « ${entry.label} » en raccourci`;
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} testID={testID} style={styles.pin}>
      <Icon name={pinned ? "check" : "plus"} size={20} color={pinned ? theme.accent : full ? colors.tx3 : colors.tx2} />
    </Tap>
  );
}

export function FonctionsScreen() {
  const navigation = useNavigation();
  const enabled = useServerFlags();
  const b1 = enabled("screens.nav_b1");
  const pins = usePins();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const found = useMemo(() => Directory.search(query, "app", enabled), [query, enabled]);
  // FF-14: the website-only functions (same flags, read for the website), never mixed with the native ones.
  const onSite = useMemo(() => Directory.search(query, "web", enabled).filter((e) => !e.app && e.web), [query, enabled]);
  const searching = query.trim().length > 0;
  const press = (id: string) => {
    const result = pins.toggle(id);
    setNotice(result === "full" ? PINS_FULL : "");
  };
  const row = (e: DirectoryEntry, last: boolean, prefix = "fonction") => (
    <View key={e.id} style={styles.line}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <ListRow title={e.label} subtitle={e.hint} onPress={() => openEntry(navigation, e)} testID={`${prefix}-${e.id}`} last={last} />
      </View>
      <PinButton entry={e} pinned={pins.ids.includes(e.id)} full={pins.full} onPress={() => press(e.id)} testID={prefix === "fonction" ? `pin-${e.id}` : `${prefix}-pin-${e.id}`} />
    </View>
  );
  const site = onSite.length ? (
    <Group title="Sur le site titan-app.fr">
      {onSite.map((e, i) => <ListRow key={e.id} icon="globe" title={e.label} subtitle={e.hint} onPress={() => Linking.openURL(siteUrl(e.web!)).catch(() => {})} testID={`site-${e.id}`} last={i === onSite.length - 1} />)}
    </Group>
  ) : null;
  return (
    <Screen keyboard>
      <T variant="small" tone="muted">Les fonctions de TITAN, rangées par usage. Cherche avec tes mots : « boutique », « stats », « export »…</T>
      <Field label="Chercher une fonction" value={query} onChangeText={(v) => { setQuery(v); setNotice(""); }} autoCorrect={false} autoCapitalize="none" returnKeyType="search" placeholder="boutique, stats, export…" testID="fonctions-search" />
      {notice ? <T variant="small" tone="warn" accessibilityLiveRegion="polite" testID="pins-notice">{notice}</T> : null}
      {searching ? (
        found.length || onSite.length ? (
          <>
            {found.length ? (
              <Group title={`${found.length} fonction${found.length > 1 ? "s" : ""}`}>
                {found.map((e, i) => row(e, i === found.length - 1))}
              </Group>
            ) : null}
            {site}
          </>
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
        <>
          <Group title="Mes raccourcis">
            {pins.entries.length ? (
              pins.entries.map((e, i) => row(e, i === pins.entries.length - 1, "raccourci"))
            ) : (
              <T variant="small" tone="muted" style={{ padding: space.s4 }} testID="pins-empty">
                Facultatif : épingle jusqu’à trois fonctions avec le bouton + pour les retrouver ici{b1 ? " et à l’Accueil" : ""}. Elles restent sur ce téléphone, pour ce compte.
              </T>
            )}
          </Group>
          {Directory.GROUPS.map((g) => {
            const items = found.filter((e) => e.group === g.id);
            return items.length ? (
              <Group key={g.id} title={g.label}>
                {items.map((e, i) => row(e, i === items.length - 1))}
              </Group>
            ) : null;
          })}
          {site}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: "row", alignItems: "center" },
  pin: { width: TOUCH, height: TOUCH, alignItems: "center", justifyContent: "center" },
});
