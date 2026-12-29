/* Le haut de l'Accueil (ACC-01 à ACC-03) : la semaine en un chiffre, sa crête et ses sept jours. Aucun calcul ici : core/planning.ts. */
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Tap } from "../../components/Pressable";
import { Format, Sports } from "../../core";
import { Accueil, type SemaineLue, type Tete as DonneesTete } from "../../core/planning";
import type { TrainingLog } from "../../core/types";
import type { FromCoach } from "../../data/coachMemory";
import { formatDate, t } from "../../i18n";
import { dateDe } from "../../lib/prevoir";
import { colors, layout } from "../../theme/tokens";
import { RidgeDrawing } from "../../ui/Charts";
import { WeekStrip, type WeekDay } from "../../ui/Controls";
import { Figure, LARGE, lineOf, Txt } from "../../ui/Txt";

const LARGEUR = 720;
const largeurUtile = (fenetre: number) => Math.min(fenetre, LARGEUR) - 2 * layout.margin;

/** Le grand chiffre ouvre les jours visés ; à côté, le temps de la semaine. Avec une seule séance, il dit que c'est la première. */
export function Tete({ tete: d, habitude, premier }: { tete: DonneesTete; habitude: { minutes: number } | null; premier: boolean }) {
  const navigation = useNavigation();
  const jours = t("accueil.jours", { count: d.jours });
  const unite = d.cible && d.jours <= d.cible ? t("accueil.sur", { jours, de: d.cible }) : jours;
  // Côte à côte quand les deux tiennent en entier ; sinon le temps passe dessous, sur une seule ligne. Le grand chiffre s'arrête à 130 %.
  const { fontScale, width } = useWindowDimensions(), grand = Math.min(fontScale, LARGE);
  const pris = d.etat === "jours" && !premier && d.minutes ? lineOf("figureHuge", String(d.jours), grand) + lineOf("screen", ` ${unite}`, grand) + 12 + Math.max(lineOf("section", Format.duration(d.minutes), fontScale), lineOf("secondary", t("accueil.cetteSemaine"), fontScale)) : 0;
  const etroit = fontScale > LARGE || width < 360 || pris > largeurUtile(width);
  const dedans = d.etat === "jours" ? <Figure value={String(d.jours)} unit={unite} size="huge" />
    : d.etat === "cible" ? <Txt as="section">{t("accueil.objectif", { count: d.cible ?? 0 })}</Txt>
    : d.etat === "pause" ? <Txt as="section">{t("accueil.pause")}</Txt> : null;
  if (!dedans) return null;
  const dit = d.etat === "jours" ? `${d.jours} ${unite}` : d.etat === "cible" ? t("accueil.objectif", { count: d.cible ?? 0 }) : t("accueil.pause");
  return (
    <View>
      <View style={[styles.tete, etroit && styles.empile]}>
        <Tap onPress={() => navigation.navigate("WeekGoal")} accessibilityLabel={`${dit}, ${t("accueil.regler")}`} testID="accueil-jours" style={styles.jours}>{dedans}</Tap>
        {premier ? <View style={etroit ? styles.dessous : styles.temps}><Txt as="section">{t("accueil.premier")}</Txt></View>
          : d.minutes ? <View style={etroit ? styles.dessous : styles.temps} accessible><Txt as="section" accessibilityRole="text">{Format.duration(d.minutes)}</Txt><Txt as="secondary" color={colors.tx}>{t("accueil.cetteSemaine")}</Txt></View> : null}
      </View>
      {habitude ? <Txt as="secondary" color={colors.tx} testID="accueil-habitude">{t("accueil.habitude", { duree: Format.duration(habitude.minutes) })}</Txt> : null}
    </View>
  );
}

const HAUTEUR = 96;
/** Douze semaines. Elle ouvre les Statistiques ; sans séance, une montagne en pointillé dit ce qui viendra. */
export function Crete({ logs, maintenant, pousse }: { logs: TrainingLog[]; maintenant: Date; pousse: boolean }) {
  const navigation = useNavigation();
  const largeur = largeurUtile(useWindowDimensions().width);
  const minutes = useMemo(() => Accueil.sommets(logs, { now: maintenant, semaines: 12 }).map((s) => s.minutes), [logs, maintenant]);
  if (!logs.length) {
    const c = largeur / 2;
    return (
      <View testID="accueil-crete-vide" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={largeur} height={HAUTEUR}>
          <Path d={`M0 ${HAUTEUR - 1}H${largeur}`} stroke={colors.massif} strokeWidth={2} />
          <Path d={`M${c - 45} ${HAUTEUR - 2}L${c} 18L${c + 45} ${HAUTEUR - 2}`} stroke={colors.tx2} strokeWidth={2} strokeDasharray="6 6" fill="none" />
        </Svg>
      </View>
    );
  }
  return (
    <Tap onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats" } })} accessibilityLabel={t("accueil.crete", { n: minutes.length })} testID="accueil-crete">
      <RidgeDrawing minutes={minutes} width={largeur} height={HAUTEUR} grow={pousse} />
    </Tap>
  );
}

/** Les sept jours, chacun vers le Planning. Une séance manquée ne se montre pas ici : la case reste vide. */
export function SeptJours({ semaine, coach }: { semaine: SemaineLue; /** le jour, puis les séances d'un coach qui n'ont pas de ligne au planning */ coach?: ReadonlyMap<string, readonly FromCoach[]> }) {
  const navigation = useNavigation();
  const jours = semaine.jours.map((j): WeekDay => {
    const d = dateDe(j.jour), faite = j.faites[j.faites.length - 1], prevue = j.prevues.find((p) => p.etat === "avenir" || p.etat === "aujourdhui") ?? coach?.get(j.jour)?.find((s) => s.state === "accepted"), sport = faite?.log.sport ?? prevue?.sport;
    return {
      key: j.jour, name: formatDate(d, { weekday: "long", day: "numeric" }), letter: formatDate(d, { weekday: "narrow" }).toLocaleUpperCase(), number: d.getDate(), today: j.aujourdhui, state: faite ? "done" : prevue ? "planned" : undefined,
      ...(sport ? { icon: Sports.iconOf(sport), family: Sports.familyOf(sport), detail: Sports.label(sport) } : null),
    };
  });
  return <View testID="accueil-semaine"><WeekStrip days={jours} onPress={() => navigation.navigate("Plan", undefined)} /></View>;
}

const styles = StyleSheet.create({
  tete: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
  empile: { flexDirection: "column", alignItems: "flex-start", gap: 4 },
  jours: { minHeight: 48, justifyContent: "flex-end", flexShrink: 1 },
  temps: { alignItems: "flex-end", paddingBottom: 12, flexShrink: 1 },
  dessous: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 8, paddingBottom: 4 },
});
