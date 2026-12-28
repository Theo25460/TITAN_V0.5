/* F25 — the pictures: a find on its square of paper (or only its shadow), and the companion in front of its landscape, two pictures of the same frame.
   A picture that is missing leaves its place and its name: it stops nothing. */
import { Image, StyleSheet, View } from "react-native";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { Compagnon, type CompagnonEtat, type CompagnonGeste } from "../../core/trouvailles";
import type { Decor } from "../../data/trouvailles";
import { colors, radius } from "../../theme/tokens";

const RATIO = 640 / 824, FOCUS = 0.62;
const haut = (part: number) => `${-(1 / RATIO - 1) * part * 100}%` as const;
/** What is still to be found keeps its shape and loses its colours. */
export const OMBRE = 0.34;
export const Objet = ({ id, ombre = false, testID }: { id: string; ombre?: boolean; testID?: string }) => {
  const source = ATLAS_IMAGES[`trouvailles/${id}`];
  return source ? <Image source={source} style={[styles.objet, ombre && { opacity: OMBRE }]} tintColor={ombre ? colors.bg : undefined} resizeMode="contain" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors testID={testID} /> : null;
};
export const Vignette = ({ id, ombre = false, creux = false }: { id: string; ombre?: boolean; /** On paper already. */ creux?: boolean }) => <View style={[styles.vignette, creux && { backgroundColor: colors.papierCreux }]}><Objet id={id} ombre={ombre} testID={`vignette-${id}${ombre ? "-ombre" : ""}`} /></View>;

/** The square of the companion: its paws stay in the frame, the sky gives way. Every pose has its picture (trouvaillesEcrans.test.tsx). */
export function Scene({ c, decor, geste }: { c: CompagnonEtat; decor: Decor; geste?: CompagnonGeste | null }) {
  const pres = c.age ? ATLAS_IMAGES[`compagnon/${Compagnon.image(c, geste ?? c.geste)}`] : ATLAS_IMAGES["compagnon/attend"];
  return (
    <View style={styles.scene} pointerEvents="none">
      <View style={styles.cadre}>
        <Paysage decor={decor} />
        {pres ? <Image source={pres} style={styles.plein} resizeMode="stretch" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors testID="compagnon-image" /> : null}
      </View>
    </View>
  );
}
const Paysage = ({ decor }: { decor: Decor }) => { const source = ATLAS_IMAGES[`compagnon/paysage-${decor}`]; return source ? <Image source={source} style={styles.plein} resizeMode="stretch" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors testID={`paysage-${decor}`} /> : null; };
/** Alone, a landscape is framed by its top: its foot is made to be covered by the grass. */
export const MiniPaysage = ({ decor }: { decor: Decor }) => <View style={styles.scene} pointerEvents="none"><View style={[styles.cadre, { top: haut(0.2) }]}><Paysage decor={decor} /></View></View>;

const styles = StyleSheet.create({
  objet: { width: "100%", height: "100%" },
  // The size is said in full: a picture of the bundle otherwise keeps its own.
  plein: { position: "absolute", left: 0, top: 0, width: "100%", height: "100%" },
  vignette: { width: 56, height: 56, padding: 4, borderRadius: radius.r3, backgroundColor: colors.papier },
  scene: { width: "100%", aspectRatio: 1, overflow: "hidden", backgroundColor: colors.bg2 },
  cadre: { position: "absolute", left: 0, right: 0, aspectRatio: RATIO, top: haut(FOCUS) },
});
