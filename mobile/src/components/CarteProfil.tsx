/* N4 : le profil d'une sortie, la barre qui suit le doigt et la réglette des deux poignées. Le même dessin que le site. Un doigt sur la courbe
   promène le point, sur la réglette il tire la poignée la plus proche ; un geste vers le haut ou le bas fait toujours défiler la page. Trois
   curseurs pour un lecteur d'écran : le point, le début et la fin de la portion. */
import { memo, useMemo, useRef, useState } from "react";
import { StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { G, Line, Path } from "react-native-svg";
import { t } from "../i18n";
import { dist, joint, profil, PROFIL_AXE, type Echelle, type Mesure, type Suite } from "../lib/carte";
import { haptic } from "../lib/haptics";
import { feuille } from "../theme/mode";
import { colors, layout } from "../theme/tokens";
import { Txt } from "../ui/Txt";
import { couleursEffort, neutre } from "./CartePlan";

export type Curseur = "ici" | "de" | "a";
const REGLETTE = 44, BORD = layout.margin;

export function CarteProfil({ suite, mesure, echelle, ici, de, a, hauteur = 132, dit, onBouge, onLache }: {
  suite: Suite; mesure: Mesure; echelle: Echelle | null; ici: number; de: number; a: number; hauteur?: number; /** Ce que dit un lecteur d'écran, pour chaque curseur. */ dit: (quoi: Curseur) => string;
  onBouge: (quoi: Curseur, metres: number) => void; /** Le doigt quitte la poignée : la portion est choisie. */ onLache: () => void;
}) {
  const [large, setLarge] = useState(0);
  const geste = useRef<{ x: number; y: number; lx: number; tient: Curseur | null } | null>(null);
  const part = (m: number) => (m / suite.total) * large, metres = (x: number) => Math.max(0, Math.min(1, (x - BORD) / (large || 1))) * suite.total;
  const surReglette = (e: GestureResponderEvent) => e.nativeEvent.locationY > hauteur - PROFIL_AXE / 2;
  const prendre = (e: GestureResponderEvent) => {
    const g = geste.current;
    if (!g || g.tient) return true;
    const m = metres(g.lx);
    g.tient = surReglette(e) ? (Math.abs(m - de) <= Math.abs(m - a) ? "de" : "a") : "ici";
    haptic("selection");
    bouger(e);
    // Android : la page ne reprend plus ce geste. Avant lui, elle défile encore.
    return true;
  };
  const bouger = (e: GestureResponderEvent) => { const g = geste.current; if (g?.tient) onBouge(g.tient, metres(e.nativeEvent.locationX)); };
  const lacher = () => { const g = geste.current; geste.current = null; if (g?.tient && g.tient !== "ici") onLache(); };
  const pas = Math.max(10, suite.total / 100);
  const curseur = (quoi: Curseur, nom: string, valeur: number, style: object) => (
    <View
      style={style} pointerEvents="none" accessible accessibilityRole="adjustable" accessibilityLabel={nom} accessibilityValue={{ text: dit(quoi) }} testID={`carte-${quoi}`}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => { onBouge(quoi, valeur + (e.nativeEvent.actionName === "increment" ? pas : -pas)); if (quoi !== "ici") onLache(); }}
    />
  );
  return (
    <View
      style={[styles.zone, { height: hauteur + REGLETTE }]} testID="carte-profil"
      onTouchStart={(e) => { geste.current = { x: e.nativeEvent.pageX, y: e.nativeEvent.pageY, lx: e.nativeEvent.locationX, tient: null }; }}
      onTouchEnd={(e) => { const g = geste.current; if (g && !g.tient && Math.abs(e.nativeEvent.pageX - g.x) < 8 && Math.abs(e.nativeEvent.pageY - g.y) < 8) onBouge("ici", metres(g.lx)); if (g && !g.tient) geste.current = null; }}
      onTouchCancel={() => { if (!geste.current?.tient) geste.current = null; }}
      onStartShouldSetResponder={surReglette}
      onMoveShouldSetResponder={(e) => { const g = geste.current; if (!g) return false; const dx = Math.abs(e.nativeEvent.pageX - g.x); return dx > 5 && dx > Math.abs(e.nativeEvent.pageY - g.y); }}
      onResponderGrant={prendre} onResponderMove={bouger} onResponderRelease={lacher} onResponderTerminate={lacher} onResponderTerminationRequest={() => false}
    >
      <View style={styles.dedans} pointerEvents="box-none" onLayout={(e) => setLarge(Math.round(e.nativeEvent.layout.width))}>
        {large ? (
          <>
            <Courbe suite={suite} mesure={mesure} echelle={echelle} large={large} hauteur={hauteur} />
            <View pointerEvents="none" style={[styles.voile, { left: 0, width: part(de), height: hauteur - PROFIL_AXE }]} />
            <View pointerEvents="none" style={[styles.voile, { left: part(a), right: 0, height: hauteur - PROFIL_AXE }]} />
            <View pointerEvents="none" style={[styles.barre, { left: part(ici) - 2, height: hauteur - PROFIL_AXE }]}><View style={styles.tete} /></View>
            <View pointerEvents="none" style={[styles.rail, { top: hauteur + REGLETTE - 23 }]}><View style={[styles.choix, { left: part(de), width: Math.max(0, part(a) - part(de)) }]} /></View>
            {[de, a].map((m, i) => <View key={i} pointerEvents="none" style={[styles.poignee, { left: part(m) - 11, top: hauteur + REGLETTE - 33 }]}><View style={[styles.tige, { top: 11 - hauteur, height: hauteur }]} /><View style={styles.bouton} /></View>)}
            {curseur("ici", t("carte.curseur"), ici, { position: "absolute", left: 0, right: 0, top: 0, height: hauteur - PROFIL_AXE })}
            {curseur("de", t("carte.poigneeDe"), de, { position: "absolute", left: part(de) - 22, width: 44, top: hauteur, height: REGLETTE })}
            {curseur("a", t("carte.poigneeA"), a, { position: "absolute", left: part(a) - 22, width: 44, top: hauteur, height: REGLETTE })}
          </>
        ) : null}
      </View>
    </View>
  );
}

