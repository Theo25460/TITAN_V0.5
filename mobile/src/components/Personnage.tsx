/* F23 — the character, drawn: the picture of what it wears, the next piece as an outline, the block after a session, and the one big scene. The rules
   are in core/web/personnage.js, what the phone keeps in data/personnage.ts. The same screens as js/app/personnage.js on the website. */
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Modal, Pressable, ScrollView, StyleSheet, useWindowDimensions, View, type DimensionValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Personnage, PersonnageCalques, type PersonnageEtat, type PersonnageScene, type Piece } from "../core";
import { ATLAS_IMAGES } from "../core/atlasImages.generated";
import type { TrainingLog } from "../core/types";
import type { Look, Vue } from "../data/personnage";
import { t } from "../i18n";
import { haptic } from "../lib/haptics";
import { useReducedMotion } from "../lib/motion";
import { SpaceProvider } from "../theme/space";
import { feuille } from "../theme/mode";
import { colors, layout, radius } from "../theme/tokens";
import { Button } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { AttenteJournal } from "./AttenteJournal";
import { Shade } from "./Shade";

/* i18n-dynamic: "personnage.piece." i18n-dynamic: "personnage.objet." i18n-dynamic: "personnage.capes." i18n-dynamic: "personnage.aides." */
export const pieceDite = (id: Piece) => t(`personnage.piece.${id}`);
const objetDit = (f: PersonnageEtat["objets"][number]) => t(`personnage.objet.${f}`);
export const portrait = (e: PersonnageEtat) => {
  const porte = [...e.pieces.map(pieceDite), ...e.objets.map((f) => objetDit(f).split(",")[0])];
  return porte.length ? t("personnage.portrait", { pieces: porte.join(", ") }) : t("personnage.portraitNu");
};
const [TOILE_L, TOILE_H] = PersonnageCalques.TOILE;
const pc = (n: number, sur: number) => `${(n / sur) * 100}%` as const;

/** The character: the shared landscape, itself, the colour of its cape, then the objects of its sports, each at its place on the same
    3:4 canvas, which covers the frame whatever its shape. `muet`: the screen already says it elsewhere. */
export function Figurine({ etat, look, width = "100%", height, muet = false, rounded = true, entier = false, testID = "personnage-figure" }: { etat: PersonnageEtat; look: Look; width?: DimensionValue; height?: DimensionValue; muet?: boolean; rounded?: boolean; /** The whole person, boots to pack, even in a wide frame (the big scene). */ entier?: boolean; testID?: string }) {
  const [cadre, setCadre] = useState({ l: 0, h: 0 }), large = entier ? cadre.h * 0.75 : Math.max(cadre.l, cadre.h * 0.75), haut = large / 0.75;
  const dit = muet ? { importantForAccessibility: "no-hide-descendants" as const, accessibilityElementsHidden: true } : { accessible: true, accessibilityRole: "image" as const, accessibilityLabel: portrait(etat) };
  return (
    <View {...dit} style={[styles.figure, { width }, height === undefined ? { aspectRatio: 3 / 4 } : { height }, !rounded && { borderRadius: 0 }]} testID={testID}
      onLayout={({ nativeEvent: { layout: { width: l, height: h } } }) => setCadre((c) => (c.l === l && c.h === h ? c : { l, h }))}>
      <View style={large ? { position: "absolute", width: large, height: haut, left: (cadre.l - large) / 2, top: (cadre.h - haut) / 2 } : styles.attend}>
        {PersonnageCalques.calques(etat.rang, look.aide, etat.objets).map(({ quoi, image, place: [x, y, l, h] }) => (
          <Image key={image} source={ATLAS_IMAGES[image]} resizeMode="stretch" fadeDuration={0} tintColor={quoi === "cape" ? PersonnageCalques.teinte(look.cape) : undefined} accessibilityIgnoresInvertColors
            style={{ position: "absolute", left: pc(x, TOILE_L), top: pc(y, TOILE_H), width: pc(l, TOILE_L), height: pc(h, TOILE_H) }} />
        ))}
      </View>
    </View>
  );
}

