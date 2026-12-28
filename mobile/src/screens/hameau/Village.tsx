/* F24 — the picture of the village: the layers of its state, the light of the hour, what the person placed, and the spot where something moved. */
import { useEffect, useRef, useState } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";
import { Icon } from "../../components/Icon";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { Hameau, type HameauEtat, type HameauLumiere } from "../../core/hameau";
import { ditHameau as dit, existeHameau } from "../../i18n/hameau";
import { useReducedMotion } from "../../lib/motion";
import { feuille } from "../../theme/mode";
import { colors, spaces } from "../../theme/tokens";

const VOILES = { matin: "rgba(255,206,150,0.14)", soir: "rgba(96,44,48,0.3)", nuit: "rgba(14,24,54,0.62)" } as const;
export const nomVillage = (e: HameauEtat) => e.village.nom || dit("titre");
export type Bouge = { genre: "stade" | "habitant" | "geste"; id: string };
export const direBouge = (m: Bouge) => (m.genre === "stade" ? dit("bouge.stade", { suite: dit(`suite.${m.id}`) }) : m.genre === "habitant" ? dit("bouge.habitant", { nom: dit(`habitant.${m.id}.nom`) }) : dit(`geste.${m.id}`));

/** The room of the picture while the village is not known: the same size, nothing drawn. */
export const PlaceVillage = () => <View style={[styles.cadre, styles.place]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="hameau-place"><Icon name="home" size={40} color={colors.tx3} /></View>;

/** `depuis`: the state already seen; what came after it appears in less than a second. `geste`: the small thing that moved. `arrive`: who just moved in. `pose`: set down at once. */
export function Village({ etat, lumiere, depuis = etat.stade, geste = null, arrive = null, pose = false }: { etat: HameauEtat; lumiere: HameauLumiere; depuis?: number; geste?: string | null; arrive?: string | null; pose?: boolean }) {
  const reduit = useReducedMotion(), couches = Hameau.couches(etat.stade, lumiere), paraitre = useRef(new Animated.Value(reduit ? 1 : 0)).current, lueur = useRef(new Animated.Value(0)).current;
  // The village shows at once, when every layer is ready: never a roof on nothing while the rest is being read.
  const images = (couches?.images ?? []).flatMap((x) => { const source = ATLAS_IMAGES[`hameau/${x.fichier}`]; return source ? [{ ...x, source }] : []; });
  const [lues, lire] = useState<readonly string[]>([]), pret = images.every((x) => lues.includes(x.fichier));
  useEffect(() => {
    if (reduit || pose) { paraitre.setValue(1); return; }
    if (!pret) return;
    const a = Animated.parallel([Animated.timing(paraitre, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.sequence([Animated.timing(lueur, { toValue: 1, duration: 500, useNativeDriver: true }), Animated.timing(lueur, { toValue: 0, duration: 900, useNativeDriver: true })])]);
    a.start();
    return () => a.stop();
  }, [reduit, pose, pret, paraitre, lueur, etat.stade, geste]);
  const heure = dit(`moment.${lumiere.moment}`, { saison: dit(`saison.${lumiere.saison}`) }), g = Hameau.GESTES.find((x) => x.id === geste);
  return (
    <View style={styles.cadre} accessible accessibilityRole="image" accessibilityLabel={dit("image", { nom: nomVillage(etat), etat: dit(`etat.${etat.id}`), lumiere: heure })} testID={`hameau-etat-${etat.stade}`}>
      <View style={[StyleSheet.absoluteFill, !pret && styles.attend]} testID="hameau-couches">
      {images.map(({ etat: n, fichier, source, place: [left, top, width, height] }) => (
        <Animated.View key={fichier} style={[styles.couche, { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }, n > depuis && { opacity: paraitre }]}>
          <Image source={source} style={styles.image} resizeMode="stretch" fadeDuration={0} onLoadEnd={() => lire((x) => (x.includes(fichier) ? x : [...x, fichier]))} testID={`hameau-couche-${n}`} />
        </Animated.View>
      ))}
      {Hameau.presents(etat.habitants.filter((id) => existeHameau(`habitant.${id}.nom`)), lumiere, etat.stade).map(({ id, fichier, cadre: [left, top, width, height] }) => {
        const source = ATLAS_IMAGES[`hameau/${fichier}`];
        return source ? <Animated.View key={id} style={[styles.couche, { left: `${left}%`, top: `${top}%`, width: `${width}%`, height: `${height}%` }, id === arrive && { opacity: paraitre }]} testID={`hameau-gens-${id}`}><Image source={source} style={styles.image} resizeMode="stretch" fadeDuration={0} /></Animated.View> : null;
      })}
      {Hameau.poses(etat.village, lumiere).map(({ place, fichier, cadre }) => {
        const source = fichier ? ATLAS_IMAGES[`hameau/${fichier}`] : undefined, p = Hameau.PLACES.find((x) => x.id === place), id = `hameau-decor-${place}`;
        return source && cadre ? <Image key={place} source={source} style={[styles.couche, { left: `${cadre[0]}%`, top: `${cadre[1]}%`, width: `${cadre[2]}%`, height: `${cadre[3]}%` }]} resizeMode="stretch" fadeDuration={0} testID={id} />
          : <View key={place} style={[styles.decor, { left: `${p?.x ?? 0}%`, top: `${p?.y ?? 0}%` }]} testID={id}><Icon name="pin" size={18} color={spaces.aventure.accent} /></View>;
      })}
      </View>
      {couches?.voile ? <View style={[StyleSheet.absoluteFill, { backgroundColor: VOILES[couches.voile] }]} testID={`hameau-voile-${couches.voile}`} /> : null}
      {g ? <Animated.View style={[styles.lueur, { left: `${g.x}%`, top: `${g.y}%`, opacity: reduit ? 0.35 : lueur }]} testID={`hameau-geste-${g.id}`} /> : null}
    </View>
  );
}

const styles = feuille(() => ({
  cadre: { width: "100%", aspectRatio: 4 / 5, overflow: "hidden", backgroundColor: colors.bg2 },
  place: { alignItems: "center", justifyContent: "center" },
  couche: { position: "absolute" },
  attend: { opacity: 0 },
  image: { width: "100%", height: "100%" },
  decor: { position: "absolute", width: 32, height: 32, marginLeft: -16, marginTop: -16, borderRadius: 16, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg1 },
  lueur: { position: "absolute", width: 72, height: 72, marginLeft: -36, marginTop: -36, borderRadius: 36, backgroundColor: spaces.aventure.accent },
}));
