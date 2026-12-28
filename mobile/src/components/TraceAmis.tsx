/* F41 — le tracé d'un ami : une ligne, sans carte. Toujours aux mêmes proportions : la place peut être gardée avant la réponse. */
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { TraceAmisRegles as T } from "../core/traceAmis";
import { colors, radius } from "../theme/tokens";

/** La boîte du dessin : 1 000 au plus de côté, et de l'air autour. */
const LARGE = 1700, HAUT = 1060;

export function TraceAmis({ dessin, nom }: { dessin: unknown; /** Ce que l'oreille entend. */ nom: string }) {
  const d = T.valide(dessin);
  if (!d) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={nom} style={{ width: "100%", aspectRatio: LARGE / HAUT, maxHeight: 220, borderRadius: radius.r3, backgroundColor: colors.bg2, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox={`${Math.round((d.w - LARGE) / 2)} ${Math.round((d.h - HAUT) / 2)} ${LARGE} ${HAUT}`}>
        <Path d={T.chemin(d)} fill="none" stroke={colors.cy} strokeWidth={17} strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}