/** The room of the figure while the character is not known: the same size, nothing suggested. */
export const PlaceFigurine = ({ width = "100%", height }: { width?: DimensionValue; height?: DimensionValue }) => <View style={[styles.figure, { width }, height === undefined ? { aspectRatio: 3 / 4 } : { height }]} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden testID="personnage-place" />;

/** The next piece, in outline, and the exact number of active days that brings it. No date, no countdown. */
export function Suivante({ etat, big = false }: { etat: PersonnageEtat; big?: boolean }) {
  if (!etat.entier) return <Txt as="secondary" testID="personnage-sans-nombre">{t("personnage.incomplet")}</Txt>;
  if (!etat.suivante) return <Txt as="secondary" testID="personnage-toutes">{t("personnage.toutes")}</Txt>;
  return (
    <View style={styles.suivante} accessible testID="personnage-suivante">
      <Image source={ATLAS_IMAGES[PersonnageCalques.piece(etat.suivante.id)]} style={styles.ombre} tintColor={colors.tx2} resizeMode="contain" accessibilityIgnoresInvertColors testID="personnage-silhouette" />
      <View style={{ flex: 1 }}>
        <Txt as={big ? "section" : "row"}>{t("personnage.reste", { count: etat.suivante.reste })}</Txt>
        <Txt as="secondary">{t("personnage.suivante", { piece: pieceDite(etat.suivante.id) })}</Txt>
      </View>
    </View>
  );
}

export type Bilan = { genre: "attente" | "incomplet" | "gagne" | "rapproche" | "compte"; etat: PersonnageEtat; scene: PersonnageScene | null };
/** What this session changed. Nothing is said to be earned before the server's answer. */
export function bilanDe(vue: Vue, log: TrainingLog, logs: TrainingLog[], confirmed: boolean): Bilan {
  const here = logs.find((l) => (l.client_event_id ?? l.id) === (log.client_event_id ?? log.id)), o = vue.options;
  if (!here || (!o.visiteur && !confirmed)) return { genre: "attente", etat: vue.etat, scene: null };
  if (!o.entier) return { genre: "incomplet", etat: vue.etat, scene: null };
  const scene = Personnage.scene(here, logs, o);
  return { genre: scene ? "gagne" : Personnage.rapproche(here, logs, o) ? "rapproche" : "compte", etat: scene?.etat ?? vue.etat, scene };
}
const gain = (s: PersonnageScene) => (s.piece ? t("personnage.gagnee", { piece: pieceDite(s.piece) }) : t("personnage.nouvelObjet", { objet: objetDit(s.objets[0]!) }));

export function BlocPersonnage({ bilan, look, attente = null }: { bilan: Bilan; look: Look; attente?: Vue["attente"] }) {
  if (attente) return <View style={styles.bloc} testID="personnage-journal"><PlaceFigurine width="44%" /><View style={{ flex: 1 }}><AttenteJournal raison={attente} suite={t("personnage.telQuel")} /></View></View>;
  const { genre, etat, scene } = bilan;
  const dit = genre === "attente" ? t("personnage.attente") : scene ? gain(scene) : genre === "rapproche" ? t("personnage.rapproche") : genre === "compte" ? t("personnage.dejaCompte") : "";
  return (
    <View style={styles.bloc} testID={`personnage-${genre}`}>
      <Figurine etat={etat} look={look} width="44%" />
      <View style={{ flex: 1, gap: 10 }} accessibilityLiveRegion="polite">
        {dit ? <Txt as={scene ? "section" : "secondary"} beside={160}>{dit}</Txt> : null}
        {genre === "attente" ? null : <Suivante etat={etat} big={!scene} />}
      </View>
    </View>
  );
}

