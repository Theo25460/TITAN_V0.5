/* Revoir une sortie en 3D (F39) : le parcours se lève à son altitude au-dessus de la carte inclinée, la caméra le suit. Un bouton et une barre le
   parcourent. Le pendant de js/app/survol.js ; ce que la carte du téléphone sait faire est dit dans lib/survol.ts. Le tracé ne quitte pas l'appareil.
   Mouvement réduit : rien n'avance seul. */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AppState, Linking, Modal, StyleSheet, useWindowDimensions, View, type GestureResponderEvent } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { t } from "../i18n";
import type { MessageKey } from "../i18n/messages";
import { carte, dist, dire, joint, nomDe, refuserFond, rythme, useFond, type Dit, type Fond, type Suite } from "../lib/carte";
import { reducedMotion } from "../lib/motion";
import { cap, lever, PENCHE, survolPossible, temps, versCap, zoomDe } from "../lib/survol";
import { feuille } from "../theme/mode";
import { colors, layout, radius } from "../theme/tokens";
import { IconButton } from "../ui/Button";
import { Figure, Txt } from "../ui/Txt";
import { CREDIT_OSM, moteur, OSM_URL, PATIENCE_MS } from "./CartePlan";
import { Icon } from "./Icon";
import { Tap } from "./Pressable";
import { useToast } from "./Toast";

// i18n-dynamic: "carte.survol."
const T = (cle: string) => t(`carte.survol.${cle}` as MessageKey);
/** Le téléphone bouge la carte par petits pas ; elle les relie elle-même, sans à-coup. */
const PAS_MS = 250, BOUTON = 32;

/** « Revoir en 3D », posé sur la carte. Absent tant que la carte n'est pas là : on n'ouvre pas une vue vide. */
export function BoutonSurvol({ suite, onPress }: { suite: Suite; onPress: () => void }) {
  const fond = useFond(), possible = useMemo(() => survolPossible(suite), [suite]);
  const { fontScale } = useWindowDimensions();
  if (!fond || !possible || !moteur()) return null;
  // En grand texte, au-dessus de la mention d'OpenStreetMap.
  return <Tap onPress={onPress} testID="detail-3d" style={[styles.revoir, fontScale > 1.3 ? { bottom: 52 } : null]}><Icon name="play" size={20} color={colors.tx} /><Txt as="label">{t("progres.fiche.revoir")}</Txt></Tap>;
}

