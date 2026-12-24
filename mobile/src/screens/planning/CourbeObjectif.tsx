/* La courbe d'un objectif : ce qui est fait, jour après jour, et en pointillé un rythme régulier. Le même dessin que le site (js/ui/graphiques.js,
   « ligne » avec `attendu`), et les mêmes gestes que les autres graphiques : un doigt ou le lecteur d'écran lit jour par jour. */
import { useRef, useState } from "react";
import { StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, Line, Polyline } from "react-native-svg";
import type { Cumul } from "../../core/planning";
import { formatDate, t } from "../../i18n";
import { haptic } from "../../lib/haptics";
import { dateDe } from "../../lib/prevoir";
import { colors, familyColors, layout } from "../../theme/tokens";
import { Txt } from "../../ui/Txt";

const r1 = (n: number) => Math.round(n * 10) / 10;
export function CourbeObjectif({ phrase, c, famille, dire, court, nomJour }: { phrase: string; c: Cumul; famille: string; /** « 72 km » */ dire: (v: number) => string; /** « 72 », sans l'unité */ court: (v: number) => string; nomJour: (k: string) => string }) {
  const { width: fenetre, fontScale } = useWindowDimensions();
  const [largeur, setLargeur] = useState(0), [lu, setLu] = useState<number | null>(null), vu = useRef<number | null>(null);
  const n = c.jours.length, points = c.valeurs.flatMap((v, k) => (v === null ? [] : [{ v, k }])), dernier = points[points.length - 1];
  const hauteur = fenetre >= 700 ? layout.chartWide : layout.chart, echelle = Math.min(1.6, fontScale), marge = Math.round(52 * echelle), trace = Math.max(0, largeur - marge);
  const haut = Math.max(1, ...points.map((p) => p.v), ...c.attendu), bord = haut * 0.04;
  const y = (v: number) => r1((1 - (v + bord) / (haut + 2 * bord)) * hauteur), x = (k: number) => r1(7 + (n > 1 ? k / (n - 1) : 1) * (trace - 14));
  const lire = (k: number) => { const suite = Math.min(points.length - 1, Math.max(0, k)); if (suite === vu.current) return; vu.current = suite; haptic("selection"); setLu(suite); };
  const toucher = (e: GestureResponderEvent) => { if (trace && points.length) lire(Math.round(((e.nativeEvent.locationX - 7) / Math.max(1, trace - 14)) * (n - 1))); };
  const dit = (k: number) => (points[k] ? `${nomJour(c.jours[points[k].k]!)}, ${dire(points[k].v)}` : "");
  const encre = familyColors[famille] ?? colors.cy, bout = c.attendu[n - 1] ?? 0;
  const reperes = n > 2 ? [0, Math.floor((n - 1) / 2), n - 1] : [];
  if (!dernier) return null;
  return (
    <View style={{ gap: 4 }}>
      <Txt as="section" accessibilityRole="header">{phrase}</Txt>
      <View style={styles.lecture} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">{lu === null || !points[lu] ? null : <Txt as="label" center>{dire(points[lu].v)} <Txt as="secondary">{nomJour(c.jours[points[lu].k]!)}</Txt></Txt>}</View>
      <View
        testID="chart" style={{ height: hauteur }} onLayout={(e) => setLargeur(e.nativeEvent.layout.width)}
        onStartShouldSetResponder={() => true} onMoveShouldSetResponder={() => true} onResponderGrant={toucher} onResponderMove={toucher}
        accessible accessibilityRole="adjustable" accessibilityLabel={phrase} accessibilityValue={{ text: dit(lu ?? points.length - 1) }}
        accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => lire((lu ?? points.length - 1) + (e.nativeEvent.actionName === "increment" ? 1 : -1))}
      >
        {trace ? (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width={trace} height={hauteur}>
              <Line x1={0} x2={trace} y1={hauteur - 0.5} y2={hauteur - 0.5} stroke={colors.line2} strokeWidth={1} />
              <Polyline points={c.attendu.map((v, k) => `${x(k)},${y(v)}`).join(" ")} fill="none" stroke={colors.tx2} strokeWidth={1.5} strokeDasharray="3 4" />
              <Polyline points={points.map((p) => `${x(p.k)},${y(p.v)}`).join(" ")} fill="none" stroke={encre} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
              {lu !== null && points[lu] ? <Circle cx={x(points[lu].k)} cy={y(points[lu].v)} r={5} fill={encre} stroke={colors.bg} strokeWidth={2} /> : null}
              <Circle cx={x(dernier.k)} cy={y(dernier.v)} r={6} fill={encre} stroke={colors.bg} strokeWidth={2} />
            </Svg>
            <Txt as="label" maxFontSizeMultiplier={1.6} style={[styles.fin, { width: marge, top: Math.max(0, y(dernier.v) - 10 * echelle) }]}>{court(dernier.v)}</Txt>
            {Math.abs(y(bout) - y(dernier.v)) > 20 * echelle ? <Txt as="legend" maxFontSizeMultiplier={1.6} style={[styles.fin, { width: marge, top: Math.max(0, y(bout) - 8 * echelle) }]}>{court(bout)}</Txt> : null}
          </View>
        ) : null}
      </View>
      <View style={[styles.axe, { marginRight: marge }]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {reperes.map((k) => <Txt key={k} as="legend" maxFontSizeMultiplier={1.6}>{formatDate(dateDe(c.jours[k]!), { day: "numeric", month: "short" })}</Txt>)}
      </View>
    </View>
  );
}
/** « 28 km d'avance sur un rythme régulier », « Dans le rythme », « Un rythme régulier serait à 77 km ». */
export function phraseCourbe(c: Cumul, fait: number, enCours: boolean, km: boolean, dire: (v: number) => string): string {
  if (!enCours) return t("objectifs.finaleCourbe", { fait: dire(fait) });
  // Au départ, l'écart s'arrondit à zéro, ou le nombre attendu à ce qui est déjà fait : c'est être dans le rythme.
  const pas = km ? 10 : 1, ecart = Math.round((fait - c.aujourdhui) * pas) / pas, regulier = Math.round(c.aujourdhui);
  if (c.rythme === "avance" && ecart > 0) return t("objectifs.avance", { ecart: dire(ecart) });
  if (c.rythme === "apres" && regulier > fait) return t("objectifs.apres", { valeur: dire(regulier) });
  return t("objectifs.dedans");
}

const styles = StyleSheet.create({
  lecture: { minHeight: 22, justifyContent: "flex-end" },
  fin: { position: "absolute", right: 0, textAlign: "right" },
  axe: { flexDirection: "row", justifyContent: "space-between", flexWrap: "wrap", columnGap: 8, marginTop: 2 },
});
