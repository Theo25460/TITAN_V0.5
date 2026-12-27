/* Progrès, Records : un sport à la fois, le dernier record en grand, puis la liste compacte avec le gain et la date (PRO-25, PRO-26,
   PRO-29). Les records et leurs gains viennent du module commun (core/reponses.ts) ; un toucher ouvre l'histoire d'une marque. */
import { useNavigation } from "@react-navigation/native";
import { useMemo } from "react";
import { StyleSheet, View } from "react-native";
import { CoverageNote } from "../../components/CoverageNote";
import { Tap } from "../../components/Pressable";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { Summits } from "../../core";
import { Reponses, type RecordLu } from "../../core/reponses";
import { recordStory } from "../../core/shareStory";
import { useOwner } from "../../data/auth";
import { useLogs, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { useFiltre } from "../../lib/progresFiltre";
import { dernierRecord, ecrireMarque, nomMarque, pourPartage, quandEtGain } from "../../lib/recordPhrases";
import { layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { RecordsAVenir, Socle } from "../../components/AVenir";
import { Block, ListRow } from "../../ui/Rows";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, Txt } from "../../ui/Txt";
import { EtiquetteSport, RangeeFiltres } from "./Filtres";

/** Partager un record : la carte existante, avec la valeur qu'il a battue. */
export function usePartagerRecord() {
  const navigation = useNavigation();
  const name = useProfile().data?.username ?? null, { logs } = useLogs();
  return (r: RecordLu) => {
    const entry = pourPartage(r), marks = r.avant ? Summits.marques({ ...entry, previous: { ...entry, value: r.avant.valeur, log: r.avant.log } }, logs) : undefined;
    navigation.navigate("ShareStory", { kind: "achievement", input: recordStory(entry, { previous: r.avant?.valeur ?? null, marks, name }) });
  };
}

export function RecordsScreen({ tab = false }: { /** Une vue de l'onglet Progrès, au-dessus de la barre du bas. */ tab?: boolean } = {}) {
  useLocale();
  const navigation = useNavigation();
  const q = useLogs();
  const [filtre, choisir] = useFiltre(useOwner());
  const partager = usePartagerRecord();
  const maintenant = new Date();
  const sports = useMemo(() => Reponses.sports(q.active), [q.active]);
  // « Tous les sports » n'a pas de sens ici : les marques de deux sports ne se comparent pas. Sans choix, le plus pratiqué.
  const sport = filtre.sport ?? sports[0]?.sport ?? null;
  const { liste, dernier } = useMemo(() => (sport ? Reponses.records(q.active, { sport }) : { liste: [], dernier: null }), [q.active, sport]);
  const ouvrir = (r: RecordLu) => navigation.navigate("RecordPage", { sport: r.sport, id: r.id });
  const lignes = liste.filter((r) => r !== dernier);

  return (
    <Screen tab={tab} padded={false} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      {q.isLoading && !q.data ? <View style={styles.corps}><Skeleton rows={6} /></View> : q.error && !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : (
        <>
          {sports.length ? (
            <RangeeFiltres actions={dernier ? <IconButton icon="share" label={t("progres.marque.partager")} onPress={() => partager(dernier)} testID="record-partager" /> : null}>
              <EtiquetteSport sports={sports} sport={sport} tous={false} onChange={(s) => choisir({ sport: s })} />
            </RangeeFiltres>
          ) : null}
          <View style={styles.corps}>
            <CoverageNote coverage={q.coverage} loading={q.isFetching} />
            {dernier ? <Dernier r={dernier} maintenant={maintenant} onPress={() => ouvrir(dernier)} /> : null}
            {lignes.length ? (
              <View>
                {lignes.map((r, k) => {
                  const last = k === lignes.length - 1, testID = `record-${r.id}`;
                  return r.valeur === null
                    ? <ListRow key={r.id} dense title={nomMarque(r)} detail={t("progres.marque.aucune", { km: r.km! })} last={last} testID={testID} />
                    : <ListRow key={r.id} dense title={nomMarque(r)} detail={quandEtGain(r, maintenant)} value={ecrireMarque(r, r.valeur)} onPress={() => ouvrir(r)} last={last} testID={testID} />;
                })}
              </View>
            ) : null}
            {liste.length ? null : (
              <>
                <Socle>
                  <Txt>{t("progres.marque.vide")}</Txt>
                  <Button session icon="plus" label={t("progres.noter")} onPress={() => navigation.navigate("NewSession")} testID="records-noter" />
                </Socle>
                <RecordsAVenir noms={["5 km", "10 km", t("progres.marque.distance"), t("progres.marque.duree"), t("progres.marque.denivele")]} />
              </>
            )}
          </View>
        </>
      )}
    </Screen>
  );
}

function Dernier({ r, maintenant, onPress }: { r: RecordLu; maintenant: Date; onPress: () => void }) {
  const { quand, phrase } = dernierRecord(r, maintenant), valeur = ecrireMarque(r, r.valeur!);
  const [, nombre, unite] = /^(.*\d)(?:\s(\D+))?$/.exec(valeur) ?? [null, valeur, undefined];
  return (
    <Tap onPress={onPress} accessibilityLabel={`${quand}, ${valeur}. ${phrase}`} testID="dernier-record">
      <Block tone="record">
        <Txt as="row">{quand}</Txt>
        <Figure value={nombre!} unit={unite} size={valeur.length > 8 ? "mid" : "big"} />
        <Txt>{phrase}</Txt>
      </Block>
    </Tap>
  );
}

const styles = StyleSheet.create({
  corps: { paddingHorizontal: layout.margin, paddingTop: 20, gap: 16 },
});
