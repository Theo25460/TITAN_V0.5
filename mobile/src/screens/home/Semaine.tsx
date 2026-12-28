/* Le haut de l'Accueil (ACC-01 à ACC-03) : la semaine en un chiffre et ses sept jours. Le temps de la semaine ouvre les Statistiques, où se lit la
   crête (F39). Aucun calcul ici : core/planning.ts. */
import { useNavigation } from "@react-navigation/native";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { Tap } from "../../components/Pressable";
import { Format, Sports } from "../../core";
import type { SemaineLue, Tete as DonneesTete } from "../../core/planning";
import type { FromCoach } from "../../data/coachMemory";
import { formatDate, t } from "../../i18n";
import { dateDe } from "../../lib/prevoir";
import { layout } from "../../theme/tokens";
import { WeekStrip, type WeekDay } from "../../ui/Controls";
import { Figure, LARGE, lineOf, Txt } from "../../ui/Txt";

const largeurUtile = (fenetre: number) => Math.min(fenetre, 720) - 2 * layout.margin;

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
          : d.minutes ? <Tap onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "stats" } })} accessibilityLabel={t("accueil.temps", { duree: Format.duration(d.minutes) })} testID="accueil-temps" style={etroit ? styles.dessous : styles.temps}><Txt as="section" accessibilityRole="text">{Format.duration(d.minutes)}</Txt><Txt as="secondary">{t("accueil.cetteSemaine")}</Txt></Tap> : null}
      </View>
      {habitude ? <Txt as="secondary" testID="accueil-habitude">{t("accueil.habitude", { duree: Format.duration(habitude.minutes) })}</Txt> : null}
    </View>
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
  temps: { minHeight: 48, justifyContent: "flex-end", alignItems: "flex-end", paddingBottom: 6, flexShrink: 1 },
  dessous: { minHeight: 48, flexDirection: "row", flexWrap: "wrap", alignItems: "center", columnGap: 8 },
});
