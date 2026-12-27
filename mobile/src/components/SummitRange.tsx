/* The mountains under a success (F7): the sessions before it, and the summit this one puts there. The same engravings as the website and the
   shared image (js/core/sommets.js), no picture. Decorative: the sentence above says it. 400 ms, once; nothing moves with « reduce motion ». */
import { useEffect, useRef } from "react";
import { Animated, Easing, StyleSheet, View } from "react-native";
import Svg, { G, Path } from "react-native-svg";
import { Summits, type Summit, type SummitKind } from "../core";
import { useReducedMotion } from "../lib/motion";
import { motion } from "../theme/tokens";

const Drawing = ({ range, kind, width, height }: { range: Summit[]; kind: SummitKind; width: number; height: number }) => (
  <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`}>
    {range.map((s, i) => { const { transforme, faces } = Summits.trace(s, kind); return <G key={i} transform={transforme}>{faces.map(([d, color], k) => <Path key={k} d={d} fill={color} />)}</G>; })}
  </Svg>
);

export function SummitRange({ range, kind, width, height }: { range: Summit[]; kind: SummitKind; width: number; height: number }) {
  const reduced = useReducedMotion();
  const set = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { set.setValue(1); return; }
    const move = Animated.timing(set, { toValue: 1, duration: motion.ridge, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    move.start();
    return () => move.stop();
  }, [reduced, set]);
  // A record climbs from behind the edge; the summit of a week comes down on the range.
  const from = kind === "record" ? height : -height * 0.34;
  return (
    <View style={{ width, height, overflow: "hidden" }} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID={`result-range-${kind}`}>
      <Drawing range={range.filter((s) => !s.dernier)} kind={kind} width={width} height={height} />
      <Animated.View testID="result-summit" style={[StyleSheet.absoluteFill, { opacity: kind === "record" ? 1 : set, transform: [{ translateY: set.interpolate({ inputRange: [0, 1], outputRange: [from, 0] }) }] }]}>
        <Drawing range={range.filter((s) => s.dernier)} kind={kind} width={width} height={height} />
      </Animated.View>
    </View>
  );
}
