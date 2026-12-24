/* « Toutes les fonctions » (B2 SIM-01/02): the directory shared with the website (src/core/web/directory.js), searchable with the
   player's own words. A function behind a closed flag is not listed.
   R-8 (D-2): up to three functions pinned on this phone, for this account (data/pins.ts), shown first here. FF-14: what the website alone has is listed apart, under « Sur le site », and opens in the browser.
   C2: labels, hints and groups come from the catalogue by id (settings.directory.*), so a function carries the name of its screen in the
   app; the search also matches those words. A new entry without a key shows the French text of the website module. On iOS the TITAN+ entry is not listed (A1, rule 3.1.1: the
   iPhone app sells nothing; an existing plan stays visible from Profil). */
import { useNavigation } from "@react-navigation/native";
import { useMemo, useState } from "react";
import { Linking, Platform, StyleSheet, View } from "react-native";
import { Button } from "../../components/Button";
import { Field } from "../../components/Field";
import { Icon } from "../../components/Icon";
import { Group, ListRow } from "../../components/ListRow";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { T } from "../../components/Text";
import { Directory, type DirectoryEntry } from "../../core";
import { useServerFlags } from "../../data/flags";
import { usePins } from "../../data/pins";
import { hasMessage, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { localizedWebUrl, siteUrl } from "../../lib/webHub";
import { useSpace } from "../../theme/space";
import { colors, space, TOUCH } from "../../theme/tokens";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Nav = { navigate: (...args: any[]) => void };

// i18n-dynamic: "settings.directory." (label, hint and group of each directory entry, by its id)
// i18n-dynamic: "settings.directory.hintIos."
function dirText(kind: "label" | "hint" | "group", id: string, fr: string): string {
  // E3: on iPhone a hint that names an Android-only connector has its own wording, in French too (the website text names it).
  const ios = `settings.directory.hintIos.${id}`;
  if (kind === "hint" && Platform.OS === "ios" && hasMessage(ios)) return t(ios as MessageKey);
  const key = `settings.directory.${kind}.${id}`;
  return hasMessage(key) ? t(key as MessageKey) : fr;
}
/** A directory entry with its label and hint in the app language (the ids and destinations never change). */
export const localEntry = (e: DirectoryEntry): DirectoryEntry => ({ ...e, label: dirText("label", e.id, e.label), hint: dirText("hint", e.id, e.hint) });

const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’']/g, "'").replace(/[^a-z0-9+' ]+/g, " ").replace(/\s+/g, " ").trim();
/** The website's search (French words and synonyms), then the entries whose label or hint in the app holds every word. */
function search(query: string, platform: "app" | "web", enabled: (key: string) => boolean): DirectoryEntry[] {
  const found = Directory.search(query, platform, enabled);
  const q = norm(query);
  if (!q) return found;
  const words = q.split(" ");
  const more = Directory.list(platform, enabled).filter((e) => !found.includes(e) && words.every((w) => norm(`${dirText("label", e.id, e.label)} ${dirText("hint", e.id, e.hint)}`).includes(w)));
  return [...found, ...more];
}
const listed = (e: DirectoryEntry) => !(Platform.OS === "ios" && e.id === "titanplus");

/** Opens an entry's native destination: a tab of the bar, or a screen of the stack. */
export function openEntry(navigation: Nav, e: DirectoryEntry) {
  const to = e.app;
  if (!to) return;
  // The directory is shared with older builds: Profil was a tab there and Communauté a screen. Both are named by where they are now.
  if ("tab" in to) {
    if (to.tab === "Profile") return navigation.navigate("Profile");
    // Progrès reopens the last view used; this entry is the one of the week.
    return navigation.navigate("Tabs", to.tab === "Progress" ? { screen: "Progress", params: { tab: "stats" } } : { screen: to.tab });
  }
  if (to.screen === "Community") return navigation.navigate("Tabs", { screen: "Community", params: to.params });
  return navigation.navigate(to.screen, to.params);
}

/** The pin beside a row: one tap pins or unpins; with three pinned, it says why nothing happens. */
function PinButton({ entry, pinned, full, onPress, testID }: { entry: DirectoryEntry; pinned: boolean; full: boolean; onPress: () => void; testID: string }) {
  const theme = useSpace();
  const label = pinned ? t("settings.fonctions.unpin", { label: entry.label }) : full ? t("settings.fonctions.pinFull", { label: entry.label }) : t("settings.fonctions.pin", { label: entry.label });
  return (
    <Tap onPress={onPress} accessibilityRole="button" accessibilityLabel={label} testID={testID} style={styles.pin}>
      <Icon name={pinned ? "check" : "plus"} size={20} color={pinned ? theme.accent : full ? colors.tx3 : colors.tx2} />
    </Tap>
  );
}

export function FonctionsScreen() {
  const locale = useLocale();
  const navigation = useNavigation();
  const enabled = useServerFlags();
  const pins = usePins();
  const [query, setQuery] = useState("");
  const [notice, setNotice] = useState("");
  const found = useMemo(() => search(query, "app", enabled).filter(listed).map(localEntry), [query, enabled, locale]);
  // FF-14: the website-only functions (same flags, read for the website), never mixed with the native ones.
  const onSite = useMemo(() => search(query, "web", enabled).filter((e) => !e.app && e.web).map(localEntry), [query, enabled, locale]);
  const shortcuts = pins.entries.filter(listed).map(localEntry);
  const searching = query.trim().length > 0;
  const press = (id: string) => {
    const result = pins.toggle(id);
    setNotice(result === "full" ? t("settings.fonctions.pinsFull") : "");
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
    <Group title={t("settings.fonctions.onSite")}>
      {onSite.map((e, i) => <ListRow key={e.id} icon="globe" title={e.label} subtitle={e.hint} onPress={() => Linking.openURL(localizedWebUrl(siteUrl(e.web!))).catch(() => {})} testID={`site-${e.id}`} last={i === onSite.length - 1} />)}
    </Group>
  ) : null;
  return (
    <Screen keyboard>
      <T variant="small" tone="muted">{t("settings.fonctions.intro")}</T>
      <Field label={t("settings.fonctions.search")} value={query} onChangeText={(v) => { setQuery(v); setNotice(""); }} autoCorrect={false} autoCapitalize="none" returnKeyType="search" placeholder={t("settings.fonctions.placeholder")} testID="fonctions-search" />
      {notice ? <T variant="small" tone="warn" accessibilityLiveRegion="polite" testID="pins-notice">{notice}</T> : null}
      {searching ? (
        found.length || onSite.length ? (
          <>
            {found.length ? (
              <Group title={t("settings.fonctions.count", { count: found.length })}>
                {found.map((e, i) => row(e, i === found.length - 1))}
              </Group>
            ) : null}
            {site}
          </>
        ) : (
          <View style={{ gap: space.s2 }} testID="fonctions-empty" accessibilityLiveRegion="polite">
            <T variant="bodyStrong">{t("settings.fonctions.empty", { query: query.trim() })}</T>
            <T variant="small" tone="muted">{t("settings.fonctions.emptyHint")}</T>
            <View style={{ flexDirection: "row", gap: space.s2 }}>
              <Button small kind="secondary" label={t("settings.fonctions.clear")} onPress={() => setQuery("")} />
              <Button small kind="ghost" label={t("settings.fonctions.help")} onPress={() => navigation.navigate("Help")} />
            </View>
          </View>
        )
      ) : (
        <>
          <Group title={t("settings.fonctions.shortcuts")}>
            {shortcuts.length ? (
              shortcuts.map((e, i) => row(e, i === shortcuts.length - 1, "raccourci"))
            ) : (
              <T variant="small" tone="muted" style={{ padding: space.s4 }} testID="pins-empty">
                {t("settings.fonctions.pinsEmpty")}
              </T>
            )}
          </Group>
          {Directory.GROUPS.map((g) => {
            const items = found.filter((e) => e.group === g.id);
            return items.length ? (
              <Group key={g.id} title={dirText("group", g.id, g.label)}>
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
