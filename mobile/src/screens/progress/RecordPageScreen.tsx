/* L'histoire d'un record : sa valeur, chaque fois qu'il est tombé, en courbe puis en liste, et les séances correspondantes (PRO-25). */
import { useNavigation, type RouteProp } from "@react-navigation/native";
import { useLayoutEffect, useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { Screen } from "../../components/Screen";
import { Sports } from "../../core";
import { Reponses } from "../../core/reponses";
import { useLogs } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { jourLong, reperesDates, sansRepeter, sansUnite } from "../../lib/progresPhrases";
import { R } from "../../lib/repereNoms";
import { ecrireGain, ecrireMarque, nomMarque, precision, quandEtGain } from "../../lib/recordPhrases";
import type { RootParams } from "../../navigation/types";
import { colors, layout } from "../../theme/tokens";
import { IconButton } from "../../ui/Button";
import { LineChart } from "../../ui/Charts";
import { ListRow, Section } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, Txt } from "../../ui/Txt";
import { usePartagerRecord } from "./RecordsScreen";

export function RecordPageScreen({ route }: { route: RouteProp<RootParams, "RecordPage"> }) {
  useLocale();
  const navigation = useNavigation();
  const q = useLogs();
  const partager = usePartagerRecord();
  const { sport, id } = route.params;
  const r = useMemo(() => Reponses.records(q.active, { sport }).liste.find((x) => x.id === id && x.valeur !== null) ?? null, [q.active, sport, id]);
  const titre = r ? nomMarque(r) : t("common.nav.records");
  useLayoutEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  if (!r) return <Screen>{q.isLoading && !q.data ? <Skeleton rows={6} /> : <Txt>{t("progres.marque.disparu")}</Txt>}</Screen>;

  const valeur = ecrireMarque(r, r.valeur!), detail = precision(r), points = r.suite.map((m) => m.points), textes = r.suite.map((m) => ecrireMarque(r, m.valeur));
  const avant = textes.at(-2), inverse = r.kind === "time" || r.sens === -1;
  const ecrire = (v: number) => textes[points.indexOf(v)] ?? "";
  return (
    <Screen padded={false}>
      <View style={styles.corps}>
        <View style={styles.tete}>
          <View style={styles.valeur}>
            <Txt as="secondary">{Sports.label(r.sport)}</Txt>
            <Figure value={valeur} size="mid" color={colors.am} />
            <Txt as="secondary">{quandEtGain(r, new Date(), jourLong)}</Txt>
            {detail ? <Txt as="secondary">{detail}</Txt> : null}
          </View>
          <IconButton icon="share" label={t("progres.marque.partager")} onPress={() => partager(r)} testID="record-partager" />
        </View>
        {avant ? <LineChart sentence={t("progres.charge.mieux", { nom: titre, recent: valeur, avant: sansRepeter(avant, valeur) })} values={points} labels={r.suite.map((m) => jourLong(m.date))} marks={reperesDates(r.suite.map((m) => m.date))} family={Sports.familyOf(r.sport)} inverse={inverse} sense={inverse ? R("plusHaut") : undefined} format={ecrire} short={(v) => sansUnite(ecrire(v))} /> : null}
        <Section title={t("progres.marque.suite")}>
          <View>
            {r.suite.map((m, k) => {
              const gain = k && r.kind !== "climbing" ? Math.abs(m.points - r.suite[k - 1].points) : 0;
              return <ListRow key={m.log.id} title={jourLong(m.date)} detail={gain ? ecrireGain(r, gain) : undefined} value={textes[k]} onPress={() => navigation.navigate("SessionDetail", { id: m.log.id })} last={!k} testID={`etape-${m.log.id}`} />;
            }).reverse()}
          </View>
        </Section>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  corps: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 },
  tete: { flexDirection: "row", alignItems: "flex-start" },
  valeur: { flex: 1, gap: 2 },
});
