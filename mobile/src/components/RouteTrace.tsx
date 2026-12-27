/* The route of a session, drawn on the brand's contour lines: a shape, no map under it, nothing asked from a map server. Private to the
   athlete: the image to share has its own drawing, without the first and last 300 metres (lib/storyRoute.ts). */
import { useMemo, useState } from "react";
import { Image, StyleSheet, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { t } from "../i18n";
import { projectTrack, type Track } from "../lib/gpsTrack";
import { useSpace } from "../theme/space";
import { colors } from "../theme/tokens";

/* eslint-disable-next-line @typescript-eslint/no-require-imports */
const relief = require("../../assets/brand/relief.png");

/** `track` null: still being read, the place is kept. `top`: what the status bar covers. */
export function RouteTrace({ track, height, top = 0, ink }: { track: Track | null; height: number; top?: number; /** On a colour: its ink, and no ground of its own. */ ink?: string }) {
  const [width, setWidth] = useState(0);
  const space = useSpace();
  const shape = useMemo(() => (track && width ? projectTrack(track, width, height - top, 24) : null), [track, width, height, top]);
  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height, backgroundColor: ink ? undefined : colors.bg1, overflow: "hidden" }} accessible={!!track} accessibilityRole="image" accessibilityLabel={track ? t("entry.result.route") : undefined} testID="result-route">
      <Image source={relief} resizeMode="cover" style={[StyleSheet.absoluteFill, { width: "100%", height: "100%", tintColor: ink ?? colors.tx3 }]} />
      {shape ? (
        <Svg width={width} height={height - top} style={{ marginTop: top }}>
          {shape.segs.map((seg, i) => <Path key={i} d={seg.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("")} fill="none" stroke={ink ?? space.accent} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />)}
          {shape.start ? <Circle cx={shape.start.x} cy={shape.start.y} r={6} fill={ink ? colors.am : colors.bg} stroke={ink ?? space.accent} strokeWidth={4} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}
