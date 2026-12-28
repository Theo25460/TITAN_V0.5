/* Le relief d'une séance en aplat, son cardio en ligne par-dessus (F39) : deux échelles séparées, chacune dite par ses bornes. */
import { useMemo, useState } from "react";
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { t } from "../i18n";
import { nb } from "../lib/carte";
import { relief, type PointRelief } from "../lib/relief";
import { feuille } from "../theme/mode";
import { colors, radius } from "../theme/tokens";
import { Section } from "../ui/Rows";
import { Txt } from "../ui/Txt";

const HAUT = 132;
export function ReliefSeance({ points }: { points: PointRelief[] }) {
  const [large, setLarge] = useState(0), r = useMemo(() => relief(points, large || 350, HAUT), [points, large]);
  if (!r) return null;
  const n = (v: number) => nb(Math.round(v)), dits = [
    r.alt ? { cle: "alt", ton: colors.forest, dit: t("progres.fiche.profil", { bas: n(r.alt[0]), haut: n(r.alt[1]) }) } : null,
    r.fc ? { cle: "fc", ton: colors.cy, dit: t("progres.fiche.pouls", { bas: n(r.fc[0]), haut: n(r.fc[1]) }) } : null,
  ].filter((x) => x !== null);
  return (
    <View testID="detail-relief">
      <Section title={t(r.alt && r.fc ? "progres.fiche.reliefPouls" : r.alt ? "progres.fiche.relief" : "progres.fiche.courbePouls")}>
        <View style={styles.cles}>{dits.map((d) => <View key={d.cle} style={styles.cle}><View style={[styles.trait, { backgroundColor: d.ton }]} /><Txt as="secondary" style={{ flexShrink: 1 }}>{d.dit}</Txt></View>)}</View>
        <View onLayout={(e) => setLarge(Math.round(e.nativeEvent.layout.width))} style={{ height: HAUT }} accessible accessibilityRole="image" accessibilityLabel={dits.map((d) => d.dit).join(", ")}>
          {large ? (
            <Svg width={large} height={HAUT}>
              {r.aires.map((d, i) => <Path key={`a${i}`} d={d} fill={colors.wood} />)}
              {r.crete.map((d, i) => <Path key={`c${i}`} d={d} fill="none" stroke={colors.forest} strokeWidth={2} strokeLinejoin="round" />)}
              {r.pouls.map((d, i) => <Path key={`p${i}`} d={d} fill="none" stroke={colors.cy} strokeWidth={2} strokeLinejoin="round" />)}
            </Svg>
          ) : null}
        </View>
        <View style={styles.axe} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {r.axe.map((v, i) => <Txt key={i} as="legend" maxFontSizeMultiplier={1.6}>{`${nb(v, i === 3 || r.court ? 1 : 0)}${i === 3 ? " km" : ""}`}</Txt>)}
        </View>
      </Section>
    </View>
  );
}

const styles = feuille(() => ({
  cles: { flexDirection: "row", flexWrap: "wrap", columnGap: 20 },
  cle: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  trait: { width: 14, height: 3, borderRadius: radius.r1 },
  axe: { flexDirection: "row", justifyContent: "space-between" },
}));
