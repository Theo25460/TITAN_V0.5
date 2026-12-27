/* Le monde en cours, peint derrière le jour et la crête (ACC-01) ; Atlas ouvert (N6), sa vallée vue du belvédère. Il s'efface quand on fait défiler : le titre reste alors sur un fond uni. */
import { useQuery } from "@tanstack/react-query";
import { Animated, Image, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Shade } from "../../components/Shade";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { worldImages } from "../../core/images";
import { useAtlasOuvert } from "../../data/atlas";
import { useOwner } from "../../data/auth";
import { adventureQuery } from "../../data/hooks";
import { aventureEnCours } from "../../lib/aventureAccueil";

const HAUTEUR = 196;
/** La scène est debout : la crête et la vallée sont dans son premier tiers. */
const BELVEDERE = { width: 780, height: 1688, haut: 0.21 };
export function Paysage({ scroll }: { scroll: Animated.Value }) {
  const { top } = useSafeAreaInsets(), { width } = useWindowDimensions(), atlas = useAtlasOuvert();
  const monde = aventureEnCours(useQuery({ ...adventureQuery(useOwner()), enabled: false }).data ?? null)?.monde;
  const debout = Math.max(top + HAUTEUR, (width * BELVEDERE.height) / BELVEDERE.width);
  const opacity = scroll.interpolate({ inputRange: [0, 90], outputRange: [1, 0], extrapolate: "clamp" });
  return (
    <Animated.View style={[styles.cadre, { height: top + HAUTEUR, opacity }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="accueil-paysage">
      {atlas ? <Image source={ATLAS_IMAGES["scenes/belvedere"]} style={{ position: "absolute", left: 0, width, height: debout, top: -BELVEDERE.haut * (debout - top - HAUTEUR) }} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
        : <Image source={worldImages[monde?.image ?? "valley"] ?? worldImages.valley} style={styles.image} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />}
      <View style={StyleSheet.absoluteFill}><Shade from={0.5} start={0.3} to={1} /></View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cadre: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
  image: { width: "100%", height: "100%" },
});
