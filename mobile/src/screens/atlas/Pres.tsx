/* F19 — a place seen close, with one choice or the other. The picture never moves from a version to the next: what changes fades in its place. Framed by the
   rule of the website (deux-histoires.js, cadre). It is a picture: nothing is touched, and the text says what it shows. */
import { memo, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Animated, Easing, Image, StyleSheet, View } from "react-native";
import Svg, { Defs } from "react-native-svg";
import { AtlasPartie, type AtlasEtatJeu, type AtlasPack } from "../../core/atlas";
import { ATLAS_IMAGES } from "../../core/atlasImages.generated";
import { DeuxHistoires } from "../../core/deuxHistoires";
import { useReducedMotion } from "../../lib/motion";
import { Lueur } from "./Carte";
import { Bords, Fondu } from "./Vallee";

export function Pres({ pack, etat, id, valeur }: { pack: AtlasPack; etat: AtlasEtatJeu; id: string; /** The choice to show. */ valeur: string }) {
  const [size, setSize] = useState({ width: 0, height: 0 }), { width, height } = size, [L, H] = pack.carte.taille;
  // Every version is ready at once: only its opacity changes. The pieces with a dash stand over the ground of their place.
  const versions = useMemo(() => new Map(DeuxHistoires.options(pack, id).map((o) => { const e = DeuxHistoires.avec(pack, etat, id, o); return [o, { pieces: AtlasPartie.pieces(pack, e), marques: AtlasPartie.marques(pack, e) }]; })), [pack, etat, id]);
  const pieces = useMemo(() => [...new Set([...versions.values()].flatMap((v) => v.pieces))].sort((a, b) => Number(a.includes("-")) - Number(b.includes("-"))), [versions]);
  const marques = useMemo(() => [...new Map([...versions.values()].flatMap((v) => v.marques.map((m) => [m.id, m]))).values()], [versions]);
  const ici = versions.get(valeur), ou = width && height ? DeuxHistoires.cadre(pack, id, { l: width, h: height }) : null;
  return (
    <View style={styles.vue} onLayout={(e) => setSize({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="versions-carte">
      {ou ? (
        <>
          <View style={[styles.plan, { width: L, height: H, transform: [{ translateX: ou.x }, { translateY: ou.y }, { scale: ou.z }] }]}>
            <Image source={ATLAS_IMAGES["carte/nuit"]} style={{ width: L, height: H }} fadeDuration={0} />
            {pieces.map((nom) => { const [left, top, w, h] = pack.carte.places[nom]!; return <Couche key={nom} la={!!ici?.pieces.includes(nom)} boite={[left, top, w, h]} testID={`pres-${nom}`}><Image source={ATLAS_IMAGES[`carte/${nom}`]} style={{ width: w, height: h }} fadeDuration={0} /></Couche>; })}
            {marques.flatMap((m) => m.lueurs.map(([x, y, r], i) => <Couche key={`${m.id}-${i}`} la={!!ici?.marques.some((q) => q.id === m.id)} boite={[x - r, y - r, 2 * r, 2 * r]}><Lueur id={m.id} place={[r, r, r]} /></Couche>))}
          </View>
          <Svg width={width} height={height} style={StyleSheet.absoluteFill}>
            <Defs><Fondu cote="haut" /><Fondu cote="bas" /></Defs>
            <Bords x={0} y={0} width={width} height={height} haut={0.14} />
          </Svg>
        </>
      ) : null}
    </View>
  );
}

const Couche = memo(function Couche({ la, boite: [left, top, width, height], testID, children }: { la: boolean; boite: readonly [number, number, number, number]; testID?: string; children: ReactNode }) {
  const reduced = useReducedMotion(), k = useRef(new Animated.Value(la ? 1 : 0)).current;
  useEffect(() => {
    if (reduced) { k.setValue(la ? 1 : 0); return; }
    const anim = Animated.timing(k, { toValue: la ? 1 : 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [k, la, reduced]);
  return <Animated.View style={{ position: "absolute", left, top, width, height, opacity: k }} testID={testID}>{children}</Animated.View>;
});

const styles = StyleSheet.create({ vue: { flex: 1, overflow: "hidden" }, plan: { position: "absolute", left: 0, top: 0, transformOrigin: "0px 0px" } });
