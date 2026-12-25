/* La page d'une mesure : sa courbe et toutes ses valeurs, pour le sport et la période déjà choisis (PRO-09, PRO-12). */
import { useNavigation, type RouteProp } from "@react-navigation/native";
import { useLayoutEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Questions, Sports } from "../../core";
import { Reponses, type MesureId } from "../../core/reponses";
import { useOwner } from "../../data/auth";
import { useLogs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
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

/** Ta semaine à côté de tes semaines habituelles : un nombre, sans conseil. Le lundi matin, « 0 % » n'apprend rien : la phrase attend la première. */
function habitude(logs: Parameters<typeof Questions.load>[0]): string {
  const l = Questions.load(logs);
  if (!l.enough) return t("progres.chargeManque");
  return l.week > 0 ? t("progres.chargeHabitude", { pct: Math.round(l.ratio * 100) }) : t("progres.chargeAttend");
}

const styles = StyleSheet.create({ corps: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 } });
