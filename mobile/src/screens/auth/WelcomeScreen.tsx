/* Bienvenue (L9 : ENT-05, ENT-06, NAV-12, ABO-05). Une image, un titre, deux boutons : vingt mots au plus, et rien de promis. La montagne
   garde la place que le texte lui laisse ; en très grand texte la page défile, et aucun mot n'est posé sur l'image ni coupé. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useState } from "react";
import { Image, Linking, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Brand } from "../../components/Brand";
import { Shade } from "../../components/Shade";
import { vueEntree } from "../../core/images";
import { useAuth } from "../../data/auth";
import { fetchPublicFlags } from "../../data/api";
import { t } from "../../i18n";
import { PLAY_URL, updateNeeded } from "../../lib/appVersion";
import type { RootParams } from "../../navigation/types";
import { feuille, modeActuel } from "../../theme/mode";
import { colors, layout } from "../../theme/tokens";
import { Button } from "../../ui/Button";
import { Txt } from "../../ui/Txt";

export function WelcomeScreen({ navigation }: NativeStackScreenProps<RootParams, "Welcome">) {
  const insets = useSafeAreaInsets();
  const { notice, clearNotice, startDiscovery } = useAuth();
  // AUD-20: « Essayer sans compte » only when the owner opened discovery accounts (flag auth.anonymous + Supabase anonymous sign-ins).
  const [discovery, setDiscovery] = useState(false);
  // Audit 05, F11: a build the server no longer understands says so before the sign-in fails without a reason.
  const [old, setOld] = useState(false);
  const [starting, setStarting] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetchPublicFlags().then((f) => { if (alive) { setDiscovery(f["auth.anonymous"] === true); setOld(updateNeeded(f)); } });
    return () => {
      alive = false;
    };
  }, []);
  async function discover() {
    clearNotice();
    setDiscoveryError(null);
    setStarting(true);
    try {
      await startDiscovery();
    } catch (e) {
      setDiscoveryError(e instanceof Error ? e.message : String(e));
    } finally {
      setStarting(false);
    }
  }
  // Two sentences, two lines: a phone a little wider than the drawing would otherwise leave « Un » at the end of the first.
  const title = t("auth.welcome.title");
  return (
    <ScrollView style={styles.page} contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + layout.margin }]}>
      <View style={styles.scene}>
        <Image source={vueEntree[modeActuel()]} style={styles.art} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Shade from={0} start={0.8} to={1} />
        <View style={{ paddingTop: insets.top + layout.margin, paddingHorizontal: layout.margin, alignItems: "flex-start" }}>
          <Brand size={32} />
        </View>
        {/* La mention que demande la source du relief, comme sur une carte. */}
        <Txt as="legend" style={styles.credit}>Relief EU-DEM, Copernicus</Txt>
      </View>
      <View style={styles.entry}>
        <Txt as="opening" testID="welcome-title" accessibilityLabel={title}>{title.replace(". ", ".\n")}</Txt>
        {notice ? <Txt tone="attention" accessibilityRole="alert">{notice}</Txt> : null}
        {old ? <Button label={t("common.update.title")} kind="secondary" testID="welcome-update" onPress={() => void Linking.openURL(PLAY_URL).catch(() => {})} /> : null}
        <View style={{ gap: 12 }}>
          <Button label={t("auth.action.createMyAccount")} testID="welcome-signup" onPress={() => { clearNotice(); navigation.navigate("Signup"); }} />
          {discovery ? <Button label={t("auth.welcome.discovery")} kind="secondary" testID="welcome-discovery" loading={starting} onPress={discover} /> : null}
          {discoveryError ? <Txt tone="attention" accessibilityRole="alert">{discoveryError}</Txt> : null}
          <Button label={t("auth.action.haveAccount")} kind="text" testID="welcome-login" onPress={() => { clearNotice(); navigation.navigate("Login"); }} />
        </View>
      </View>
    </ScrollView>
  );
}

const styles = feuille(() => ({
  page: { flex: 1, backgroundColor: colors.bg },
  content: { flexGrow: 1 },
  scene: { flexGrow: 1, minHeight: 240, overflow: "hidden" },
  // A bundled image carries its own pixel size in its style: without an explicit size the painting is not scaled to its box.
  art: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  credit: { position: "absolute", right: 12, bottom: 4 },
  entry: { width: "100%", maxWidth: 480, alignSelf: "center", paddingHorizontal: layout.margin, paddingTop: 12, gap: layout.margin },
}));
