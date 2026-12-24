/* L4, tous mes programmes : ceux en cours, les comparaisons, les passés. Mêmes rangées que le site (/prevoir?programmes). */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useMemo } from "react";
import { View } from "react-native";
import { Screen } from "../../components/Screen";
import { BlockScenario, TrainingBlock, WeekPlan, type BlockView } from "../../core";
import { t, useLocale } from "../../i18n";
import { jourMois } from "../../lib/prevoir";
import { etatDit, ouvert } from "../../lib/programmePhrases";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { IconButton } from "../../ui/Button";
import { Empty, ListRow, Section } from "../../ui/Rows";
import { Attente } from "../../ui/Panne";
import { Page, Signe, Tete, VisuelSport } from "./Commun";
import { usePlanning } from "./donnees";

export function ProgrammesScreen({ navigation }: NativeStackScreenProps<RootParams, "Programmes">) {
  useLocale();
  const { schedule, logs, options, pret, journal } = usePlanning();
  const blocs = useMemo(() => TrainingBlock.list(schedule, logs, options), [schedule, logs, options]), comparaisons = useMemo(() => BlockScenario.list(schedule), [schedule]);
  const vifs = blocs.filter(ouvert).sort((a, b) => a.start.localeCompare(b.start)), passes = blocs.filter((v) => !ouvert(v)), nouveau = () => navigation.navigate("ProgrammeNouveau");
  const rangees = (liste: BlockView[]) => <View>{liste.map((v, i) => <ListRow key={v.id} visual={<VisuelSport sport={v.sports[0] || "running"} />} title={v.title} detail={etatDit(v)} last={i === liste.length - 1} onPress={() => navigation.navigate("Programme", { id: v.id })} testID={`programme-${v.id}`} />)}</View>;
  return (
    <Page>
      <Tete titre={t("programme.tous")}><IconButton icon="plus" label={t("planning.nouveauProgramme")} onPress={nouveau} testID="programmes-nouveau" /></Tete>
      <Screen contentContainerStyle={{ paddingTop: 4 }}>
        {!pret ? <Attente q={journal} rows={3} phrase={t("accueil.panne")} /> : (
          <View style={{ gap: layout.section }}>
            {!blocs.length ? <Empty sentence={t("programme.aucun")} action={t("planning.nouveauProgramme")} onAction={nouveau} /> : null}
            {vifs.length ? <Section title={t("programme.enCours")} first>{rangees(vifs)}</Section> : null}
            {comparaisons.length ? (
              <Section title={t("programme.comparaisons")} first>
                <View>{comparaisons.map((c, i) => <ListRow key={c.id} visual={<Signe icone="chart" />} title={c.title} detail={t("programme.bilan", { count: c.count, du: jourMois(c.start), au: jourMois(WeekPlan.addDays(c.start, 7 * c.count - 1)) })} last={i === comparaisons.length - 1} onPress={() => navigation.navigate("Comparaison", { id: c.id })} testID={`comparaison-${c.id}`} />)}</View>
              </Section>
            ) : null}
            {passes.length ? <Section title={t("programme.passes")} first>{rangees(passes)}</Section> : null}
          </View>
        )}
      </Screen>
    </Page>
  );
}
