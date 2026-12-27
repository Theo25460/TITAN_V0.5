/* The valley the passage finds (N6): its relief, the paths already walked, and the beacons still burning. It is a picture, not a map: nothing
   moves, nothing is touched. Framed on the lights, whatever the size of the screen, as on the website (js/app/atlas-carte.js, apercu). */
import { memo, useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, G, LinearGradient, Path, RadialGradient, Rect, Stop } from "react-native-svg";
import { AtlasPartie, type AtlasEtatJeu, type AtlasPack } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { useReducedMotion } from "../../lib/motion";
import { colors } from "../../theme/tokens";

/** Half of a light, its glow included: it is never cut by the edge. */
const HALO = 22;

/** Where the picture stands: every light whole, and the relief filling the room as far as it can. */
export function cadrer(taille: readonly [number, number], points: readonly (readonly [number, number])[], { width, height }: { width: number; height: number }) {
  const de = (k: 0 | 1) => { const v = points.map((p) => p[k]); return [Math.min(...v), Math.max(...v)] as const; }, [x0, x1] = de(0), [y0, y1] = de(1);
  const z = Math.max(0.08, Math.min(0.5, (width - 2 * HALO) / (x1 - x0), (height - 2 * HALO) / (y1 - y0)));
  const caler = (long: number, vue: number, a: number, b: number) => Math.max(HALO - a, Math.min(vue - HALO - b, long <= vue ? (vue - long) / 2 : Math.min(0, Math.max(vue - long, (vue - a - b) / 2))));
  return { z, x: caler(taille[0] * z, width, x0 * z, x1 * z), y: caler(taille[1] * z, height, y0 * z, y1 * z) };
}

export function Vallee({ pack, etat, feux }: { pack: AtlasPack; etat: AtlasEtatJeu; /** The beacons that burn, in the order they were lit. */ feux: string[] }) {
  const [size, setSize] = useState({ width: 0, height: 0 }), { width, height } = size, { taille: [L, H], lieux, places } = pack.carte;
  const pieces = useMemo(() => AtlasPartie.pieces(pack, etat), [pack, etat]), faits = useMemo(() => AtlasPartie.chemins(pack, etat).filter((c) => c.etat === "fait").flatMap((c) => c.traits), [pack, etat]);
  const ou = width && height ? cadrer([L, H], (feux.length ? feux : [pack.depart]).map((f) => lieux[f]!), size) : null;
  return (
    <View style={styles.vallee} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} pointerEvents="none"
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="atlas-vallee">
      {ou ? (
        <>
          <View style={[styles.plan, { width: L, height: H, transform: [{ translateX: ou.x }, { translateY: ou.y }, { scale: ou.z }] }]}>
            <Image source={ATLAS_IMAGES["carte/nuit"]} style={{ width: L, height: H }} fadeDuration={0} />
            {pieces.map((nom) => { const [left, top, w, h] = places[nom]!; return <Image key={nom} source={ATLAS_IMAGES[`carte/${nom}`]} style={{ position: "absolute", left, top, width: w, height: h }} fadeDuration={0} />; })}
          </View>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs>{(["haut", "bas", "gauche", "droite"] as const).map((cote) => <Fondu key={cote} cote={cote} />)}</Defs>
            <G transform={`translate(${ou.x} ${ou.y}) scale(${ou.z})`}>
              {faits.filter((t) => !t.eau).map((t) => <Path key={`bord-${t.d}`} d={t.d} {...trait} stroke={colors.bg} strokeOpacity={0.55} strokeWidth={6.5 / ou.z} />)}
              {faits.map((t) => <Path key={t.d} d={t.d} {...trait} stroke={colors.tx} strokeWidth={3 / ou.z} strokeDasharray={t.eau ? [7 / ou.z, 8 / ou.z] : undefined} />)}
            </G>
            <Bords x={ou.x} y={ou.y} width={L * ou.z} height={H * ou.z} haut={0.16} cote={0.06} />
            <Bords x={0} y={0} width={width} height={height} haut={0.1} />
          </Svg>
          {feux.map((f, i) => <Feu key={f} lieu={f} rang={i} x={ou.x + lieux[f]![0] * ou.z} y={ou.y + lieux[f]![1] * ou.z} />)}
        </>
      ) : null}
    </View>
  );
}

const trait = { fill: "none", strokeLinecap: "round", strokeLinejoin: "round" } as const;
/** The picture has no frame and no corner: it fades into the ground on its edges. */
function Fondu({ cote }: { cote: "haut" | "bas" | "gauche" | "droite" }) {
  const debout = cote === "haut" || cote === "bas", envers = cote === "bas" || cote === "droite", [a, b] = envers ? [1, 0] : [0, 1];
  return <LinearGradient id={`vallee-${cote}`} x1={debout ? 0 : a} x2={debout ? 0 : b} y1={debout ? a : 0} y2={debout ? b : 0}><Stop offset="0" stopColor={colors.bg} stopOpacity={1} /><Stop offset="1" stopColor={colors.bg} stopOpacity={0} /></LinearGradient>;
}
function Bords({ x, y, width, height, haut, cote = 0 }: { x: number; y: number; width: number; height: number; /** Share of the height, then of the width. */ haut: number; cote?: number }) {
  const h = height * haut, l = width * cote;
  return (
    <>
      <Rect x={x} y={y} width={width} height={h} fill="url(#vallee-haut)" /><Rect x={x} y={y + height - h} width={width} height={h} fill="url(#vallee-bas)" />
      {l ? <><Rect x={x} y={y} width={l} height={height} fill="url(#vallee-gauche)" /><Rect x={x + width - l} y={y} width={l} height={height} fill="url(#vallee-droite)" /></> : null}
    </>
  );
}

/** One beacon: they light up again one after the other, once. */
const Feu = memo(function Feu({ lieu, rang, x, y }: { lieu: string; rang: number; x: number; y: number }) {
  const reduced = useReducedMotion(), k = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { k.setValue(1); return; }
    const anim = Animated.timing(k, { toValue: 1, duration: 700, delay: 350 + rang * 160, easing: Easing.out(Easing.quad), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [k, rang, reduced]);
  return (
    <Animated.View style={{ position: "absolute", left: x - HALO, top: y - HALO, width: 2 * HALO, height: 2 * HALO, opacity: k.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0, 1, 1] }), transform: [{ scale: k.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.2, 1.7, 1] }) }] }} testID={`feu-${lieu}`}>
      <Svg width={2 * HALO} height={2 * HALO}>
        <Defs><RadialGradient id="feu"><Stop offset="0" stopColor={colors.tx} /><Stop offset="0.14" stopColor={colors.tx} /><Stop offset="0.23" stopColor={colors.am} /><Stop offset="0.95" stopColor={colors.am} stopOpacity={0} /></RadialGradient></Defs>
        <Circle cx={HALO} cy={HALO} r={HALO} fill="url(#feu)" />
      </Svg>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  vallee: { flex: 1, minHeight: 120, overflow: "hidden" },
  plan: { position: "absolute", left: 0, top: 0, transformOrigin: "0px 0px" },
});
