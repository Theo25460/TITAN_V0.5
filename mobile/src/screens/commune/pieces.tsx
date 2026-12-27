/* Ce que partagent les écrans de la Cordée (N8) : une image et ce qu'elle dit, des réponses côte à côte, le sport, le parcours dessiné. */
import { type ReactNode, useState } from "react";
import { Image, type ImageSourcePropType, StyleSheet, View } from "react-native";
import Svg, { Circle, Polyline } from "react-native-svg";
import { Tap } from "../../components/Pressable";
import { Sports } from "../../core";
import { Commune, type Trace } from "../../core/commune";
import { useOwner } from "../../data/auth";
import type { Qui } from "../../data/commune";
import { useSocial } from "../../data/hooks";
import { t } from "../../i18n";
import { useSpace } from "../../theme/space";
import { colors, radius } from "../../theme/tokens";
import { Chip } from "../../ui/Controls";
import { Txt } from "../../ui/Txt";
import { Chips, Face, useMyFace } from "../community/parts";
import { portraitOf } from "../community/words";
import { TousSports } from "../planning/Commun";

/** Le visage de quelqu'un que le serveur nomme ; le mien est celui de ce téléphone. */
export function Visage({ p, size }: { p: Partial<Qui> | null | undefined; size?: number }) {
  const owner = useOwner(), mien = useMyFace(owner), friends = useSocial().data?.friends ?? [];
  return <Face id={p?.me ? mien : portraitOf(p?.id, friends)} who={p?.me ? owner : p?.id} name={p?.name} size={size} />;
}

/** Une image de la montagne, faite dans Blender (tools/atlas-3d). Elle ne dit rien que le texte ne dise. */
export const Vue = ({ source, large = false }: { source: ImageSourcePropType | undefined; /** Bord à bord. */ large?: boolean }) => (
  <Image source={source} style={[styles.vue, !large && styles.rond]} resizeMode="cover" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors />
);
export const Vignette = ({ source }: { source: ImageSourcePropType | undefined }) => <Image source={source} style={styles.vignette} resizeMode="cover" fadeDuration={0} accessible={false} accessibilityIgnoresInvertColors />;

/** Une image et ses mots, sur une carte que l'on touche. */
export function Carte({ source, dit, onPress, children, testID }: { source: ImageSourcePropType | undefined; dit: string; onPress?: () => void; children: ReactNode; testID?: string }) {
  const dedans = <><Vue source={source} large /><View style={styles.mots}>{children}</View></>;
  return onPress ? <Tap onPress={onPress} accessibilityLabel={dit} style={styles.carte} testID={testID}>{dedans}</Tap> : <View style={styles.carte} testID={testID}>{dedans}</View>;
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
/** Le parcours partagé, sans fond de carte : le départ est un point, le nord est en haut. */
export function Dessin({ line }: { line: Trace | undefined }) {
  const space = useSpace(), trait = line ? Commune.tracer(line, L, H) : null;
  if (!trait) return null;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={t("commune.sorties.dessin")} style={styles.dessin} testID="parcours-dessin">
      <Svg width="100%" height="100%" viewBox={`0 0 ${L} ${H}`}>
        {trait.lignes.map((l, i) => <Polyline key={i} points={l} fill="none" stroke={space.accent} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />)}
        <Circle cx={trait.depart.x} cy={trait.depart.y} r={5} fill={colors.tx} />
      </Svg>
    </View>
  );
}

/** Le refus du serveur, dans la feuille où il est arrivé. */
export const Refus = ({ children }: { children: string }) => (children ? <Txt as="secondary" tone="error" accessibilityRole="alert" accessibilityLiveRegion="assertive" testID="commune-refus">{children}</Txt> : null);

const styles = StyleSheet.create({
  vue: { width: "100%", height: undefined, aspectRatio: 1.5, backgroundColor: colors.bg2 },
  rond: { borderRadius: radius.r3 },
  vignette: { width: 56, height: 44, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  carte: { borderRadius: radius.r3, overflow: "hidden", backgroundColor: colors.bg2 },
  mots: { padding: 16, gap: 4 },
  groupe: { gap: 4 },
  dessin: { width: "100%", aspectRatio: L / H, borderRadius: radius.r3, backgroundColor: colors.bg2, overflow: "hidden" },
});
