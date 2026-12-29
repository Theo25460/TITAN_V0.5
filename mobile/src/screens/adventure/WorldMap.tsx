/* The map of a world (L5, AVE-04, AVE-18): the painting fills the screen, nine beacons on one path, the places found on foot as quiet
   dots. The drawing is the website's (core/web/aventure-carte.js), stretched between the title and the mission; on a low screen the map
   is taller than the screen and scrolls. A beacon is one target of 48 points and never covers another. */
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { Image, ScrollView, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Icon } from "../../components/Icon";
import { Tap } from "../../components/Pressable";
import { Shade } from "../../components/Shade";
import { Carte, type World } from "../../core";
import type { Campaign } from "../../core/types";
import { worldImages } from "../../core/images";
import { t } from "../../i18n";
import type { Discovery, JourneyModel } from "../../lib/journey";
import { colors, spaces } from "../../theme/tokens";
import { TARGET } from "../../ui/Button";
import { Txt } from "../../ui/Txt";

const FIRST = Carte.BALISES[0]![1], LAST = Carte.BALISES[8]![1];
/** Free height above the last beacon and under the first one. */
const OVER = 34, UNDER = 38;
/** Two beacons in a row stay two targets: under this stretch, the map scrolls instead of closing up. */
const TIGHT = 0.95, LOOSE = 1.3;
/** On a tablet the mission stands at the right: the path takes the height of the screen, a little to the left. */
export const WIDE = { from: 700, width: (all: number) => Math.min(620, all * 0.72), loose: 2.4, centre: 0.42, /** The mission. */ aside: (all: number) => Math.min(380, all * 0.46) };
const centreOf = (width: number) => (width >= WIDE.from ? WIDE.centre : 0.5) * width;
/** Where the path crosses each painting, as a share of its width (css/titan/aventure.css --centre). */
const CENTRE: Record<string, number> = { aube: 0.6, forge: 0.6, aurores: 0.62 };

export type Frame = { width: number; height: number; /** Taken at the top by the title, at the bottom by the mission. */ top: number; bottom: number };

/** The size of the drawing in a frame, and the place of a point in it. */
export function plan({ width, height, top, bottom }: Frame) {
  const wide = width >= WIDE.from, ex = (wide ? WIDE.width(width) : Math.min(width, 520)) / Carte.LARGEUR;
  const ey = Math.min(wide ? WIDE.loose : LOOSE, Math.max(TIGHT, (height - top - bottom - OVER - UNDER) / (FIRST - LAST)));
  const tall = Math.max(height, Math.ceil(top + OVER + (FIRST - LAST) * ey + UNDER + bottom));
  const left = centreOf(width) - (Carte.LARGEUR * ex) / 2, origin = tall - bottom - UNDER - FIRST * ey;
  return { ex, ey, tall, left, origin, at: ([x, y]: readonly [number, number]) => ({ x: left + x * ex, y: origin + y * ey }) };
}
/** The painting covers the plan; it is moved sideways so that the path runs where the ground is. */
export function painting(world: string, width: number, tall: number) {
  const w = Math.max(width, (tall * 16) / 9), h = Math.max(tall, (width * 9) / 16);
  return { width: w, height: h, left: Math.min(0, Math.max(width - w, centreOf(width) - w * (CENTRE[world] ?? 0.56))), top: (tall - h) / 2 };
}

const round = (size: number) => ({ width: size, height: size, borderRadius: size / 2 });
const boxAt = ({ x, y }: { x: number; y: number }, size: number) => ({ position: "absolute" as const, left: x - size / 2, top: y - size / 2, width: size, height: size, alignItems: "center" as const, justifyContent: "center" as const });