export function Survol({ suite: s, sport, nom, onFermer }: { suite: Suite; sport: string; nom: string; onFermer: () => void }) {
  const fond = useFond(), M = moteur(), insets = useSafeAreaInsets(), toast = useToast();
  const [m, setM] = useState(0), [joue, setJoue] = useState(false), [prete, setPrete] = useState(false);
  const place = useRef(0), la = useRef(true);
  useEffect(() => { la.current = true; return () => { la.current = false; }; }, []);
  const rate = useCallback(() => { if (!la.current) return; refuserFond(); toast({ kind: "warn", title: T("panne") }); onFermer(); }, [toast, onFermer]);
  // La carte ne vient pas : on le dit et on rend la page, plutôt qu'attendre devant un écran vide.
  useEffect(() => { if (prete) return; const minuteur = setTimeout(rate, PATIENCE_MS); return () => clearTimeout(minuteur); }, [prete, rate]);
  const aller = useCallback((v: number) => { place.current = Math.max(0, Math.min(s.total, v)); setM(place.current); }, [s]);
  useEffect(() => {
    if (!joue) return;
    const pas = (PAS_MS / temps(s.total)) * s.total;
    const minuteur = setInterval(() => { aller(place.current + pas); if (place.current >= s.total) setJoue(false); }, PAS_MS);
    const app = AppState.addEventListener("change", (etat) => { if (etat !== "active") setJoue(false); });
    return () => { clearInterval(minuteur); app.remove(); };
  }, [joue, s, aller]);
  const lire = () => { if (!joue && place.current >= s.total) aller(0); setJoue(!joue); };
  const arrive = () => { setPrete(true); if (!reducedMotion()) setJoue(true); };

  const p = carte().au(s, m), r = rythme(sport), lu: [string, Dit | null][] = [[T("distance"), dist(m)], [T("altitude"), dire("altitude", p.ele, r)], p.hr !== null ? [T("cardio"), dire("cardio", p.hr, r)] : [nomDe("allure", r), dire("allure", p.allure === null ? null : Math.min(3599, p.allure), r)]];
  const dits = lu.filter((x): x is [string, Dit] => x[1] !== null), etat = joue ? "pause" : m >= s.total ? "revoir" : "lire";
  return (
    <Modal visible animationType="fade" onRequestClose={onFermer} statusBarTranslucent navigationBarTranslucent supportedOrientations={["portrait", "landscape"]}>
      <View style={styles.ecran} accessibilityViewIsModal accessibilityLabel={t("carte.survol.titre", { nom })} testID="survol">
        <View style={{ flex: 1 }}>
          {M && fond ? <Vue M={M} fond={fond} suite={s} m={m} joue={joue} onPrete={arrive} onPanne={rate} /> : null}
          {prete ? null : <View pointerEvents="none" style={styles.attente}><Txt accessibilityLiveRegion="polite">{T("attente")}</Txt></View>}
          {prete ? <Tap onPress={() => { Linking.openURL(OSM_URL).catch(() => {}); }} accessibilityRole="link" accessibilityLabel={`${CREDIT_OSM}, ${t("carte.plan.sources")}`} hitSlop={12} style={styles.credit} testID="survol-credit"><Txt as="legend" color={colors.tx} maxFontSizeMultiplier={1.6}>{CREDIT_OSM}</Txt></Tap> : null}
          <View style={[styles.fermer, { top: insets.top + 8 }]}><IconButton icon="close" label={T("fermer")} onPress={onFermer} testID="survol-fermer" /></View>
        </View>
        <View style={[styles.bas, { paddingBottom: insets.bottom + 16 }]}>
          <View style={styles.lecture} accessible accessibilityLabel={dits.map(([n, v]) => `${n} ${joint(v)}`).join(", ")} testID="survol-lecture">
            {dits.map(([n, v]) => <View key={n} style={styles.mesure}><Figure value={v[0]} unit={v[1]} size="mid" /><Txt as="secondary">{n}</Txt></View>)}
          </View>
          <View style={styles.gestes}>
            <Tap onPress={lire} disabled={!prete} accessibilityLabel={T(etat)} accessibilityState={{ disabled: !prete }} testID="survol-lire" style={styles.lire}><Icon name={joue ? "pause" : "play"} size={24} color={colors.bg} /></Tap>
            <Barre part={m / s.total} inactive={!prete} dit={dits.map(([n, v]) => `${n} ${joint(v)}`).join(", ")} onPart={(x) => { setJoue(false); aller(x * s.total); }} />
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Barre({ part, dit, inactive, onPart }: { part: number; dit: string; inactive: boolean; onPart: (part: number) => void }) {
  const large = useRef(0), au = (e: GestureResponderEvent) => { if (!inactive && large.current > BOUTON) onPart(Math.max(0, Math.min(1, (e.nativeEvent.locationX - BOUTON / 2) / (large.current - BOUTON)))); };
  const pour = Math.round(part * 100);
  return (
    <View testID="survol-barre" style={styles.barre} onLayout={(e) => { large.current = e.nativeEvent.layout.width; }}
      onStartShouldSetResponder={() => !inactive} onMoveShouldSetResponder={() => !inactive} onResponderTerminationRequest={() => false} onResponderGrant={au} onResponderMove={au}
      accessible accessibilityRole="adjustable" accessibilityLabel={T("curseur")} accessibilityState={{ disabled: inactive }} accessibilityValue={{ min: 0, max: 100, now: pour, text: dit }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]} onAccessibilityAction={(e) => { if (!inactive) onPart(Math.max(0, Math.min(1, part + (e.nativeEvent.actionName === "increment" ? 0.05 : -0.05)))); }}>
      <View pointerEvents="none" style={styles.piste}><View style={{ height: "100%", width: `${pour}%`, backgroundColor: colors.cy }} /></View>
      <View pointerEvents="none" style={styles.rail}><View style={[styles.bouton, { left: `${part * 100}%` }]} /></View>
    </View>
  );
}

/** Vu de haut, on cherche un sommet, un village, un lac : les noms plus fins ne feraient que couvrir le parcours. */
const NOMS_FINS = ["lieux-dits", "altitudes", "noms-routes", "noms-utiles"];
const ROND = { "line-cap": "round", "line-join": "round" } as const;
function Vue({ M, fond, suite: s, m, joue, onPrete, onPanne }: { M: NonNullable<ReturnType<typeof moteur>>; fond: Fond; suite: Suite; m: number; joue: boolean; onPrete: () => void; onPanne: () => void }) {
  const { Map, Camera, GeoJSONSource, Layer } = M;
  const [style, setStyle] = useState(false), camera = useRef<import("@maplibre/maplibre-react-native").CameraRef>(null), dite = useRef(false), libre = useRef(false);
  const tourne = useRef(cap(s, 0)), { murs, lignes } = useMemo(() => lever(s), [s]);
  const dessin = useMemo(() => { const d = JSON.parse(fond.style) as { layers: { id: string }[] }; return JSON.stringify({ ...d, layers: d.layers.filter((l) => !NOMS_FINS.includes(l.id)) }); }, [fond]);
  const depart = useMemo(() => ({ center: [s.points[0]!.lon, s.points[0]!.lat] as [number, number], zoom: zoomDe(s.total), pitch: PENCHE, bearing: cap(s, 0) }), [s]);
  const p = carte().au(s, m), ici = useMemo(() => ({ type: "Feature" as const, properties: {}, geometry: { type: "Point" as const, coordinates: [p.lon, p.lat] } }), [p.lon, p.lat]);
  // La personne a tourné la carte : la caméra suit encore le point, sans lui reprendre l'angle. « Lire » le lui rend.
  useEffect(() => { if (joue) libre.current = false; }, [joue]);
  useEffect(() => {
    if (!style) return;
    const center: [number, number] = [p.lon, p.lat], calme = reducedMotion() || !joue;
    if (!libre.current) tourne.current = versCap(tourne.current, cap(s, m), joue ? 0.28 : 1);
    const vue = libre.current ? { center } : { center, bearing: tourne.current, pitch: PENCHE, zoom: zoomDe(s.total) };
    if (calme) camera.current?.jumpTo(vue); else camera.current?.easeTo({ ...vue, duration: PAS_MS, easing: "linear" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, m, s]);
  const fini = () => { if (!style || dite.current) return; dite.current = true; onPrete(); };
  // Un fond lent ne retient pas la lecture : passé cinq secondes, elle part avec ce qui est là.
  useEffect(() => { if (!style) return; const minuteur = setTimeout(fini, 5000); return () => clearTimeout(minuteur); });
  const avant = fond.avant && !NOMS_FINS.includes(fond.avant) ? { beforeId: fond.avant } : {}, fait: ["<=", ["get", "m"], number] = ["<=", ["get", "m"], m], reste: [">", ["get", "m"], number] = [">", ["get", "m"], m];
  return (
    <Map style={StyleSheet.absoluteFill} mapStyle={dessin} androidView="texture" attribution={false} logo={false} compass={false} testID="survol-carte"
      onRegionWillChange={(e) => { if (e.nativeEvent.userInteraction) libre.current = true; }}
      onDidFinishLoadingStyle={() => setStyle(true)} onDidFinishRenderingMapFully={fini} onDidFailLoadingMap={() => { if (!style) onPanne(); }}>
      <Camera ref={camera} initialViewState={depart} minZoom={9} maxZoom={17} />
      {style ? (
        <>
          <GeoJSONSource id="sv-lignes" data={lignes} tolerance={0.2}>
            <Layer id="sv-bord" type="line" {...avant} layout={ROND} paint={{ "line-color": colors.bg, "line-width": 8 }} />
            <Layer id="sv-reste" type="line" {...avant} layout={ROND} filter={reste} paint={{ "line-color": colors.tx, "line-width": 3, "line-opacity": 0.6 }} />
            <Layer id="sv-fait" type="line" {...avant} layout={ROND} filter={fait} paint={{ "line-color": colors.cy, "line-width": 5 }} />
          </GeoJSONSource>
          <GeoJSONSource id="sv-murs" data={murs} tolerance={0}>
            <Layer id="sv-mur-reste" type="fill-extrusion" filter={reste} paint={{ "fill-extrusion-color": colors.tx2, "fill-extrusion-height": ["get", "haut"], "fill-extrusion-opacity": 0.35 }} />
            <Layer id="sv-mur" type="fill-extrusion" filter={fait} paint={{ "fill-extrusion-color": colors.cy, "fill-extrusion-height": ["get", "haut"], "fill-extrusion-opacity": 0.85 }} />
          </GeoJSONSource>
          <GeoJSONSource id="sv-ici" data={ici}><Layer id="sv-ici" type="circle" paint={{ "circle-radius": 8, "circle-color": colors.cy, "circle-stroke-color": colors.bg, "circle-stroke-width": 3 }} /></GeoJSONSource>
        </>
      ) : null}
    </Map>
  );
}

const styles = feuille(() => ({
  revoir: { position: "absolute", left: 12, bottom: 12, minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 12, paddingRight: 16, borderRadius: radius.r2, backgroundColor: colors.bg },
  ecran: { flex: 1, backgroundColor: colors.bg },
  attente: { ...StyleSheet.absoluteFill, alignItems: "center", justifyContent: "center", backgroundColor: colors.bg2 },
  fermer: { position: "absolute", left: 12, borderRadius: radius.pill, backgroundColor: colors.bg },
  credit: { position: "absolute", right: 0, bottom: 0, paddingHorizontal: 6, paddingVertical: 2, backgroundColor: colors.bg },
  bas: { gap: 12, paddingTop: 16, paddingHorizontal: layout.margin, backgroundColor: colors.bg },
  lecture: { flexDirection: "row", flexWrap: "wrap", columnGap: 28, rowGap: 8 },
  mesure: { minWidth: 72 },
  gestes: { flexDirection: "row", alignItems: "center", gap: 12 },
  lire: { width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", backgroundColor: colors.tx },
  barre: { flex: 1, height: 48, justifyContent: "center" },
  piste: { height: layout.bar, borderRadius: layout.bar / 2, backgroundColor: colors.bg4, overflow: "hidden" },
  rail: { position: "absolute", left: BOUTON / 2, right: BOUTON / 2, top: (48 - BOUTON) / 2, height: BOUTON },
  bouton: { position: "absolute", width: BOUTON, height: BOUTON, marginLeft: -BOUTON / 2, borderRadius: BOUTON / 2, borderWidth: 3, borderColor: colors.cy, backgroundColor: colors.bg },
}));
