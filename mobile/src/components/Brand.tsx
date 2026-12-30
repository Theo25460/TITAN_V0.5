import { StyleSheet, View } from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import { colors } from "../theme/tokens";
import { T } from "./Text";

/** Le logo : un sommet et un rang, le même dessin que titanMark() du site (js/app/icons.js). */
export function Mark({ size, testID }: { size: number; testID?: string }) {
  const trait = { fill: "none", stroke: colors.brand, strokeWidth: 3.2, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 32 32" testID={testID}>
      <Rect width={32} height={32} rx={9} fill={colors.brandGround} />
      <Path d="m9 15.5 7-7 7 7" {...trait} />
      <Path d="m9 23.5 7-7 7 7" {...trait} strokeOpacity={0.5} />
    </Svg>
  );
}

export function Brand({ size = 34, word = true }: { size?: number; word?: boolean }) {
  return (
    <View style={styles.row} accessible accessibilityLabel="TITAN">
      <Mark size={size} />
      {word ? (
        <T variant="h2" style={{ letterSpacing: 2.2, fontSize: size * 0.62, lineHeight: size * 0.75 }} color={colors.tx}>
          TITAN
        </T>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({ row: { flexDirection: "row", alignItems: "center", gap: 10 } });