export function WorldMap({ world, part, fresh = false, journey, frame, onBeacon, onPlaces }: {
  world: World; part: Campaign | undefined; /** The very first world, about to begin: its first beacon waits, as on the website. */ fresh?: boolean; journey: JourneyModel | null; frame: Frame; onBeacon: (n: number) => void; onPlaces: () => void;
}) {
  const scroll = useRef<ScrollView>(null);
  const p = useMemo(() => plan(frame), [frame]);
  const states = Carte.balises(part ?? (fresh ? { chapter: 1 } : null)), lit = Carte.allumees(part), { trouves, prochain } = Carte.lieux<Discovery>(journey, world.id);
  const here = states.indexOf("ici"), hidden = p.tall - frame.height;
  const [moved, setMoved] = useState("");
  const key = `${world.id}:${here}`;
  // The beacon in progress comes into view, unless the person has moved this map.
  useEffect(() => {
    if (moved === key || !frame.height) return;
    const y = p.at(Carte.BALISES[here < 0 ? (lit ? 8 : 0) : here]!).y, middle = (frame.top + frame.height - frame.bottom) / 2;
    scroll.current?.scrollTo({ y: Math.min(hidden, Math.max(0, y - middle)), animated: false });
  }, [key, moved, p, here, lit, hidden, frame]);
  if (!frame.width || !frame.height) return null;
  const place = (at: readonly [number, number], label: string) => (
    <Tap key="next" onPress={onPlaces} accessibilityLabel={label} testID="map-places" borderless style={boxAt(p.at(at), TARGET)}>
      <View style={[round(28), styles.pin]}><Icon name="pin" size={16} color={colors.tx} /></View>
    </Tap>
  );
  return (
    <>
      <ScrollView ref={scroll} style={StyleSheet.absoluteFill} contentContainerStyle={{ height: p.tall }} showsVerticalScrollIndicator={false} scrollEnabled={hidden > 0} bounces={false}
        onScrollBeginDrag={() => setMoved(key)} testID="world-map">
        <Image source={worldImages[world.image]} style={[styles.art, painting(world.id, frame.width, p.tall)]} resizeMode="cover" accessibilityLabel={t("adventure.map.a11y", { world: world.name })} accessibilityIgnoresInvertColors testID="world-map-painting" />
        <Svg width={Carte.LARGEUR * p.ex} height={Carte.HAUTEUR * p.ey} viewBox={`0 0 ${Carte.LARGEUR} ${Carte.HAUTEUR}`} preserveAspectRatio="none" style={{ position: "absolute", left: p.left, top: p.origin }} pointerEvents="none">
          {Carte.CHEMINS.map((d, i) => i < lit
            ? <Path key={d} d={d} fill="none" stroke={spaces.aventure.accent} strokeWidth={6} strokeLinecap="round" testID={`world-path-earned-${i + 2}`} />
            // Un bord sombre : les points blancs se lisent aussi sur la neige.
            : <Fragment key={d}><Path d={d} fill="none" stroke={colors.bg} strokeOpacity={0.7} strokeWidth={9} strokeLinecap="round" strokeDasharray="2 13" /><Path d={d} fill="none" stroke={colors.tx} strokeWidth={5} strokeLinecap="round" strokeDasharray="2 13" /></Fragment>)}
        </Svg>
        {trouves.map((d, i) => (!prochain && i === trouves.length - 1 ? place(Carte.LIEUX[i]!, t("adventure.places.title")) : <View key={d.id} style={[boxAt(p.at(Carte.LIEUX[i]!), 12), round(12), styles.found]} testID="map-found-place" />))}
        {prochain ? place(Carte.PROCHAIN, t("adventure.places.button", { name: prochain.name })) : null}
        {states.map((state, i) => <Beacon key={i} n={i + 1} name={world.chapters[i]!.name} state={state} at={p.at(Carte.BALISES[i]!)} onPress={() => onBeacon(i + 1)} />)}
      </ScrollView>
      {/* The veil of the title stays while the map moves: a beacon that goes under the title fades. It ends with the title: beacon 9, just below, keeps its light. */}
      <View style={[styles.veil, { height: frame.top + 24 }]} pointerEvents="none"><Shade from={0.78} start={0.3} end={1} to={0} /></View>
    </>
  );
}

/** Lit: a mark. In progress: its number, large, with a halo. To come: its number, and nothing to open. */
function Beacon({ n, name, state, at, onPress }: { n: number; name: string; state: "allumee" | "ici" | "suite"; at: { x: number; y: number }; onPress: () => void }) {
  const accent = spaces.aventure.accent, size = n === 9 ? 36 : 30, testID = `beacon-${n}`;
  if (state === "suite") return (
    <View style={[boxAt(at, TARGET), { zIndex: 1 }]} accessible accessibilityRole="image" accessibilityLabel={t("adventure.map.later", { n })} testID={testID}>
      <View style={[round(size), styles.disc, { borderColor: colors.tx, backgroundColor: colors.bg }]}><Txt as="label" maxFontSizeMultiplier={1.2}>{String(n)}</Txt></View>
    </View>
  );
  const box = boxAt(at, state === "ici" ? 50 : TARGET);
  return (
    <>
      {state === "ici" ? <View style={[boxAt(at, 76), round(76), { backgroundColor: accent, opacity: 0.3 }]} pointerEvents="none" /> : null}
      <Tap onPress={onPress} style={[box, { zIndex: state === "ici" ? 2 : 1 }]} borderless accessibilityLabel={t(state === "ici" ? "adventure.map.here" : "adventure.map.lit", { n, name })} testID={testID}>
        {state === "ici"
          ? <View style={[round(50), styles.disc, { borderColor: colors.tx, backgroundColor: colors.tx }]}><Txt as="section" color={spaces.aventure.ink} maxFontSizeMultiplier={1.2} accessibilityRole="text">{String(n)}</Txt></View>
          : <View style={[round(size), styles.disc, { borderColor: accent, backgroundColor: accent }]}><Icon name="check" size={18} color={spaces.aventure.ink} strokeWidth={3} /></View>}
      </Tap>
    </>
  );
}

const styles = StyleSheet.create({
  // A bundled image carries its own pixel size: its place is always written.
  art: { position: "absolute" },
  veil: { position: "absolute", left: 0, right: 0, top: 0 },
  disc: { alignItems: "center", justifyContent: "center", borderWidth: 2.5 },
  pin: { alignItems: "center", justifyContent: "center", backgroundColor: colors.scrim },
  found: { backgroundColor: colors.tx, borderWidth: 2, borderColor: colors.bg },
});
