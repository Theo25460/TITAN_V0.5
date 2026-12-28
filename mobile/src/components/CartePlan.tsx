/* N4 : le plan d'une sortie. Un dessin fait ici, toujours là, puis le fond de carte de TITAN par-dessus quand il est arrivé : MapLibre ne se
   charge que si le drapeau « screens.carte » est ouvert et que la carte est lue (lib/carte.ts, useFond). Les deux ont le même cadrage : quand le
   fond arrive, le tracé ne bouge pas. Les repères sont dans la carte elle-même, pour suivre le doigt sans retard.
   Le crédit d'OpenStreetMap reste visible tant qu'une carte est affichée. */
import { memo, useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import { Linking, StyleSheet, View, type GestureResponderEvent } from "react-native";
import Svg, { Circle, G, Path } from "react-native-svg";
import { t } from "../i18n";
import { carte, projection, refuserFond, seuilAuZoom, type Fond, type Lieu, type Marge, type Repere, type Suite, type Traits } from "../lib/carte";
import { reducedMotion } from "../lib/motion";
import { feuille } from "../theme/mode";
import { colors, radius, spaces } from "../theme/tokens";
import { Tap } from "./Pressable";
import { Txt } from "../ui/Txt";

export const couleursEffort = () => carte().rampe({ fond: colors.bg, accent: spaces.progres.accent, encre: colors.tx });
export const neutre = () => colors.tx2;
export const CREDIT_OSM = "© OpenStreetMap", OSM_URL = "https://www.openstreetmap.org/copyright";
export type PlanRef = { /** Ce que la carte montre : des points, ou toute la sortie. Sans fond, le dessin montre toujours tout. */ cadrer(points: Lieu[] | null): void };
type Module = typeof import("@maplibre/maplibre-react-native");
/** Une application construite avant la carte n'a pas le module : le dessin suffit. */
let module: Module | null | undefined;
export function moteur(): Module | null {
  if (module === undefined) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    try { module = require("@maplibre/maplibre-react-native") as Module; } catch { module = null; }
  }
  return module;
}
export const PATIENCE_MS = 12000;
const MARGE: Marge = { top: 24, right: 24, bottom: 24, left: 24 };
const lignes = (l: readonly (readonly Lieu[])[] | null | undefined): Traits => { const C = carte(); return C.collection((l ?? []).filter((x) => x.length > 1).map((x) => C.trait(x as Lieu[]))); };
const points = (l: readonly { lat: number; lon: number; genre?: string; texte?: string }[]) => ({ type: "FeatureCollection" as const, features: l.map((p) => ({ type: "Feature" as const, properties: { genre: p.genre ?? "", texte: p.texte ?? "" }, geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] } })) });

type Dessine = { suite: Suite; traits: Traits; portion?: Lieu[][] | null; prevu?: Lieu[][] | null; ecarts?: Lieu[][] };
type Props = Dessine & {
  /** Ce que dit un lecteur d'écran. */ nom: string; reperes: Repere[]; curseur?: Lieu | null; fond: Fond | null; marge?: Marge; /** Plein écran : un doigt déplace la carte. Dans la page, un doigt fait défiler l'écran. */ libre?: boolean; relief?: boolean;
  onPoint?: (lat: number, lon: number, seuilM: number) => void; /** Le fond est là, ou ne viendra pas. */ onFond?: (la: boolean) => void; /** Ce qui recouvre le bas, en points : le crédit se pose au-dessus. */ bas?: number; /** Posé sur la carte, sous le crédit : le crédit reste touchable. */ dessus?: ReactNode; ref?: Ref<PlanRef>;
};

