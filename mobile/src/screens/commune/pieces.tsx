/* Ce que partagent les écrans de la Cordée (N8) : une image et ce qu'elle dit, des réponses côte à côte, le sport, le parcours dessiné. */
import { type ReactNode, useMemo, useState } from "react";
import { Image, type ImageSourcePropType, View } from "react-native";
import Svg, { Circle, Path, Polyline } from "react-native-svg";
import { CartePlan, neutre } from "../../components/CartePlan";
import { Tap } from "../../components/Pressable";
import { Sports } from "../../core";
import { Commune, type Trace } from "../../core/commune";
import { useOwner } from "../../data/auth";
import { useCarte } from "../../data/carte";
import type { Qui } from "../../data/commune";
import { useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { carte, type Repere, type Suite, useFond } from "../../lib/carte";
import { useSpace } from "../../theme/space";
import { feuille } from "../../theme/mode";
import { colors, radius } from "../../theme/tokens";
import { Chip } from "../../ui/Controls";
import { Txt } from "../../ui/Txt";
import { Chips, Face, useMyFace } from "../community/parts";
import { portraitOf } from "../community/words";
import { TousSports } from "../planning/Commun";
import { image, km, nomOuvrage } from "./mots";

/** Le visage de quelqu'un que le serveur nomme ; le mien est celui de ce téléphone. */
export function Visage({ p, size }: { p: Partial<Qui> | null | undefined; size?: number }) {
  const owner = useOwner(), mien = useMyFace(owner), friends = useSocial().data?.friends ?? [];
  return <Face id={p?.me ? mien : portraitOf(p?.id, friends)} who={p?.me ? owner : p?.id} name={p?.name} size={size} />;
}

/** Une image de la montagne, faite dans Blender (tools/atlas-3d). Elle ne dit rien que le texte ne dise. */
export const Vue = ({ source, large = false }: { source: ImageSourcePropType | undefined; /** Bord à bord. */ large?: boolean }) => (
  <View style={[styles.vue, !large && styles.rond]}><Image source={source} style={styles.pleine} resizeMode="cover" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors /></View>
);
export const Vignette = ({ source }: { source: ImageSourcePropType | undefined }) => <Image source={source} style={styles.vignette} resizeMode="cover" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors />;

/** Une image et ses mots, sur une carte que l'on touche. */
export function Carte({ source, dit, onPress, children, testID }: { source: ImageSourcePropType | undefined; dit: string; onPress?: () => void; children: ReactNode; testID?: string }) {
  const dedans = <><Vue source={source} large /><View style={styles.mots}>{children}</View></>;
  return onPress ? <Tap onPress={onPress} accessibilityLabel={dit} style={styles.carte} testID={testID}>{dedans}</Tap> : <View style={styles.carte} testID={testID}>{dedans}</View>;
}

/** Sans personne encore : un ouvrage bâti à deux, et ce qu'on fait à deux dès la première semaine. */
export function ADeux() {
  const x = Commune.OUVRAGES.find((o) => o.id === "four")!;
  return (
    <View style={styles.trajet} testID="a-deux">
      <Carte source={image(x.id, 3)} dit="">
        <Txt as="row">{nomOuvrage(x.id)}</Txt>
        <Txt as="secondary">{`${t("commune.duree", { count: x.semaines })}, ${t("commune.pierres", { count: 2 * Commune.REGLES.objectifSemaine * x.semaines })}`}</Txt>
      </Carte>
      <Txt>{t("commune.aDeux")}</Txt>
    </View>
  );
}

/** Une question et ses réponses, côte à côte. */
export const Puces = ({ nom, options, actif, onChange, testID }: { nom: string; options: { id: string; libelle: string; dit?: string }[]; actif: string | readonly string[]; onChange: (id: string) => void; testID: string }) => (
  <View style={styles.groupe}>
    <Txt as="secondary">{nom}</Txt>
    <Chips label={nom}>{options.map((o) => <Chip key={o.id} label={o.libelle} accessibilityLabel={o.dit} selected={typeof actif === "string" ? o.id === actif : actif.includes(o.id)} onPress={() => onChange(o.id)} testID={`${testID}-${o.id}`} />)}</Chips>
  </View>
);

/** Les sports à portée de main, puis la liste entière. */
export function ChoixSport({ nom = t("commune.sorties.sport"), sports, actif, onChange, testID }: { nom?: string; sports: string[]; actif: string | readonly string[]; onChange: (id: string) => void; testID: string }) {
  const [tous, setTous] = useState(false);
  return (
    <>
      <Puces nom={nom} options={[...sports.map((id) => ({ id, libelle: Sports.label(id) })), { id: "autre", libelle: t("commune.sorties.autreSport") }]} actif={actif} onChange={(id) => (id === "autre" ? setTous(true) : onChange(id))} testID={testID} />
      <TousSports visible={tous} onClose={() => setTous(false)} onChoisir={onChange} />
    </>
  );
}

const L = 360, H = 200;
/** Le parcours partagé : son tracé, le nord en haut, puis le départ, l'arrivée, le sens et la distance. Un tracé rond ou haut laisse la place aux
    mots à côté de lui. Quand la carte de N4 est ouverte, le même tracé se pose dessus, avec ses kilomètres (surCarte). */
export function Dessin({ line, metres, surCarte = false }: { line: Trace | undefined; /** La distance que dit le serveur. */ metres?: number | null; surCarte?: boolean }) {
  const space = useSpace(), ouverte = useCarte() && surCarte, vu = line ? Commune.tracer(line, L, H) : null;
  const suite = useMemo(() => (ouverte && line?.segs ? carte().suite({ segs: line.segs.map((s) => s.map(([lat, lon]) => ({ lat: lat / 1e5, lon: lon / 1e5 }))), laps: [], pauses: [] }) : null), [ouverte, line]);
  if (!vu) return null;
  const rond = !suite && vu.rapport < 1.35, large = rond ? H : L, trait = rond ? Commune.tracer(line!, large, H)! : vu;
  const distance = km(metres || trait.metres), dit = trait.arrivee ? distance : t("commune.sorties.boucle", { distance }), nom = `${t("commune.sorties.dessin")}, ${dit}`;
  const cle = (repere: ReactNode, mot: string) => <View style={styles.cle}><View style={styles.repere}>{repere}</View><Txt as="secondary">{mot}</Txt></View>;
  return (
    <View style={rond ? styles.trajetRond : styles.trajet} testID="parcours">
      {suite ? <SurCarte suite={suite} arrivee={!!trait.arrivee} nom={nom} /> : (
        <View accessible accessibilityRole="image" accessibilityLabel={nom} style={[styles.dessin, { aspectRatio: large / H }, rond && styles.cote]} testID="parcours-dessin">
          <Svg width="100%" height="100%" viewBox={`0 0 ${large} ${H}`}>
            {trait.lignes.map((l, i) => <Polyline key={i} points={l} fill="none" stroke={space.accent} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />)}
            {trait.sens.map((f, i) => <Path key={i} d={FLECHE} transform={`translate(${f.x} ${f.y}) rotate(${f.angle})`} fill="none" stroke={colors.tx} strokeWidth={2.4} strokeLinejoin="round" strokeLinecap="round" />)}
            {trait.arrivee ? <Circle cx={trait.arrivee.x} cy={trait.arrivee.y} r={5} fill={colors.bg2} stroke={colors.tx} strokeWidth={3} /> : null}
            <Circle cx={trait.depart.x} cy={trait.depart.y} r={6} fill={colors.tx} stroke={colors.bg2} strokeWidth={2} />
          </Svg>
        </View>
      )}
      <View style={[styles.legende, rond && styles.cote]} testID="parcours-legende">
        <Txt as="row">{dit}</Txt>
        <View style={rond ? styles.cles : styles.clesLigne}>
          {cle(<View style={suite ? styles.anneau : styles.point} />, t("commune.sorties.depart"))}
          {trait.arrivee ? cle(<View style={suite ? styles.point : styles.anneau} />, t("commune.sorties.arrivee")) : null}
          {!suite && trait.sens.length ? cle(<Svg width={12} height={12} viewBox="-6 -6 12 12"><Path d={FLECHE} fill="none" stroke={colors.tx} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /></Svg>, t("commune.sorties.sens")) : null}
        </View>
      </View>
    </View>
  );
}
const FLECHE = "M-3.5-4.5 4 0-3.5 4.5";
/** Le même tracé sur le fond de TITAN. Sans réseau ou sans hébergeur, le dessin de la carte reste, avec ses kilomètres. */
function SurCarte({ suite, arrivee, nom }: { suite: Suite; arrivee: boolean; nom: string }) {
  const fond = useFond(), { accent } = useSpace();
  const { traits, reperes } = useMemo(() => {
    const C = carte(), a = suite.points[0]!, b = suite.points.at(-1)!;
    return {
      traits: C.traits(suite, suite.tronc.map(([de, a]) => ({ de, a, niveau: C.NIVEAUX / 2 })), C.rampe({ fond: colors.bg, accent, encre: colors.tx }), neutre()),
      reperes: [...C.bornes(suite).map((x): Repere => ({ lat: x.lat, lon: x.lon, genre: "borne", texte: String(x.km) })), ...(arrivee ? [{ lat: b.lat, lon: b.lon, genre: "fin", texte: "" } as Repere] : []), { lat: a.lat, lon: a.lon, genre: "bout", texte: "" } as Repere],
    };
  }, [suite, arrivee, accent]);
  return <View style={styles.plan} testID="parcours-carte"><CartePlan suite={suite} nom={nom} traits={traits} reperes={reperes} fond={fond} marge={MARGE} /></View>;
}
const MARGE = { top: 32, right: 32, bottom: 32, left: 32 };

/** Le refus du serveur, dans la feuille où il est arrivé. */
export const Refus = ({ children }: { children: string }) => (children ? <Txt as="secondary" tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive" testID="commune-refus">{children}</Txt> : null);

const styles = feuille(() => ({
  // Le cadre donne la hauteur : une image du paquet arrive avec la sienne, celle de son fichier.
  vue: { width: "100%", aspectRatio: 1.5, overflow: "hidden", backgroundColor: colors.bg2 },
  pleine: { width: "100%", height: "100%" },
  rond: { borderRadius: radius.r3 },
  vignette: { width: 56, height: 44, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  carte: { borderRadius: radius.r3, overflow: "hidden", backgroundColor: colors.bg2 },
  mots: { padding: 16, gap: 4 },
  groupe: { gap: 4 },
  trajet: { gap: 10 },
  trajetRond: { flexDirection: "row", alignItems: "center", gap: 16 },
  cote: { flex: 1, width: undefined },
  legende: { gap: 6 },
  cles: { gap: 4 },
  clesLigne: { flexDirection: "row", flexWrap: "wrap", columnGap: 16, rowGap: 4 },
  cle: { flexDirection: "row", alignItems: "center", gap: 8 },
  repere: { width: 12, height: 12, alignItems: "center", justifyContent: "center" },
  point: { width: 12, height: 12, borderRadius: radius.pill, backgroundColor: colors.tx },
  anneau: { width: 12, height: 12, borderRadius: radius.pill, borderWidth: 3, borderColor: colors.tx },
  plan: { height: 280, borderRadius: radius.r3, overflow: "hidden" },
  dessin: { width: "100%", borderRadius: radius.r3, backgroundColor: colors.bg2, overflow: "hidden" },
}));
