/* Le Profil raconté par ses séances (F39), comme sur le site (js/app/profil-seances.js) : la carte des dernières sorties en couverture, puis une
   case par séance. Une sortie montre son tracé ; les autres, leur sport et leur mesure sur la couleur du sport. Tout est privé : seule la personne
   voit son Profil. Les cases ne chargent aucune carte ; une seule s'ouvre, pour la couverture. */
import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import { useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Sports, Training } from "../core";
import { Images } from "../core/image";
import type { TrainingLog } from "../core/types";
import { useCarte } from "../data/carte";
import { t } from "../i18n";
import { carte, suiteDe, useFond, type Morceau, type Suite } from "../lib/carte";
import { haversine, projectTrack, type Track } from "../lib/gpsTrack";
import { jourSeance, mesureSeance } from "../lib/ligneSeance";
import { routeKey } from "../lib/routeKey";
import { sessionRoute } from "../lib/storyRoute";
import { nomSeance } from "../lib/structure";
import { feuille } from "../theme/mode";
import { colors, radius } from "../theme/tokens";
import { Txt } from "../ui/Txt";
import { CartePlan } from "./CartePlan";
import { Icon } from "./Icon";
import { Peint } from "./ImageSeance";
import { Tap } from "./Pressable";

export const CASES = 9;
const COIN_M = 40_000, ECART = 2;
type Route = NonNullable<Awaited<ReturnType<typeof sessionRoute>>>;
const teinte = (famille: string): string => ({ endurance: colors.tintEndurance, force: colors.tintForce, technique: colors.tintTechnique, jeu: colors.tintJeu, mobilite: colors.tintMobilite })[famille] ?? colors.bg1;

/** Les dernières séances et le tracé de celles qui en ont un, lus après l'écran. */
export function useDernieres(owner: string, logs: TrainingLog[], lire: boolean) {
  const ouverte = useCarte();
  const dernieres = useMemo(() => [...logs].sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, CASES), [logs]);
  const promis = (l: TrainingLog) => ouverte && Boolean(l.client_event_id) && Boolean(l.details?.gpxStats || (l.details as { gps?: unknown } | undefined)?.gps);
  const lues = useQueries({ queries: dernieres.map((l) => ({ queryKey: [...routeKey(owner), "event", l.client_event_id ?? null], queryFn: () => sessionRoute(owner, l.client_event_id), enabled: lire && promis(l), staleTime: 60_000 })) });
  const traces = lues.map((q) => (q.data as Route | null | undefined) ?? null);
  return { dernieres, traces, attend: dernieres.some((l, i) => promis(l) && (!lire || lues[i]!.isLoading)) };
}

/** Un seul coin du monde : celui de la dernière sortie. Une course à l'étranger ne rend pas la carte illisible. */
export function reunir(traces: (Route | null)[]): Suite | null {
  const debut = (r: Route) => r.track.segs[0]?.[0], la = traces.filter((r): r is Route => Boolean(r && debut(r)));
  const suites = la.filter((r) => haversine(debut(r)!, debut(la[0]!)!) < COIN_M).map((r) => suiteDe(r.doc, r.track)).filter((s): s is Suite => Boolean(s));
  if (!suites.length) return null;
  const points: Suite["points"] = [], tronc: Suite["tronc"] = [];
  for (const s of suites) { const de = points.length; points.push(...s.points); tronc.push(...s.tronc.map(([a, b]) => [a + de, b + de] as Suite["tronc"][number])); }
  return { ...suites[0]!, points, tronc };
}

const MARGE = { top: 24, right: 24, bottom: 56, left: 24 };
export function Couverture({ traces, attend, width, height }: { traces: (Route | null)[]; attend: boolean; width: number; height: number }) {
  // Les réponses arrivent une à une : la carte ne s'ouvre qu'une fois, quand toutes sont là.
  const cle = traces.map((r) => r?.id ?? "").join(), suite = useMemo(() => (attend ? null : reunir(traces)), [cle, attend]), fond = useFond(), accent = colors.cy;
  const traits = useMemo(() => { const C = carte(); return suite ? C.traits(suite, suite.tronc.map(([de, a]): Morceau => ({ de, a, niveau: 0 })), Array.from({ length: C.NIVEAUX }, () => accent), accent) : null; }, [suite, accent]);
  const r = useMemo(() => Images.depart({ L: width >= 600 ? 720 : 390, H: Math.round(((width >= 600 ? 720 : 390) * height) / Math.max(1, width)) }), [width, height]);
  if (suite && traits) return <View style={{ height, overflow: "hidden" }} testID="couverture-carte"><CartePlan suite={suite} nom={t("profil.couverture")} traits={traits} reperes={[]} fond={fond} marge={MARGE} /></View>;
  if (attend) return <View style={{ height, backgroundColor: colors.ground }} testID="couverture-attente" />;
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" testID="couverture-dessin"><Peint r={r} width={width} dit="" montre={false} /></View>;
}

function Trace({ track, cote }: { track: Track; cote: number }) {
  const forme = useMemo(() => projectTrack(track, cote, cote, 18), [track, cote]);
  if (!forme) return null;
  const d = forme.segs.map((s) => s.map((p, k) => `${k ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(""));
  return (
    <Svg width={cote} height={cote} style={{ position: "absolute" }}>
      {d.map((x, i) => <Path key={i} d={x} fill="none" stroke={colors.cy} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />)}
    </Svg>
  );
}

export function Tuiles({ dernieres, traces, width, onOuvrir }: { dernieres: TrainingLog[]; traces: (Route | null)[]; width: number; onOuvrir: (id: string) => void }) {
  // Trois par ligne ; deux dès que le texte est très grand.
  const { fontScale } = useWindowDimensions(), n = fontScale > 1.5 ? 2 : 3, cote = (width - ECART * (n - 1)) / n;
  return (
    <View style={styles.grille} accessibilityLabel={t("profil.dernieres")} testID="profile-sessions">
      {dernieres.map((l, i) => {
        const m = mesureSeance(l), track = traces[i]?.track ?? null, nom = [nomSeance(l), m.valeur, m.duree, jourSeance(Training.at(l))].filter(Boolean).join(", ");
        return (
          <Tap key={l.id} onPress={() => onOuvrir(l.id)} accessibilityLabel={nom} testID={`tuile-${l.id}`} style={[styles.tuile, { width: cote, height: cote, backgroundColor: track ? colors.ground : teinte(Sports.familyOf(l.sport)) }]}>
            {track ? (
              <>
                <Trace track={track} cote={cote} />
                <View style={styles.dit}><Txt as="legend" color={colors.tx} maxFontSizeMultiplier={1.6}>{m.valeur}</Txt></View>
              </>
            ) : (
              <>
                <Icon name={Sports.iconOf(l.sport)} size={26} color={colors.tx} />
                <Txt as="section" center maxFontSizeMultiplier={1.6}>{m.valeur}</Txt>
                <Txt as="secondary" center color={colors.tx} maxFontSizeMultiplier={1.6}>{m.duree || m.sous || ""}</Txt>
              </>
            )}
          </Tap>
        );
      })}
    </View>
  );
}

const styles = feuille(() => ({
  grille: { flexDirection: "row", flexWrap: "wrap", gap: ECART },
  tuile: { alignItems: "center", justifyContent: "center", gap: 2, padding: 6, overflow: "hidden", borderRadius: 0 },
  dit: { position: "absolute", left: 6, bottom: 6, paddingHorizontal: 6, paddingVertical: 1, borderRadius: radius.r1, backgroundColor: colors.bg },
}));