export function CartePlan({ nom, reperes, curseur = null, fond, marge = MARGE, libre = false, relief = true, onPoint, onFond, bas = 0, dessus = null, ref, ...lui }: Props) {
  const [taille, setTaille] = useState<[number, number] | null>(null), [rendue, setRendue] = useState(false), [morte, setMorte] = useState(false);
  const { suite } = lui, cadre = useMemo(() => carte().emprise(suite.points), [suite]);
  const proj = useMemo(() => (taille ? projection(cadre, taille[0], taille[1], marge) : null), [cadre, taille, marge]);
  const M = fond && !morte ? moteur() : null, fonds = useRef<PlanRef>(null);
  useImperativeHandle(ref, () => ({ cadrer: (p) => fonds.current?.cadrer(p) }), []);
  const dit = useRef(onFond); dit.current = onFond;
  const vient = useCallback(() => { setRendue(true); dit.current?.(true); }, []);
  useEffect(() => { if (fond && !moteur()) dit.current?.(false); }, [fond]);
  const manque = useCallback(() => { refuserFond(); setMorte(true); setRendue(false); dit.current?.(false); }, []);
  const toucher = (e: GestureResponderEvent) => { if (!proj || !onPoint) return; const [lat, lon] = proj.depuis(e.nativeEvent.locationX, e.nativeEvent.locationY); onPoint(lat, lon, proj.seuil(lat)); };
  return (
    <View style={styles.plan} onLayout={(e) => { const { width, height } = e.nativeEvent.layout; if (width > 0 && height > 0) setTaille((x) => (x && Math.abs(x[0] - width) < 1 && Math.abs(x[1] - height) < 1 ? x : [width, height])); }} testID="carte">
      <View style={StyleSheet.absoluteFill} accessible accessibilityRole="image" accessibilityLabel={nom} testID={rendue ? "carte-fond" : "carte-dessin"}>
        {M && fond && taille ? <Fonds ref={fonds} M={M} fond={fond} cadre={cadre} marge={marge} libre={libre} relief={relief} rendue={rendue} reperes={reperes} curseur={curseur} onPoint={onPoint} onRendu={vient} onPanne={manque} {...lui} /> : null}
        {rendue || !proj || !taille ? null : (
          <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => !!onPoint} onResponderRelease={toucher} testID="carte-toucher">
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: colors.ground }]}>
              <Svg width={taille[0]} height={taille[1]}>
                <Dessin proj={proj} {...lui} />
                {reperes.map((r, i) => { const [x, y] = proj.vers(r.lat, r.lon); return <Marque key={i} x={x} y={y} r={r} />; })}
              </Svg>
              {reperes.map((r, i) => { if (!r.texte) return null; const [x, y] = proj.vers(r.lat, r.lon); return <View key={i} style={[styles.borne, { left: x - 40, top: y - 12 }]}><Txt as="legend" color={colors.tx} maxFontSizeMultiplier={1} style={[styles.mot, r.genre === "pause" && styles.motPause]}>{r.texte}</Txt></View>; })}
              {curseur ? (() => { const [x, y] = proj.vers(curseur.lat, curseur.lon); return <View style={[styles.ici, { left: x - 14, top: y - 14 }]}><View style={styles.coeur} /></View>; })() : null}
            </View>
          </View>
        )}
      </View>
      {dessus}
      {rendue ? (
        <Tap onPress={() => { Linking.openURL(OSM_URL).catch(() => {}); }} accessibilityRole="link" accessibilityLabel={`${CREDIT_OSM}, ${t("carte.plan.sources")}`} hitSlop={12} style={[styles.credit, { bottom: bas }]} testID="carte-credit">
          <Txt as="legend" color={colors.tx} maxFontSizeMultiplier={1.6}>{CREDIT_OSM}</Txt>
        </Tap>
      ) : null}
    </View>
  );
}

const Marque = ({ x, y, r }: { x: number; y: number; r: Repere }) => (r.texte ? null
  : r.genre === "fin" ? <G><Circle cx={x} cy={y} r={8} fill={colors.bg} /><Circle cx={x} cy={y} r={6} fill={colors.tx} /></G>
  : <Circle cx={x} cy={y} r={6} fill={colors.bg} stroke={colors.tx} strokeWidth={4} />);

/** Le tracé seul, en trois feuilles : ce qui ne bouge pas avec le doigt n'est dessiné qu'une fois. */
type Proj = ReturnType<typeof projection>;
const chemin = (proj: Proj, l: readonly Lieu[]) => l.map((p, i) => { const [x, y] = proj.vers(p.lat, p.lon); return `${i ? "L" : "M"}${x} ${y}`; }).join("");
const Traces = memo(function Traces({ proj, l, couleur, epais, points: pointille = false }: { proj: Proj; l: readonly (readonly Lieu[])[] | null | undefined; couleur: string; epais: number; points?: boolean }) {
  return <G>{(l ?? []).filter((x) => x.length > 1).map((x, i) => <Path key={i} d={chemin(proj, x)} fill="none" stroke={couleur} strokeWidth={epais} strokeLinejoin="round" strokeLinecap={pointille ? "butt" : "round"} strokeDasharray={pointille ? "3 7" : undefined} />)}</G>;
});
const Sortie = memo(function Sortie({ proj, suite, traits }: { proj: Proj; suite: Suite; traits: Traits }) {
  return (
    <G>
      {suite.tronc.map(([a, b], i) => <Path key={`b${i}`} d={chemin(proj, suite.points.slice(a, b + 1))} fill="none" stroke={colors.bg} strokeWidth={9} strokeLinejoin="round" strokeLinecap="round" />)}
      {traits.features.map((f, i) => <Path key={i} d={chemin(proj, f.geometry.coordinates.map(([lon, lat]) => ({ lat, lon })))} fill="none" stroke={String(f.properties.couleur)} strokeWidth={5} strokeLinejoin="round" strokeLinecap="round" />)}
    </G>
  );
});
const Dessin = ({ proj, suite, traits, portion, prevu, ecarts }: Dessine & { proj: Proj }) => (
  <G>
    <Traces proj={proj} l={prevu} couleur={colors.tx2} epais={2} />
    <Traces proj={proj} l={portion} couleur={colors.tx} epais={13} />
    <Sortie proj={proj} suite={suite} traits={traits} />
    <Traces proj={proj} l={ecarts} couleur={colors.bg} epais={5} points />
  </G>
);

