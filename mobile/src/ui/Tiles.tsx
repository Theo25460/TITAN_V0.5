import { type ReactNode } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Icon, type IconName } from "../components/Icon";
import { Tap } from "../components/Pressable";
import { feuille } from "../theme/mode";
import { teinte } from "../theme/teintes";
import { colors, layout, radius } from "../theme/tokens";
import { fits, LARGE, Txt } from "./Txt";

const TILE_GAP = 10;
/** What is seen of the third tile. */
const PEEK = 34;
/** Tiles that scroll sideways: the next one is cut by the edge of the screen, which says there is more. */
export function TileRow({ children, testID }: { children: ReactNode; testID?: string }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.bleed} contentContainerStyle={styles.tiles} testID={testID}>
      {children}
    </ScrollView>
  );
}

/** A session to do again: its mark, its name, its measures. */
export function Tile({ icon, family, title, detail, onPress, accessibilityLabel, testID }: { icon: IconName; family: string; title: string; detail: string; onPress: () => void; accessibilityLabel?: string; testID?: string }) {
  const { fontScale, width } = useWindowDimensions();
  return (
    <Tap onPress={onPress} testID={testID} accessibilityLabel={accessibilityLabel ?? `${title}, ${detail}`} style={[styles.tile, { width: Math.min(158 * Math.max(1, Math.min(fontScale, 1.6)), width - 2 * layout.margin, fontScale > LARGE ? Infinity : (width - layout.margin - 2 * TILE_GAP - PEEK) / 2) }]}>
      <Icon name={icon} size={24} color={colors.tx} />
      <View style={{ gap: 2 }}>
        <Txt as="row" beside={2 * styles.tile.padding}>{title}</Txt>
        <Txt as="secondary" beside={2 * styles.tile.padding}>{detail}</Txt>
      </View>
    </Tap>
  );
}

/** Four sports a line, or `line` of them; three, then two, with a large text. The name is under the mark: the colour of a family never speaks alone. */
export function SportGrid({ sports, onPress, line = 4 }: { line?: 3 | 4; sports: { id: string; name: string; label: string; icon: IconName; family: string }[]; onPress: (id: string) => void }) {
  const { fontScale, width } = useWindowDimensions();
  const columns = fontScale > 1.6 ? 2 : fontScale > LARGE ? 3 : line;
  const room = (Math.min(width, 640) - 2 * layout.margin) / columns;
  return (
    <View style={styles.grid}>
      {sports.map((s) => (
        <Tap key={s.id} onPress={() => onPress(s.id)} accessibilityLabel={s.label} testID={`sport-${s.id}`} style={[styles.sport, { width: `${100 / columns}%` }]}>
          <View style={[styles.square, { backgroundColor: teinte(s.family) ?? colors.bg2 }]}><Icon name={s.icon} size={28} color={colors.tx} /></View>
          <Txt as={fits("label", s.name, room) < 1 ? "legend" : "label"} tone="default" center maxFontSizeMultiplier={Math.max(1, fits("label", s.name, room))}>{s.name}</Txt>
        </Tap>
      ))}
    </View>
  );
}

const styles = feuille(() => ({
  bleed: { marginHorizontal: -layout.margin, flexGrow: 0 },
  tiles: { paddingHorizontal: layout.margin, gap: TILE_GAP },
  tile: { minHeight: 110, padding: 14, gap: 12, justifyContent: "space-between", borderRadius: radius.r3, backgroundColor: colors.bg2 },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 8 },
  sport: { minHeight: layout.targetAndroid, alignItems: "center", gap: 6, paddingVertical: 4, borderRadius: radius.r2 },
  square: { width: 64, height: 56, borderRadius: radius.r2, backgroundColor: colors.bg2, alignItems: "center", justifyContent: "center" },
}));
