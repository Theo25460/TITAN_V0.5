import { useMemo, useState } from "react";
import { View } from "react-native";
import { Sports, type SportEntry } from "../core";
import { feuille } from "../theme/mode";
import { familyColors, colors, radius, space, TOUCH } from "../theme/tokens";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { T } from "./Text";
import { useSpace } from "../theme/space";
import { t } from "../i18n";

/** Sport chip with its family colour, chosen like every other chip (ui/Controls Chip): tinted, with the border of the space; 260 sports available offline from the website catalogue. */
export function SportChip({ id, selected, onPress, testID }: { id: string; selected?: boolean; onPress: () => void; testID?: string }) {
  const fam = Sports.familyOf(id), space = useSpace();
  return (
    <Tap onPress={onPress} testID={testID} accessibilityRole="button" accessibilityState={{ selected: !!selected }} accessibilityLabel={Sports.label(id)} style={[styles.chip, selected && { backgroundColor: space.soft, borderColor: space.accent }]}>
      <Icon name={Sports.iconOf(id)} size={18} color={selected ? space.accent : familyColors[fam]} />
      <T variant="label" color={selected ? space.accent : colors.tx} style={styles.chipLabel}>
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

export function SportGrid({ ids, selected = [], onPick }: { ids: string[]; selected?: string[]; onPick: (id: string) => void }) {
  return (
    <View style={styles.wrap}>
      {ids.map((id) => (
        <SportChip key={id} id={id} selected={selected.includes(id)} onPress={() => onPick(id)} testID={`sport-${id}`} />
      ))}
    </View>
  );
}

const styles = feuille(() => ({
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: space.s2 },
  chip: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: TOUCH, paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.r2, borderWidth: 1, borderColor: colors.line4, maxWidth: "100%" },
  chipLabel: { flexShrink: 1 },
}));