/** Les mêmes données, dites à MapLibre. */
const POLICE = ["Archivo"], ROND = { "line-cap": "round", "line-join": "round" } as const;
function Fonds({ ref, M, fond, cadre, marge, libre, relief, rendue, suite, traits, portion, prevu, ecarts, reperes, curseur, onPoint, onRendu, onPanne }: Dessine & {
  ref: Ref<PlanRef>; M: Module; fond: Fond; cadre: [[number, number], [number, number]]; marge: Marge; libre: boolean; relief: boolean; rendue: boolean; reperes: Repere[]; curseur: Lieu | null; onPoint?: Props["onPoint"]; onRendu: () => void; onPanne: () => void;
}) {
  const { Map, Camera, GeoJSONSource, Layer } = M;
  const [prete, setPrete] = useState(false);
  const vue = useRef<import("@maplibre/maplibre-react-native").MapRef>(null), camera = useRef<import("@maplibre/maplibre-react-native").CameraRef>(null), la = useRef(true);
  const bords = ([[o, s], [e, n]]: typeof cadre): [number, number, number, number] => [o, s, e, n];
  useEffect(() => { la.current = true; return () => { la.current = false; }; }, []);
  // Trop long : le dessin reste, et la carte ne se redemande pas avant cinq minutes.
  useEffect(() => { if (prete) return; const m = setTimeout(onPanne, PATIENCE_MS); return () => clearTimeout(m); }, [prete, onPanne]);
  // Le dessin reste dessus tant que MapLibre n'a pas tracé la sortie : sinon la ligne disparaît un instant.
  useEffect(() => { if (!prete || rendue) return; const m = setTimeout(onRendu, 1500); return () => clearTimeout(m); }, [prete, rendue, onRendu]);
  useEffect(() => { if (prete) for (const source of ["relief", "courbes"]) vue.current?.setSourceVisibility(relief, source).catch(() => {}); }, [prete, relief]);
  useImperativeHandle(ref, () => ({ cadrer: (p) => { camera.current?.fitBounds(bords(p?.length ? carte().emprise(p) : cadre), { padding: marge, duration: reducedMotion() ? 0 : 500, easing: "ease" }); } }), [cadre, marge]);
  const depart = useMemo(() => ({ bounds: bords(cadre), padding: marge }), [cadre, marge]);
  const bord = useMemo(() => lignes(suite.tronc.map(([a, b]) => suite.points.slice(a, b + 1))), [suite]);
  const choisie = useMemo(() => lignes(portion), [portion]), itineraire = useMemo(() => lignes(prevu), [prevu]), hors = useMemo(() => lignes(ecarts), [ecarts]);
  const marques = useMemo(() => points(reperes), [reperes]), ici = useMemo(() => points(curseur ? [curseur] : []), [curseur]);
  const toucher = (e: { nativeEvent: { lngLat?: readonly number[] } }) => {
    const [lon, lat] = e.nativeEvent.lngLat ?? [];
    if (!onPoint || lon === undefined || lat === undefined) return;
    vue.current?.getZoom().then((z) => { if (la.current) onPoint(lat, lon, seuilAuZoom(lat, z)); }, () => {});
  };
  const avant = fond.avant ? { beforeId: fond.avant } : {};
  return (
    <View style={StyleSheet.absoluteFill}>
      {/* « texture » : la carte défile avec la page et se fond ; une surface Android passerait devant tout. Le crédit et la boussole sont les nôtres. */}
      <Map ref={vue} style={StyleSheet.absoluteFill} mapStyle={fond.style} androidView="texture" attribution={false} logo={false} compass={false} touchRotate={false} touchPitch={false}
        dragPan={libre} touchZoom={libre} doubleTapZoom={libre} doubleTapHoldZoom={libre} onPress={onPoint ? toucher : undefined}
        onDidFinishLoadingStyle={() => setPrete(true)} onDidFinishRenderingMapFully={() => { if (prete) onRendu(); }} onDidFailLoadingMap={() => { if (!prete) onPanne(); }}>
        <Camera ref={camera} initialViewState={depart} minZoom={4} maxZoom={17} />
        {prete ? (
          <>
            <GeoJSONSource id="ct-prevu" data={itineraire} tolerance={0.2}><Layer id="ct-prevu" type="line" {...avant} layout={ROND} paint={{ "line-color": colors.tx2, "line-width": 2 }} /></GeoJSONSource>
            <GeoJSONSource id="ct-portion" data={choisie} tolerance={0.2}><Layer id="ct-choisie" type="line" {...avant} layout={ROND} paint={{ "line-color": colors.tx, "line-width": 13 }} /></GeoJSONSource>
            <GeoJSONSource id="ct-tout" data={bord} tolerance={0.2}><Layer id="ct-bord" type="line" {...avant} layout={ROND} paint={{ "line-color": colors.bg, "line-width": 9 }} /></GeoJSONSource>
            <GeoJSONSource id="ct-traits" data={traits} tolerance={0.2}><Layer id="ct-traits" type="line" {...avant} layout={ROND} paint={{ "line-color": ["get", "couleur"], "line-width": 5 }} /></GeoJSONSource>
            <GeoJSONSource id="ct-ecarts" data={hors} tolerance={0.2}><Layer id="ct-ecarts" type="line" {...avant} layout={{ "line-cap": "butt", "line-join": "round" }} paint={{ "line-color": colors.bg, "line-width": 5, "line-dasharray": [0.6, 1.4] }} /></GeoJSONSource>
            <GeoJSONSource id="ct-reperes" data={marques}>
              <Layer id="ct-bout" type="circle" filter={["==", ["get", "genre"], "bout"]} paint={{ "circle-radius": 5, "circle-color": colors.bg, "circle-stroke-color": colors.tx, "circle-stroke-width": 3.5 }} />
              <Layer id="ct-fin" type="circle" filter={["==", ["get", "genre"], "fin"]} paint={{ "circle-radius": 6, "circle-color": colors.tx, "circle-stroke-color": colors.bg, "circle-stroke-width": 2 }} />
              <Layer id="ct-borne" type="circle" filter={["==", ["get", "genre"], "borne"]} paint={{ "circle-radius": 11, "circle-color": colors.bg, "circle-stroke-color": colors.tx, "circle-stroke-width": 2 }} />
              <Layer id="ct-mots" type="symbol" filter={["!=", ["get", "texte"], ""]} layout={{ "text-field": ["get", "texte"], "text-font": POLICE, "text-size": 12, "text-allow-overlap": true, "text-ignore-placement": true }}
                paint={{ "text-color": colors.tx, "text-halo-color": colors.bg, "text-halo-width": ["case", ["==", ["get", "genre"], "pause"], 2.5, 0] }} />
            </GeoJSONSource>
            <GeoJSONSource id="ct-ici" data={ici}>
              <Layer id="ct-ici" type="circle" paint={{ "circle-radius": 14, "circle-color": colors.bg }} />
              <Layer id="ct-ici-2" type="circle" paint={{ "circle-radius": 7, "circle-color": spaces.progres.accent, "circle-stroke-color": colors.tx, "circle-stroke-width": 4 }} />
            </GeoJSONSource>
          </>
        ) : null}
      </Map>
    </View>
  );
}

const styles = feuille(() => ({
  plan: { ...StyleSheet.absoluteFill, overflow: "hidden", backgroundColor: colors.ground },
  borne: { position: "absolute", width: 80, height: 24, alignItems: "center", justifyContent: "center" },
  mot: { minWidth: 24, height: 24, lineHeight: 20, paddingHorizontal: 5, borderWidth: 2, borderRadius: 12, borderColor: colors.tx, backgroundColor: colors.bg, textAlign: "center", overflow: "hidden" },
  motPause: { borderColor: colors.line4, borderRadius: radius.r1 },
  ici: { position: "absolute", width: 28, height: 28, borderRadius: 14, backgroundColor: colors.bg, alignItems: "center", justifyContent: "center" },
  coeur: { width: 22, height: 22, borderRadius: 11, borderWidth: 4, borderColor: colors.tx, backgroundColor: spaces.progres.accent },
  credit: { position: "absolute", right: 0, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: colors.bg },
}));
