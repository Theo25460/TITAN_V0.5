/* F24 — the end of a session, seen from the hamlet: one new thing in the village, or someone who moves in. Asked for by the result screen
   (moment.tsx), which shows one big scene at most. Under a second; a touch sets it down; already set when the phone reduces motion. */
import { useState } from "react";
import { Modal, Pressable, ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Hameau, type HameauEtat, type HameauMouvement } from "../../core/hameau";
import { t } from "../../i18n";
import { ditHameau as dit } from "../../i18n/hameau";
import { useReducedMotion } from "../../lib/motion";
import { SpaceProvider } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Txt } from "../../ui/Txt";
import { direBouge, Village } from "./Village";

export type GrandMouvement = Exclude<HameauMouvement, { genre: "geste" }>;
export function SceneHameau({ etat, mouvement: m, onContinue, onClose }: { etat: HameauEtat; mouvement: GrandMouvement; onContinue: () => void; /** The back button: the scene closes, nothing else happens. */ onClose: () => void }) {
  const insets = useSafeAreaInsets(), { width, height } = useWindowDimensions(), reduit = useReducedMotion(), [pose, poser] = useState(false), stade = m.genre === "stade";
  return (
    <Modal visible animationType={reduit ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SpaceProvider space="aventure">
        <Pressable style={styles.root} onPress={() => poser(true)} accessible={false} accessibilityViewIsModal testID="hameau-scene">
          <ScrollView contentContainerStyle={{ flexGrow: 1, paddingBottom: insets.bottom + 20 }}>
            <View style={{ width: Math.min(width, height * 0.5), alignSelf: "center" }}><Village etat={etat} lumiere={Hameau.lumiere()} depuis={stade ? m.de : etat.stade} arrive={stade ? null : m.id} pose={pose} /></View>
            <View style={styles.texte}>
              <Txt as="opening" accessibilityRole="header">{direBouge(m)}</Txt>
              <Txt as="secondary">{dit(stade ? `etat.${etat.id}` : `habitant.${m.id}.role`)}</Txt>
              <View style={{ flex: 1, minHeight: 16 }} />
              <Button label={t("hameau.continuer")} onPress={onContinue} testID="hameau-continuer" />
            </View>
          </ScrollView>
        </Pressable>
      </SpaceProvider>
    </Modal>
  );
}
const styles = feuille(() => ({
  root: { flex: 1, backgroundColor: colors.bg },
  texte: { flexGrow: 1, gap: 8, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: layout.margin, paddingTop: 24 },
}));