const Courbe = memo(function Courbe({ suite, mesure, echelle, large, hauteur }: { suite: Suite; mesure: Mesure; echelle: Echelle | null; large: number; hauteur: number }) {
  const p = useMemo(() => profil(suite, mesure, echelle, large, hauteur), [suite, mesure, echelle, large, hauteur]);
  const mot = (texte: string, style: object, k: string) => <Txt key={k} as="legend" color={k.startsWith("y") || k === "0" ? colors.tx : colors.tx2} maxFontSizeMultiplier={1.3} style={[styles.mot, style]}>{texte}</Txt>;
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={large} height={hauteur}>
        <G opacity={0.82}>{p.bandes.map((b) => { const c = b.niveau < 0 ? neutre() : couleursEffort()[b.niveau]; return <Path key={b.niveau} d={b.d} fill={c} stroke={c} strokeWidth={0.6} />; })}</G>
        {p.lignes.map((l) => <Line key={l.y} x1={0} x2={large} y1={l.y} y2={l.y} stroke={colors.bg} strokeOpacity={0.5} />)}
        <Path d={p.crete} fill="none" stroke={colors.tx} strokeWidth={1.5} strokeLinejoin="round" />
      </Svg>
      {p.lignes.map((l) => mot(l.texte, { left: 8, top: l.y - 18, backgroundColor: colors.bg, paddingHorizontal: 3, opacity: 0.92 }, `y${l.y}`))}
      {mot("0", { left: 6, top: hauteur - 17 }, "x0")}
      {p.axe.map((x) => mot(x.texte, { left: x.x - 24, width: 48, textAlign: "center", top: hauteur - 17 }, `x${x.x}`))}
      {mot(joint(dist(suite.total)), { right: 6, top: hauteur - 17 }, "x1")}
    </View>
  );
});

const styles = feuille(() => ({
  // La réglette déborde d'une demi-poignée de chaque côté : la zone qui sent le doigt prend les marges de la page.
  zone: { marginHorizontal: -BORD, paddingHorizontal: BORD },
  dedans: { flex: 1 },
  voile: { position: "absolute", top: 0, backgroundColor: colors.bg, opacity: 0.68 },
  barre: { position: "absolute", top: 0, width: 4, backgroundColor: colors.tx, borderWidth: 1, borderColor: colors.bg },
  tete: { position: "absolute", left: -7, top: -6, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.tx, borderWidth: 2, borderColor: colors.bg },
  rail: { position: "absolute", left: 0, right: 0, height: 2, backgroundColor: colors.line4 },
  choix: { position: "absolute", top: -1, height: 4, backgroundColor: colors.tx },
  poignee: { position: "absolute", width: 22, height: 22 },
  tige: { position: "absolute", left: 10, width: 2, backgroundColor: colors.tx },
  bouton: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.tx, borderWidth: 3, borderColor: colors.bg },
  mot: { position: "absolute" },
}));
