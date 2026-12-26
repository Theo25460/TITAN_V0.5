/* N2 : le geste d'un exercice, départ puis arrivée, tracé par le module commun (src/core/web/schemas.js). Le même dessin que sur le site. */
import { memo } from "react";
import Svg, { Circle, Line } from "react-native-svg";
import { View } from "react-native";
import { Schemas } from "../../core";
import { t } from "../../i18n";
import { colors } from "../../theme/tokens";

export const SchemaExercice = memo(function SchemaExercice({ schema, nom }: { schema: string; nom: string }) {
  const d = schema ? Schemas.traits(schema) : null;
  if (!d) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("modeles.exo.schema", { nom })} style={{ width: "100%", maxHeight: 220, aspectRatio: d.largeur / d.hauteur, alignSelf: "center" }} testID="schema-exercice">
      <Svg width="100%" height="100%" viewBox={`0 0 ${d.largeur} ${d.hauteur}`} fill="none" stroke={colors.tx} strokeLinecap="round" accessible={false}>
        {d.lignes.map((l, i) => <Line key={`l${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} strokeWidth={l.e} opacity={l.o ?? 1} />)}
        {d.cercles.map((c, i) => <Circle key={`c${i}`} cx={c.x} cy={c.y} r={c.r} {...(c.plein ? { fill: colors.tx, stroke: "none" } : { strokeWidth: c.e })} opacity={c.o ?? 1} />)}
      </Svg>
    </View>
  );
});
