import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import { Sports, type SportEntry } from "../core";
import { familyColors, colors, radius, space, TOUCH } from "../theme/tokens";
import { Chip } from "./Chip";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";
import { getLocale, t } from "../i18n";

/** Sport chip with its family colour; 260 sports available offline from the website catalogue. */
export function SportChip({ id, selected, onPress, testID }: { id: string; selected?: boolean; onPress: () => void; testID?: string }) {
  const fam = Sports.familyOf(id);
  return (
    <Tap onPress={onPress} testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!selected }} accessibilityLabel={Sports.label(id)} style={[styles.chip, selected && styles.chipOn]}>
      <Icon name={Sports.iconOf(id)} size={18} color={selected ? colors.bg : familyColors[fam]} />
      <T variant="caption" color={selected ? colors.bg : colors.tx} style={styles.chipLabel}>
        {Sports.label(id)}
      </T>
    </Tap>
  );
}

export function SportSearch({ onPick, selected = [], placeholder = t("session.sportSearch.placeholder"), limit = 10 }: { onPick: (id: string) => void; selected?: string[]; placeholder?: string; limit?: number }) {
  const [query, setQuery] = useState("");
  const results: SportEntry[] = useMemo(() => (query.trim() ? Sports.search(query, { limit }) : []), [query, limit]);
  return (
    <View style={{ gap: space.s3 }}>
      <Field value={query} onChangeText={setQuery} placeholder={placeholder} accessibilityLabel={t("session.sportSearch.a11y")} autoCorrect={false} returnKeyType="search" testID="sport-search" />
      {query.trim() && !results.length ? <T variant="small">{t("session.sportSearch.none")}</T> : null}
      {results[0]?.approximate ? <T variant="small" testID="sport-search-approx">{t("session.sportSearch.approx", { query: query.trim() })}</T> : null}
      {results.length ? (
        <View style={styles.wrap}>
          {results.map((r) => (
            <SportChip key={r.id} id={r.id} selected={selected.includes(r.id)} onPress={() => onPick(r.id)} testID={`sport-result-${r.id}`} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Browse one family at a time so the full catalogue is reachable without typing. */
export function SportFamilyPicker({ onPick }: { onPick: (id: string) => void }) {
  const [family, setFamily] = useState<SportEntry["family"] | null>(null);
  const groups = useMemo(() => {
    const catalog = Sports.all().sort((a, b) => a.label.localeCompare(b.label, getLocale()));
    const byFamily = new Map<SportEntry["family"], string[]>();
    for (const sport of catalog) {
      const ids = byFamily.get(sport.family) ?? [];
      ids.push(sport.id);
      byFamily.set(sport.family, ids);
    }
    return byFamily;
  }, [getLocale()]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <View style={{ gap: space.s3 }}>
      <View style={styles.wrap}>
        {Array.from(groups.keys()).map((id) => (
          <Chip key={id} label={Sports.FAMILY_LABEL[id]} icon={Sports.FAMILY_ICON[id]} selected={family === id}
            onPress={() => setFamily(family === id ? null : id)} />
        ))}
      </View>
      {family ? <SportGrid ids={groups.get(family) ?? []} onPick={onPick} /> : null}
    </View>
  );
}

export function SportGrid({ ids, selected = [], onPick }: { ids: string[]; selected?: string[]; onPick: (id: string) => void }) {
  return (
    <View style={styles.wrap}>
      {ids.map((id) => (
        <SportChip key={id} id={id} selected={selected.includes(id)} onPress={() => onPick(id)} testID={`sport-${id}`} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: TOUCH, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.pill, backgroundColor: colors.bg2, borderWidth: 1, borderColor: colors.line2, maxWidth: "100%" },
  chipLabel: { flexShrink: 1 },
  chipOn: { backgroundColor: colors.tx, borderColor: colors.tx },
});
