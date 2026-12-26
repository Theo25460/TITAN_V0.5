/* The bearer of the Atlas, seen from behind in the cape: a ground, the cape tinted, then the shade of the cloth. `pion`: on the map; `perso`: large. */
import { Image, StyleSheet, View, type DimensionValue } from "react-native";
import type { AtlasPack, AtlasPerso } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";

export function Porteur({ perso, pack, famille, width, height }: { perso: AtlasPerso; pack: AtlasPack; famille: "pion" | "perso"; width: DimensionValue; height: DimensionValue }) {
  const couche = (nom: "fond" | "cape" | "ombre", tintColor?: string) => <Image source={ATLAS_IMAGES[`${famille}/${perso.aide}-${nom}`]} resizeMode="cover" fadeDuration={0} style={styles.couche} tintColor={tintColor} />;
  return <View style={{ width, height }} testID={`porteur-${famille}`}>{couche("fond")}{couche("cape", pack.capes[perso.cape]!.couleur)}{couche("ombre")}</View>;
}
const styles = StyleSheet.create({ couche: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" } });
