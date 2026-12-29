/* F41 — le tracé dans la feuille de partage : la même image que dans le Fil (components/ImageSeance.tsx), une ligne sur le terrain, sans carte ni lieu. */
import { View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { TraceAmisRegles as T } from "../core/traceAmis";
import { colors } from "../theme/tokens";

/** Une image du Fil au téléphone. */
const L = 390, H = 160;

export function TraceAmis({ dessin, nom }: { dessin: unknown; /** Ce que l'oreille entend. */ nom: string }) {
  const d = T.valide(dessin);
  if (!d) return null;
  const { boite, k } = T.cadre(d, L, H), trait = (stroke: string, large: number) => <Path d={T.chemin(d)} fill="none" stroke={stroke} strokeWidth={large / k} strokeLinecap="round" strokeLinejoin="round" />;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={nom} style={{ width: "100%", aspectRatio: L / H, backgroundColor: colors.ground, overflow: "hidden" }}>
      <Svg width="100%" height="100%" viewBox={boite}>{trait(colors.bg, 9)}{trait(colors.cy, 4.5)}</Svg>
    </View>
  );
}
