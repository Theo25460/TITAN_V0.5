/* La vitrine : trois insignes au plus, les mêmes sur le Profil et sur la carte publique (PRF-01). */
import { StyleSheet, View } from "react-native";
import { Insigne as Dessin } from "../../components/Crest";
import { dessiner, type Insigne } from "../../lib/insignes";
import { colors, radius } from "../../theme/tokens";
import { Txt } from "../../ui/Txt";

/** `fond` : la couleur des cases, plus sombre que ce qui les porte. */
export function Trio({ insignes, fond = colors.bg2 }: { insignes: Insigne[]; fond?: string }) {
  const dits = insignes.map((x) => ({ key: x.key, ...dessiner(x) })).filter((x) => x.nom).slice(0, 3);
  if (!dits.length) return null;
  return (
    <View style={styles.trio} testID="vitrine-insignes">
      {dits.map((x) => (
        <View key={x.key} style={[styles.case, { backgroundColor: fond }]} accessible accessibilityLabel={x.nom} testID={`insigne-${x.key}`}>
          <View style={styles.dessin}><Dessin cle={x.dessin} size={64} /></View>
          <Txt as="label" numberOfLines={3}>{x.nom}</Txt>
        </View>
      ))}
      {Array.from({ length: 3 - dits.length }, (_, k) => <View key={k} style={styles.vide} />)}
    </View>
  );
}

const styles = StyleSheet.create({
  trio: { flexDirection: "row", gap: 10 },
  case: { flex: 1, minHeight: 84, gap: 6, padding: 12, borderRadius: radius.r2 },
  // Le relief a une marge transparente : l'insigne s'aligne avec son nom.
  dessin: { marginTop: -4, marginLeft: -4 },
  vide: { flex: 1 },
});
