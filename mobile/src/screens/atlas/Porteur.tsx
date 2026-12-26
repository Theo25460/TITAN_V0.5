/* The bearer of the Atlas, seen from behind in the cape: a ground, the cape tinted, then the shade of the cloth. `pion`: on the map; `perso`: large,
   with the companion sitting beside. */
import { Image, StyleSheet, View, type DimensionValue } from "react-native";
import type { AtlasPack, AtlasPerso } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";

export function Porteur({ perso, pack, famille, compagnon, width, height }: { perso: AtlasPerso; pack: AtlasPack; famille: "pion" | "perso"; compagnon?: string | null; width: DimensionValue; height: DimensionValue }) {
  const couche = (nom: string, tintColor?: string, testID?: string) => <Image source={ATLAS_IMAGES[`${famille}/${nom}`]} resizeMode="cover" fadeDuration={0} style={styles.couche} tintColor={tintColor} testID={testID} />;
  return <View style={{ width, height }} testID={`porteur-${famille}`}>
    {couche(`${perso.aide}-fond`)}{couche(`${perso.aide}-cape`, pack.capes[perso.cape]!.couleur)}{couche(`${perso.aide}-ombre`)}{compagnon ? couche(compagnon, undefined, `compagnon-${compagnon}`) : null}
  </View>;
}
const styles = StyleSheet.create({ couche: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" } });
