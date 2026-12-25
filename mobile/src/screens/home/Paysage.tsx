/* Le monde en cours, peint derrière le jour et la crête (ACC-01). Il s'efface quand on fait défiler : le titre reste alors sur un fond uni. */
import { useQuery } from "@tanstack/react-query";
import { Animated, Image, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Shade } from "../../components/Shade";
import { worldImages } from "../../core/images";
import { useOwner } from "../../data/auth";
import { adventureQuery } from "../../data/hooks";
import { aventureEnCours } from "../../lib/aventureAccueil";

const HAUTEUR = 196;
export function Paysage({ scroll }: { scroll: Animated.Value }) {
  const { top } = useSafeAreaInsets();
  const monde = aventureEnCours(useQuery({ ...adventureQuery(useOwner()), enabled: false }).data ?? null)?.monde;
  const opacity = scroll.interpolate({ inputRange: [0, 90], outputRange: [1, 0], extrapolate: "clamp" });
  return (
    <Animated.View style={[styles.cadre, { height: top + HAUTEUR, opacity }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="accueil-paysage">
      <Image source={worldImages[monde?.image ?? "valley"] ?? worldImages.valley} style={styles.image} resizeMode="cover" accessible={false} accessibilityIgnoresInvertColors />
      <View style={StyleSheet.absoluteFill}><Shade from={0.5} start={0.3} to={1} /></View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cadre: { position: "absolute", left: 0, right: 0, top: 0, overflow: "hidden" },
  image: { width: "100%", height: "100%" },
});
