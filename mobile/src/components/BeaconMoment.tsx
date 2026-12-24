/* « Balise allumée » (L2, SEA-22 and AVE-07): the one staged moment of TITAN. The painting of the world, the beacon that lights up, two
   sentences of story, « Continuer ». 1.2 s, once; a touch shortens it, and the phone's « reduce motion » removes it. It shows only what the
   server has confirmed: the caller lights the beacon first, then asks for this moment. */
import { useEffect, useRef } from "react";
import { Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { worldImages } from "../core/images";
import { Codex } from "../core";
import { t } from "../i18n";
import { localWorld } from "../lib/adventureAccess";
import { haptic } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { SpaceProvider } from "../theme/space";
import { colors, layout, motion } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { Shade } from "./Shade";

export type Beacon = { world: string; number: number };

/** The words and the painting of a beacon, or null when the world or the beacon does not exist. */
export function beaconWords({ world, number }: Beacon) {
  const w = Codex.worlds.find((x) => x.id === world), local = w ? localWorld(w) : null, c = local?.chapters[number - 1], next = local?.chapters[number];
  if (!w || !local || !c) return null;
  return {
    image: worldImages[w.image], world: c.boss ? t("entry.beacon.worldDone", { name: local.name }) : local.name, title: t("entry.result.lit", { number }),
    story: [c.boss ? local.ending : c.story, next ? t("entry.beacon.next", { name: next.name }) : ""].filter(Boolean).join(" "), badge: t("entry.beacon.badge", { name: c.title }),
  };
}

const SIGN = 104, STEP = motion.beacon / 3;

export function BeaconMoment({ beacon, onContinue, onClose }: { beacon: Beacon; onContinue: () => void; /** The back button: the moment closes, nothing else happens. */ onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const reduced = useReducedMotion();
  const light = useRef(new Animated.Value(reduced ? 1 : 0)).current, near = useRef(new Animated.Value(reduced ? 1 : 0)).current, far = useRef(new Animated.Value(reduced ? 1 : 0)).current;
  const playing = useRef<Animated.CompositeAnimation | null>(null);
  const words = beaconWords(beacon);
  useEffect(() => {
    haptic("light");
    if (reduced) return;
    const go = (v: Animated.Value, delay: number) => Animated.timing(v, { toValue: 1, duration: STEP * 2, delay, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    playing.current = Animated.parallel([go(light, 0), go(near, STEP / 2), go(far, STEP)]);
    playing.current.start();
    return () => playing.current?.stop();
  }, [reduced, light, near, far]);
  if (!words) return null;
  /** A touch anywhere: the beacon is lit, now. */
  const shorten = () => { playing.current?.stop(); for (const v of [light, near, far]) v.setValue(1); };
  const halo = (v: Animated.Value, size: number, opacity: number, testID: string) => (
    <Animated.View testID={testID} style={[styles.disc, { width: size, height: size, borderRadius: size / 2, opacity: v.interpolate({ inputRange: [0, 1], outputRange: [0, opacity] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }] }]} />
  );
  return (
    <Modal visible animationType={reduced ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SpaceProvider space="aventure">
        <View style={styles.root} accessibilityViewIsModal testID="beacon-moment">
          <Image source={words.image} style={[styles.art, { height: Math.round(height * 0.72) }]} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={[styles.shade, { height: Math.round(height * 0.72) }]} pointerEvents="none"><Shade from={0} start={0.35} end={0.98} to={1} /></View>
          <Pressable style={StyleSheet.absoluteFill} onPress={shorten} accessible={false} importantForAccessibility="no" testID="beacon-shorten" />
          <ScrollView contentContainerStyle={[styles.body, { paddingTop: insets.top + 16, paddingBottom: insets.bottom + 20 }]} pointerEvents="box-none">
            <View style={styles.stage} pointerEvents="none">
              {halo(far, SIGN * 2.1, 0.22, "beacon-far")}
              {halo(near, SIGN * 1.5, 0.34, "beacon-near")}
              <Animated.View style={[styles.disc, styles.sign, { opacity: light.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }), transform: [{ scale: light.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }] }]}>
                <Svg width={SIGN} height={SIGN} viewBox="0 0 104 104"><Path d="m30 57 22-22 22 22M30 77l22-22 22 22" fill="none" stroke={colors.amInk} strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" /></Svg>
              </Animated.View>
            </View>
            <View style={{ gap: 10 }} pointerEvents="none">
              <Txt as="opening">{words.title}</Txt>
              <Txt as="secondary" tone="default">{words.world}</Txt>
              <Txt>{words.story}</Txt>
              <Txt as="row">{words.badge}</Txt>
            </View>
            <Button label={t("entry.beacon.continue")} onPress={onContinue} style={{ marginTop: 14 }} testID="beacon-continue" />
          </ScrollView>
        </View>
      </SpaceProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  art: { position: "absolute", top: 0, left: 0, right: 0, width: "100%" },
  shade: { position: "absolute", top: 0, left: 0, right: 0 },
  body: { flexGrow: 1, width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: layout.margin },
  stage: { flexGrow: 1, minHeight: 236, alignItems: "center", justifyContent: "center" },
  disc: { position: "absolute", backgroundColor: colors.am },
  sign: { width: SIGN, height: SIGN, borderRadius: SIGN / 2 },
});
