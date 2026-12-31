/* Our ad for TITAN+: a card in the place of a banner, and one full screen in the place of the one that follows a session. Said to be an ad. The
   full screen has a cross, no countdown and no second question. The price is the one the store gave, or none is written (lib/plusPrice.ts). */
import { NavigationContainerRefContext, NavigationContext } from "@react-navigation/native";
import { useContext, useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { houseScreen } from "../ads/house";
import { useAuth } from "../data/auth";
import { Offres } from "../core/offres";
import { t } from "../i18n";
import { useReducedMotion } from "../lib/motion";
import { plusPrice } from "../lib/plusPrice";
import { useSpace } from "../theme/space";
import { colors, layout, radius, space as ecart } from "../theme/tokens";
import { Button, IconButton } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { Icon } from "./Icon";

const DITS = { long: Math.max(...Offres.SEMAINES), n: Offres.nombre("routines", "titan_plus"), vues: Offres.nombre("vues", "titan_plus") };

/** Like a banner of Google: no cross, the word « Publicité », and it never covers anything. The whole card opens the offer. */
export function HouseCard({ testID }: { testID: string }) {
  const navigation = useContext(NavigationContext), space = useSpace(), prix = plusPrice.get();
  return (
    <Pressable style={({ pressed }) => [styles.card, pressed && { opacity: 0.7 }]} accessibilityRole="button" onPress={() => navigation?.navigate("TitanPlus" as never)} testID={testID}>
      <Txt as="secondary">{t("common.ad")}</Txt>
      <Txt as="row">{t("settings.plus.card.titre")}</Txt>
      {prix ? <Txt as="text" testID={`${testID}-prix`}>{prix}</Txt> : null}
      <Txt as="secondary">{t("settings.plus.card.parent")}</Txt>
      <Txt as="button" color={space.accent} style={{ marginTop: 6 }}>{t("analyses.voirPlus")}</Txt>
    </Pressable>
  );
}

/** Mounted once with the application, before anybody is signed in too. An account that leaves takes its screen with it. */
export function HouseScreen() {
  const { owner } = useAuth(), container = useContext(NavigationContainerRefContext), reduced = useReducedMotion();
  const [shown, setShown] = useState<string | null>(null);
  useEffect(() => houseScreen.mount(setShown), []);
  useEffect(() => { if (shown && shown !== owner) setShown(null); }, [shown, owner]);
  if (!shown || shown !== owner) return null;
  const close = () => setShown(null);
  return (
    <Modal visible animationType={reduced ? "none" : "fade"} onRequestClose={close} statusBarTranslucent navigationBarTranslucent>
      <Full onClose={close} onOpen={() => { close(); container?.navigate("TitanPlus" as never); }} />
    </Modal>
  );
}

export function Full({ onClose, onOpen }: { onClose: () => void; onOpen: () => void }) {
  const insets = useSafeAreaInsets(), prix = plusPrice.get();
  const lignes = [t("profil.offre.avantages.comparer", DITS), t("profil.offre.avantages.bilans"), t("profil.offre.avantages.routines", DITS)];
  return (
    <View style={[styles.full, { paddingTop: insets.top + 8, paddingBottom: Math.max(layout.margin, insets.bottom + 8) }]} accessibilityViewIsModal testID="house-screen">
      <View style={[styles.head, { paddingHorizontal: layout.margin, paddingRight: 8 }]}>
        <Txt as="secondary" style={{ flex: 1 }}>{t("common.ad")}</Txt>
        <IconButton icon="close" label={t("settings.plus.card.fermer")} onPress={onClose} testID="house-screen-close" />
      </View>
      <ScrollView contentContainerStyle={styles.middle} bounces={false}>
        <Txt as="opening">{t("settings.plus.card.titre")}</Txt>
        <View style={{ gap: ecart.s3 }}>
          {lignes.map((l) => <View key={l} style={styles.row}><Icon name="check" size={20} color={colors.tx2} /><Txt as="text" beside={32} style={{ flex: 1 }}>{l}</Txt></View>)}
        </View>
        <View style={{ gap: 4 }}>
          {prix ? <Txt as="section" testID="house-screen-prix">{prix}</Txt> : null}
          <Txt as="secondary">{t("settings.plus.card.parent")}</Txt>
        </View>
      </ScrollView>
      <View style={{ paddingHorizontal: layout.margin, gap: 4 }}>
        <Button label={t("analyses.voirPlus")} onPress={onOpen} testID="house-screen-open" />
        <Button kind="text" label={t("common.close")} onPress={onClose} testID="house-screen-leave" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.r3, backgroundColor: colors.bg1, paddingHorizontal: ecart.s4, paddingVertical: ecart.s3, gap: 2 },
  head: { flexDirection: "row", alignItems: "center", marginRight: -8 },
  full: { flex: 1, backgroundColor: colors.bg },
  middle: { flexGrow: 1, justifyContent: "center", paddingHorizontal: layout.margin, paddingVertical: 24, gap: layout.section, width: "100%", maxWidth: 560, alignSelf: "center" },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
});
