/* N4 : choisir un lieu sur la carte (zones privées). La carte glisse sous un point fixe, au milieu ; toucher un endroit l'amène sous le point.
   Les mêmes règles que le site (js/app/carte-plan.js, viser) : le cercle garde sa taille en mètres, et de trop loin aucun lieu n'est choisi. */
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { t } from "../i18n";
import { metresParPoint, refuserFond, type Fond, type Lieu } from "../lib/carte";
import { reducedMotion } from "../lib/motion";
import { feuille } from "../theme/mode";
import { colors, radius, spaces } from "../theme/tokens";
import { IconButton } from "../ui/Button";
import { Txt } from "../ui/Txt";
import { CREDIT_OSM, moteur, OSM_URL, PATIENCE_MS } from "./CartePlan";
import { Tap } from "./Pressable";

const HAUTE = 260, VU = 12, LOIN = { center: [2.4, 46.6] as [number, number], zoom: 4.6 };
export type ViseeRef = { aller(p: { lat: number; lon: number }): void };
type Vue = { lat: number; lon: number; zoom: number };

export function CarteVisee({ fond, lieu, rayon, nom, aide, onLieu, onPret, onPanne, ref }: {
  fond: Fond; lieu: Lieu | null; rayon: number; nom: string; aide: string;
  /** Ce qui est sous le point après un geste ; null tant que le cercle est trop petit pour montrer ce qu'il couvre. */ onLieu: (p: Lieu | null) => void;
  onPret: () => void; onPanne: () => void; ref?: Ref<ViseeRef>;
}) {
  const M = moteur(), camera = useRef<import("@maplibre/maplibre-react-native").CameraRef>(null), geste = useRef(false);
  /** Le cercle prend sept dixièmes de la hauteur : la rue et ses voisines se lisent autour. */
  const zoomPour = (lat: number, m = rayon) => Math.min(17, Math.log2((metresParPoint(lat, 0) * 0.35 * HAUTE) / m));
  const [depart] = useState(() => (lieu ? { center: [lieu.lon, lieu.lat] as [number, number], zoom: zoomPour(lieu.lat) } : LOIN));
  const [vue, setVue] = useState<Vue>({ lat: depart.center[1], lon: depart.center[0], zoom: depart.zoom }), [prete, setPrete] = useState(false);
  const large = (v: Vue, m = rayon) => m / metresParPoint(v.lat, v.zoom), rond = large(vue);
  const dit = useRef({ onLieu, onPret, onPanne }); dit.current = { onLieu, onPret, onPanne };
  const manque = () => { refuserFond(); dit.current.onPanne(); };
  useEffect(() => { if (!M) dit.current.onPanne(); }, [M]);
  useEffect(() => { if (prete || !M) return; const m = setTimeout(manque, PATIENCE_MS); return () => clearTimeout(m); }, [prete, M]);
  /** `choisi` : un geste de la personne, dont le résultat devient le lieu. */
  const bouger = (v: Vue, choisi: boolean) => { geste.current = choisi; setVue(v); camera.current?.easeTo({ center: [v.lon, v.lat], zoom: v.zoom, duration: choisi && !reducedMotion() ? 300 : 0 }); };
  useImperativeHandle(ref, () => ({ aller: (p) => bouger({ ...p, zoom: zoomPour(p.lat) }, false) }));
  // Le cercle change de taille sous les yeux ; la carte ne bouge que s'il déborde ou disparaît.
  const avant = useRef(rayon);
  useEffect(() => {
    const vu = large(vue, avant.current) >= VU; avant.current = rayon;
    if (vu && (rond < VU || rond * 2 > HAUTE * 0.9)) bouger({ ...vue, zoom: zoomPour(vue.lat) }, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- le rayon seul décide
  }, [rayon]);
  if (!M) return null;
  const { Map, Camera } = M;
  const lire = (e: { nativeEvent: { center: readonly number[]; zoom: number } }): Vue => ({ lon: e.nativeEvent.center[0]!, lat: e.nativeEvent.center[1]!, zoom: e.nativeEvent.zoom });
  const zoomer = (de: number) => bouger({ ...vue, zoom: Math.max(4, Math.min(17, vue.zoom + de)) }, true);
  return (
    <View style={styles.plan} testID="zone-plan">
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={nom} accessibilityHint={aide}>
        <Map style={StyleSheet.absoluteFill} mapStyle={fond.style} androidView="texture" attribution={false} logo={false} compass={false} touchRotate={false} touchPitch={false} doubleTapZoom={false}
          onDidFinishLoadingStyle={() => { setPrete(true); dit.current.onPret(); }} onDidFailLoadingMap={() => { if (!prete) manque(); }}
          onRegionIsChanging={(e) => setVue(lire(e))}
          onRegionDidChange={(e) => {
            const v = lire(e), choisi = e.nativeEvent.userInteraction || geste.current;
            geste.current = false; setVue(v);
            if (choisi) dit.current.onLieu(large(v) < VU ? null : { lat: v.lat, lon: v.lon });
          }}
          onPress={(e) => {
            const [lon, lat] = e.nativeEvent.lngLat ?? [];
            // De loin, toucher rapproche aussi : on arrive à sa rue en quelques touches.
            if (lon !== undefined && lat !== undefined) bouger({ lat, lon, zoom: rond < VU ? vue.zoom + 2 : vue.zoom }, true);
          }}>
          <Camera ref={camera} initialViewState={depart} minZoom={4} maxZoom={17} />
        </Map>
      </View>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.milieu]}>
        {rond >= VU ? <View style={[styles.rond, { width: rond * 2, height: rond * 2, borderRadius: rond }]} testID="zone-cercle" /> : null}
        <View style={styles.point} />
      </View>
      <View style={styles.boutons}>
        <View style={styles.bouton}><IconButton icon="plus" label={t("carte.plan.plus")} onPress={() => zoomer(1)} testID="zone-plus" /></View>
        <View style={styles.bouton}><IconButton icon="minus" label={t("carte.plan.moins")} onPress={() => zoomer(-1)} testID="zone-moins" /></View>
      </View>
      <Tap onPress={() => { Linking.openURL(OSM_URL).catch(() => {}); }} accessibilityRole="link" accessibilityLabel={`${CREDIT_OSM}, ${t("carte.plan.sources")}`} hitSlop={12} style={styles.credit} testID="carte-credit">
        <Txt as="legend" color={colors.tx} maxFontSizeMultiplier={1.6}>{CREDIT_OSM}</Txt>
      </Tap>
    </View>
  );
}

const styles = feuille(() => ({
  plan: { height: HAUTE, overflow: "hidden", borderRadius: radius.r2, backgroundColor: colors.bg1 },
  milieu: { alignItems: "center", justifyContent: "center" },
  rond: { position: "absolute", borderWidth: 3, borderColor: colors.tx, backgroundColor: spaces.profil.soft },
  point: { width: 16, height: 16, borderRadius: 8, borderWidth: 4, borderColor: colors.tx, backgroundColor: colors.bg },
  boutons: { position: "absolute", top: 12, right: 12, gap: 8 },
  bouton: { borderRadius: radius.pill, backgroundColor: colors.bg },
  credit: { position: "absolute", right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: colors.bg },
}));
