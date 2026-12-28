/* F25 — the end of a session, big: the find that takes its colours, or the companion when it has grown, learnt a gesture, or when someone joins. Under
   three seconds; a touch sets it down; already set when the phone reduces motion. */
import { useEffect, useRef, useState } from "react";
import { Animated, Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import type { CompagnonEtat } from "../../core/trouvailles";
import type { EtatTrouvailles } from "../../data/trouvailles";
import { t } from "../../i18n";
import { ditTrouvaille as dit } from "../../i18n/trouvailles";
import { useReducedMotion } from "../../lib/motion";
import { SpaceProvider } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button, FillContext } from "../../ui/Button";
import { InkContext, Txt } from "../../ui/Txt";
import { nomDe, phraseDe, rangement } from "./dire";
import { OMBRE, Scene, Vignette } from "./Images";

export type Rapporte = { trouvailles: string[]; complete: boolean; etat: EtatTrouvailles; /** What the companion gains, drawn as it is shown. `grand`: it takes the big scene. */ gagne: { titre: string; detail: string; c: CompagnonEtat; grand: boolean } | null };
export function SceneTrouvaille({ m, onContinue, onClose }: { m: Rapporte; onContinue: () => void; /** The back button: the scene closes, nothing else happens. */ onClose: () => void }) {
  const insets = useSafeAreaInsets(), { width, height } = useWindowDimensions(), reduit = useReducedMotion(), [pose, poser] = useState(false), [id, ...autres] = m.trouvailles, g = m.gagne, compagnon = g && (g.grand || !id) ? g : null;
  const gains = compagnon ? m.trouvailles : autres, cote = Math.min(width, height * 0.5);
  return (
    <Modal visible animationType={reduit ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SpaceProvider space="aventure"><InkContext.Provider value={colors.surPapier}><FillContext.Provider value={colors.surPapier}>
        <Pressable style={styles.root} onPress={() => poser(true)} accessible={false} accessibilityViewIsModal testID="trouvaille-scene">
          <ScrollView contentContainerStyle={{ flexGrow: 1, paddingTop: compagnon ? 0 : insets.top + 16, paddingBottom: insets.bottom + 20 }}>
            <View style={{ width: cote, alignSelf: "center" }}>{compagnon ? <View accessible accessibilityRole="image" accessibilityLabel={compagnon.detail} testID="scene-compagnon"><Scene c={compagnon.c} decor={m.etat.decor} /></View> : <Revele id={id!} pose={pose || reduit} />}</View>
            <View style={styles.texte}>
              <Txt as="opening" accessibilityRole="header" testID="scene-titre">{compagnon ? compagnon.titre : nomDe(id!)}</Txt>
              <Txt>{compagnon ? compagnon.detail : dit(`${id}.mot`)}</Txt>
              {compagnon ? null : <Txt as="secondary" color={colors.surPapier2} testID="scene-rang">{m.complete ? t("trouvailles.complete") : rangement(m.etat.carnet, id!)}</Txt>}
              {gains.map((x) => <View key={x} style={styles.gain} testID={`scene-gain-${x}`}><Vignette id={x} creux /><View style={{ flex: 1 }}><Txt as="row">{nomDe(x)}</Txt><Txt as="secondary" color={colors.surPapier2}>{rangement(m.etat.carnet, x)}</Txt></View></View>)}
              {compagnon && m.complete ? <Txt as="row">{t("trouvailles.complete")}</Txt> : null}
              {g && !compagnon ? <Txt as="secondary" color={colors.surPapier2} testID="scene-geste">{`${g.titre} : ${g.detail}`}</Txt> : null}
              <View style={{ flex: 1, minHeight: 16 }} />
              <Button kind="secondary" label={t("trouvailles.continuer")} onPress={onContinue} testID="trouvaille-continuer" />
            </View>
          </ScrollView>
        </Pressable>
      </FillContext.Provider></InkContext.Provider></SpaceProvider>
    </Modal>
  );
}

/** The shadow first, then the colours. The movement waits for the picture, three seconds at most: nothing here can hold the way out. */
function Revele({ id, pose }: { id: string; pose: boolean }) {
  const temps = useRef(new Animated.Value(pose ? 1 : 0)).current, [lue, lire] = useState(false), source = ATLAS_IMAGES[`trouvailles/${id}`];
  useEffect(() => { const garde = setTimeout(() => lire(true), 3000); return () => clearTimeout(garde); }, []);
  useEffect(() => {
    if (pose) { temps.setValue(1); return; }
    if (!lue) return;
    const a = Animated.timing(temps, { toValue: 1, duration: 1400, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [pose, lue, temps]);
  if (!source) return <View style={styles.image} />;
  const scale = temps.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.92, 0.97, 1] });
  return (
    <Animated.View style={[styles.image, { transform: [{ scale }] }]} testID={`revele-${id}`}>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: temps.interpolate({ inputRange: [0, 0.35, 0.8, 1], outputRange: [0, OMBRE, 0, 0] }) }]}><Image source={source} style={styles.pleine} tintColor={colors.bg} resizeMode="contain" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors /></Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: temps.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0, 0, 1] }) }]} testID="revele-couleurs"><Image source={source} style={styles.pleine} resizeMode="contain" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors onLoadEnd={() => lire(true)} testID="revele-image" /></Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.papier },
  image: { width: "100%", aspectRatio: 1 },
  pleine: { width: "100%", height: "100%" },
  texte: { flexGrow: 1, gap: 8, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: layout.margin, paddingTop: 24 },
  gain: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 4 },
});
