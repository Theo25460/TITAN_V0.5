/* La page d'une mesure : sa courbe et toutes ses valeurs, pour le sport et la période déjà choisis (PRO-09, PRO-12). */
import { useNavigation, type RouteProp } from "@react-navigation/native";
import { useLayoutEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Format, Questions, Sports } from "../../core";
import { Reponses, type MesureId } from "../../core/reponses";
import { useOwner } from "../../data/auth";
import { useLogs } from "../../data/hooks";
import { formatDate, t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { useFiltre } from "../../lib/progresFiltre";
import { ecrireValeur, libelles, phraseEstimees, phraseMesure, reperes, tableau } from "../../lib/progresPhrases";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { Bars } from "../../ui/Charts";
import { Txt } from "../../ui/Txt";
import { EtiquettePeriode, EtiquetteSport, RangeeFiltres } from "./Filtres";
import { Valeurs } from "./Reponse";

const MESURES: readonly MesureId[] = ["seances", "temps", "distance", "denivele", "charge", "series"];

export function MeasureScreen({ route }: { route: RouteProp<RootParams, "Measure"> }) {
  useLocale();
  const navigation = useNavigation();
  const owner = useOwner();
  const { active } = useLogs();
  const [filtre, choisir] = useFiltre(owner);
  const id = MESURES.includes(route.params?.id) ? route.params.id : "temps";
  // i18n-dynamic: "progres.mesure."
  const titre = t(`progres.mesure.${id}` as MessageKey);
  useLayoutEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  const m = useMemo(() => Reponses.mesure(active, id, { ...filtre, now: new Date() }), [active, id, filtre]);
  const sports = useMemo(() => Reponses.sports(active), [active]);
  const duSport = useMemo(() => (filtre.sport ? active.filter((l) => l.sport === filtre.sport) : active), [active, filtre.sport]);
  const vide = !m || !m.valeurs.some((v) => v > 0);
  return (
    <Screen padded={false}>
      <RangeeFiltres>
        <EtiquetteSport sports={sports} sport={filtre.sport} onChange={(sport) => choisir({ sport })} />
        <EtiquettePeriode periode={filtre.periode} onChange={(periode) => choisir({ periode })} />
      </RangeeFiltres>
      <View style={styles.corps}>
        {vide ? <Txt>{t("progres.mesureVide", { periode: t(`progres.surPeriode.${filtre.periode}` as MessageKey) })}</Txt> : (
          <>
            <Bars sentence={phraseMesure(m)} detail={id === "charge" ? habitude(duSport) : phraseEstimees(m.estimees) || undefined} values={m.valeurs} labels={libelles(m)} marks={reperes(m)} average={m.moyenne ?? undefined} family={filtre.sport ? Sports.familyOf(filtre.sport) : undefined} format={(v) => ecrireValeur(m.mesure, v)} />
            <Valeurs titre={titre} lignes={tableau(m, m).reverse()} />
          </>
        )}
      </View>
    </Screen>
  );
}

/** Ta semaine à côté des mêmes jours des semaines d'avant : deux nombres, sans conseil. Le lundi matin, il n'y a rien à dire : la phrase
    attend la première séance. Sous trois semaines d'historique, la valeur seule. */
function habitude(logs: Parameters<typeof Questions.load>[0]): string {
  const l = Questions.load(logs);
  if (!l.enough) return t("progres.chargeManque");
  if (!(l.week > 0)) return t("progres.chargeAttend");
  const n = Format.number(l.week);
  if (!l.usual || l.ratio === null || !l.until) return t("progres.chargeSeule", { n });
  const jour = formatDate(l.until, { weekday: "long" });
  return Math.abs(l.ratio - 1) <= 0.1 ? t("progres.chargeComme", { jour, n }) : t("progres.chargeContre", { jour, n, avant: Format.number(l.usual) });
}

const styles = StyleSheet.create({ corps: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 } });