const DEBUT = 300, DUREE = 1400;
/** The one big scene after a session: what was just earned settles on the character. Two seconds at most, once; a touch anywhere sets it down; the
    phone's « reduce motion » shows it already set. It never closes by itself. */
export function ScenePersonnage({ scene, look, onContinue, onClose }: { scene: PersonnageScene; look: Look; onContinue: () => void; /** The back button: the scene closes, nothing else happens. */ onClose: () => void }) {
  const insets = useSafeAreaInsets(), { height } = useWindowDimensions(), reduced = useReducedMotion();
  const pose = useRef(new Animated.Value(reduced ? 1 : 0)).current, playing = useRef<Animated.CompositeAnimation | null>(null);
  useEffect(() => {
    haptic("light");
    if (reduced) return;
    playing.current = Animated.timing(pose, { toValue: 1, duration: DUREE, delay: DEBUT, easing: Easing.inOut(Easing.cubic), useNativeDriver: true });
    playing.current.start();
    return () => playing.current?.stop();
  }, [reduced, pose]);
  const shorten = () => { playing.current?.stop(); pose.setValue(1); };
  const tall = Math.round(height * 0.68), lueur = Math.round(tall * 0.8);
  return (
    <Modal visible animationType={reduced ? "none" : "fade"} onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <SpaceProvider space="aventure">
        <View style={styles.root} accessibilityViewIsModal testID="personnage-scene">
          <View style={{ height: tall }}>
            <Figurine etat={scene.avant} look={look} height="100%" rounded={false} entier muet testID="personnage-avant" />
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: pose, transform: [{ translateY: pose.interpolate({ inputRange: [0, 1], outputRange: [-10, 0] }) }] }]} testID="personnage-apres"><Figurine etat={scene.etat} look={look} height="100%" rounded={false} entier /></Animated.View>
            <Animated.View pointerEvents="none" style={[styles.lueur, { width: lueur, height: lueur, borderRadius: lueur / 2, marginLeft: -lueur / 2, marginTop: -lueur / 2, opacity: pose.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, 0.22, 0] }) }]} />
            <View style={StyleSheet.absoluteFill} pointerEvents="none"><Shade from={0} start={0.88} end={1} to={1} /></View>
          </View>
          <Pressable style={StyleSheet.absoluteFill} onPress={shorten} accessible={false} importantForAccessibility="no" testID="personnage-abreger" />
          <ScrollView style={[StyleSheet.absoluteFill]} contentContainerStyle={[styles.body, { paddingTop: insets.top + Math.round(height * 0.4), paddingBottom: insets.bottom + 20 }]} pointerEvents="box-none">
            <View style={{ gap: 10 }} pointerEvents="none">
              <Txt as="opening" accessibilityRole="header">{gain(scene)}</Txt>
              {scene.etat.jours ? <Txt as="secondary">{t("personnage.jours", { count: scene.etat.jours })}</Txt> : null}
              <Suivante etat={scene.etat} />
            </View>
            <Button label={t("personnage.continuer")} onPress={onContinue} style={{ marginTop: 14 }} testID="personnage-continuer" />
          </ScrollView>
        </View>
      </SpaceProvider>
    </Modal>
  );
}

const styles = feuille(() => ({
  figure: { overflow: "hidden", borderRadius: radius.r3, backgroundColor: colors.bg2 },
  /** Before the frame is measured: nothing is drawn out of shape. */
  attend: { ...StyleSheet.absoluteFill, opacity: 0 },
  suivante: { flexDirection: "row", alignItems: "center", gap: 12 },
  ombre: { width: 64, height: 64 },
  bloc: { flexDirection: "row", alignItems: "center", gap: 16, marginTop: 14 },
  root: { flex: 1, backgroundColor: colors.bg },
  lueur: { position: "absolute", top: "50%", left: "50%", backgroundColor: colors.am },
  body: { flexGrow: 1, justifyContent: "flex-end", width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: layout.margin },
}));
