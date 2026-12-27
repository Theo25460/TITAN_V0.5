/* F24 — the picture of the village: the layers of its state, the light of the hour, what the person placed, and the spot where something moved. */
import { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";
import { Icon } from "../../components/Icon";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { Hameau, type HameauEtat, type HameauLumiere } from "../../core/hameau";
import { ditHameau as dit } from "../../i18n/hameau";
import { useReducedMotion } from "../../lib/motion";
import { colors, spaces } from "../../theme/tokens";

const VOILES = { matin: "rgba(255,206,150,0.14)", soir: "rgba(150,70,40,0.34)", nuit: "rgba(14,24,54,0.62)" } as const;
export const nomVillage = (e: HameauEtat) => e.village.nom || dit("titre");

/** `depuis`: the state already seen; what came after it appears in less than a second. `geste`: the small thing that moved. */
export function Village({ etat, lumiere, depuis = etat.stade, geste = null }: { etat: HameauEtat; lumiere: HameauLumiere; depuis?: number; geste?: string | null }) {
  const reduit = useReducedMotion(), couches = Hameau.couches(etat.stade, lumiere), paraitre = useRef(new Animated.Value(reduit ? 1 : 0)).current, lueur = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduit) { paraitre.setValue(1); return; }
    const a = Animated.parallel([Animated.timing(paraitre, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.sequence([Animated.timing(lueur, { toValue: 1, duration: 500, useNativeDriver: true }), Animated.timing(lueur, { toValue: 0, duration: 900, useNativeDriver: true })])]);
    a.start();
    return () => a.stop();
  }, [reduit, paraitre, lueur, etat.stade, geste]);
  const heure = dit(`moment.${lumiere.moment}`, { saison: dit(`saison.${lumiere.saison}`) }), g = Hameau.GESTES.find((x) => x.id === geste);
  return (
    <View style={styles.cadre} accessible accessibilityRole="image" accessibilityLabel={dit("image", { nom: nomVillage(etat), etat: dit(`etat.${etat.id}`), lumiere: heure })} testID={`hameau-etat-${etat.stade}`}>
      {couches?.images.map(({ etat: n, fichier, place: [left, top, width, height] }) => {
        const source = ATLAS_IMAGES[`hameau/${fichier}`];
        return source ? <Animated.View key={fichier} style={[styles.couche, { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }, n > depuis && { opacity: paraitre }]}><Image source={source} style={styles.image} resizeMode="stretch" fadeDuration={0} /></Animated.View> : null;
      })}
      {Hameau.poses(etat.village, lumiere).map(({ place, fichier, cadre }) => {
        const source = fichier ? ATLAS_IMAGES[`hameau/${fichier}`] : undefined, p = Hameau.PLACES.find((x) => x.id === place), id = `hameau-decor-${place}`;
        return source && cadre ? <Image key={place} source={source} style={[styles.couche, { left: `${cadre[0]}%`, top: `${cadre[1]}%`, width: `${cadre[2]}%`, height: `${cadre[3]}%` }]} resizeMode="stretch" fadeDuration={0} testID={id} />
          : <View key={place} style={[styles.decor, { left: `${p?.x ?? 0}%`, top: `${p?.y ?? 0}%` }]} testID={id}><Icon name="pin" size={18} color={spaces.aventure.accent} /></View>;
      })}
      {couches?.voile ? <View style={[StyleSheet.absoluteFill, { backgroundColor: VOILES[couches.voile] }]} testID={`hameau-voile-${couches.voile}`} /> : null}
      {g ? <Animated.View style={[styles.lueur, { left: `${g.x}%`, top: `${g.y}%`, opacity: reduit ? 0.35 : lueur }]} testID={`hameau-geste-${g.id}`} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  cadre: { width: "100%", aspectRatio: 4 / 5, overflow: "hidden", backgroundColor: colors.bg2 },
  couche: { position: "absolute" },
  image: { width: "100%", height: "100%" },
  decor: { position: "absolute", width: 32, height: 32, marginLeft: -16, marginTop: -16, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg1 },
  lueur: { position: "absolute", width: 72, height: 72, marginLeft: -36, marginTop: -36, borderRadius: 36, backgroundColor: spaces.aventure.accent },
});
