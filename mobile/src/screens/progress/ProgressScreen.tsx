/* Progrès, Statistiques : le sport, la période, trois réponses au plus, quatre totaux, puis Comparer et les autres mesures (PRO-09 à PRO-15,
   PRO-30, PRO-37). Les nombres viennent du module commun (core/reponses.ts), les phrases de lib/progresPhrases.ts. */
import { useNavigation } from "@react-navigation/native";
import { useEffect, useMemo, useState } from "react";
import { StyleSheet, useWindowDimensions, View } from "react-native";
import { AdBanner } from "../../components/AdBanner";
import { CoverageNote } from "../../components/CoverageNote";
import { Screen } from "../../components/Screen";
import { ErrorState } from "../../components/States";
import { TitanSwitch } from "../../components/Toggle";
import { Format, HistoryWindow } from "../../core";
import { Analyses } from "../../core/analyses";
import { Reponses, type Comparaison, type Faits, type MesureId, type Reponse as Donnees } from "../../core/reponses";
import type { TrainingLog } from "../../core/types";
import { useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { useLogs, useProfile } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import type { MessageKey } from "../../i18n/messages";
import { useFiltre } from "../../lib/progresFiltre";
import { ecrireValeur, EXEMPLE, phraseEstimees, phraseManque, totaux, TOTAUX_IDS, totauxMontres } from "../../lib/progresPhrases";
import { useTotauxChoisis } from "../../lib/totauxChoisis";
import { layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { GhostRidge } from "../../ui/Charts";
import { ListRow, Section } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, LARGE, Txt } from "../../ui/Txt";
import { EtiquettePeriode, EtiquetteSport, RangeeFiltres } from "./Filtres";
import { FeuilleValeurs, Reponse } from "./Reponse";

/** Ce qu'une réponse dit déjà n'est pas répété parmi les autres mesures. */
const DITES: Partial<Record<string, MesureId>> = { km: "distance", m: "distance", min: "temps", seances: "seances" };

export function ProgressScreen() {
  useLocale();
  const navigation = useNavigation();
  const owner = useOwner();
  const q = useLogs();
  const [filtre, choisir] = useFiltre(owner);
  const [ouverte, setOuverte] = useState<Donnees | null>(null);
  const [partage, setPartage] = useState(false);
  const faits = useMemo(() => Reponses.construire(q.active, { ...filtre, now: new Date() }), [q.active, filtre]);
  const sports = useMemo(() => Reponses.sports(q.active), [q.active]);
  const pleine = faits.reponses.length > 0;
  // ABO-04 : les totaux disent aussi la période d'avant, sans rien ouvrir. Les séances sont déjà là ; un carnet encore incomplet ne se compare pas.
  // 4 semaines : pour chaque compte (F38). 12 et 26 : TITAN+.
  const abonne = useProfile().data?.is_elite === true;
  const avant = useMemo(() => {
    const c = Reponses.comparaison(q.active, { ...filtre, now: new Date() });
    return c && (abonne || c.semaines === Analyses.FREE_WEEKS) && HistoryWindow.covers(q.coverage, c.debut.getTime()) ? c : null;
  }, [abonne, q.active, q.coverage, filtre]);
  const partager = (params: { week: number } | { year: number; month?: number }) => { setPartage(false); navigation.navigate("Retro", params); };
  const ceJour = new Date();

  return (
    <Screen tab padded={false} refreshing={q.isRefetching} onRefresh={() => q.refetch()}>
      {q.isLoading && !q.data ? <View style={styles.corps}><Skeleton rows={6} /></View>
        : q.error && !q.data ? <ErrorState error={q.error} onRetry={() => q.refetch()} />
        : <>
          {sports.length ? (
            <RangeeFiltres actions={pleine ? <IconButton icon="share" label={t("progres.partager")} onPress={() => setPartage(true)} testID="progres-partager" /> : null}>
              <EtiquetteSport sports={sports} sport={filtre.sport} onChange={(sport) => choisir({ sport })} />
              <EtiquettePeriode periode={filtre.periode} onChange={(periode) => choisir({ periode })} />
            </RangeeFiltres>
          ) : null}
          <View style={styles.corps}>
            <CoverageNote coverage={q.coverage} loading={q.isFetching} />
            {pleine ? (
              <>
                <View style={styles.reponses}>{faits.reponses.map((r) => <View key={r.id} testID={`reponse-${r.id}`}><Reponse r={r} f={faits} onValeurs={() => setOuverte(r)} /></View>)}</View>
                <Totaux f={faits} face={avant} owner={owner} />
              </>
            ) : <Vide faits={faits} onNoter={() => (faits.sport ? navigation.navigate("SessionForm", { sport: faits.sport }) : navigation.navigate("NewSession"))} onTout={() => choisir({ periode: "tout" })} />}
            {q.active.length ? <Suite faits={faits} logs={q.active} /> : null}
            {pleine ? <View style={styles.pub}><AdBanner placement="stats" /></View> : null}
          </View>
        </>}
      <FeuilleValeurs r={ouverte} f={faits} onClose={() => setOuverte(null)} />
      <LocalSheet visible={partage} onClose={() => setPartage(false)} title={t("progres.partager")}>
        <ListRow title={t("progres.partagerSemaine")} onPress={() => partager({ week: Format.weekStart(ceJour).getTime() })} testID="partager-semaine" />
        <ListRow title={t("progres.partagerMois")} onPress={() => partager({ year: ceJour.getFullYear(), month: ceJour.getMonth() })} testID="partager-mois" />
        <ListRow title={t("progres.partagerAnnee")} onPress={() => partager({ year: ceJour.getFullYear() })} last testID="partager-annee" />
      </LocalSheet>
    </Screen>
  );
}

/** face (ABO-04) : chaque total dit aussi ce qu'il était sur autant de semaines d'avant. */
function Totaux({ f, face, owner }: { f: Faits; face: Comparaison | null; owner: string }) {
  const [choix, garder] = useTotauxChoisis(owner), [ouvert, setOuvert] = useState(false);
  const montres = totauxMontres(f, face, choix), grand = useWindowDimensions().fontScale > LARGE;
  useEffect(() => setOuvert(false), [owner]);
  // i18n-dynamic: "progres.nomTotal."
  const nom = (id: string) => t(`progres.nomTotal.${id}` as MessageKey);
  return (
    <Section>
      <View style={styles.tete}>
        <View style={styles.titre}><Txt as="section" beside={48}>{face ? t("progres.avantTitre", { n: face.semaines }) : t("progres.totaux")}</Txt></View>
        <IconButton icon="settings" label={t("progres.choisirTotaux")} onPress={() => setOuvert(true)} testID="choisir-totaux" />
      </View>
      {face && face.semaines !== Analyses.FREE_WEEKS ? <Txt as="legend" testID="progres-avant">TITAN+</Txt> : null}
      <View style={styles.grille}>
        {totaux(f, face, choix).map((x) => (
          <View key={x.id} style={[styles.total, grand && { flexBasis: "100%" }]} accessible accessibilityLabel={`${x.valeur}${x.unite ? ` ${x.unite}` : ""} ${x.nom}${x.avant ? `, ${x.avant}` : ""}`} testID={`total-${x.id}`}>
            <Figure value={x.valeur} unit={x.unite || undefined} />
            <Txt as="secondary">{x.nom}</Txt>
            {x.avant ? <Txt as="secondary">{x.avant}</Txt> : null}
          </View>
        ))}
      </View>
      {f.estimees ? <Txt as="secondary" testID="progres-estimees">{phraseEstimees(f.estimees)}</Txt> : null}
      <LocalSheet visible={ouvert} onClose={() => setOuvert(false)} title={t("progres.choisirTotaux")}>
        <Txt as="secondary">{t("progres.quatreChiffres")}</Txt>
        {TOTAUX_IDS.map((id, i) => {
          const pris = montres.includes(id);
          return <ListRow key={id} title={nom(id)} last={i === TOTAUX_IDS.length - 1}
            control={<TitanSwitch value={pris} label={nom(id)} disabled={!pris && montres.length > 3} onValueChange={() => garder(pris ? montres.filter((x) => x !== id) : [...montres, id])} testID={`choix-total-${id}`} />} />;
        })}
      </LocalSheet>
    </Section>
  );
}

/** Comparer, puis tout le reste dans une feuille : l'écran garde ses 80 mots (TXT-01). */
function Suite({ faits, logs }: { faits: Faits; logs: TrainingLog[] }) {
  const navigation = useNavigation(), owner = useOwner(), [ouvert, setOuvert] = useState(false);
  useEffect(() => setOuvert(false), [owner]);
  return (
    <View style={styles.suite}>
      <Button kind="secondary" label={t("progres.comparer")} onPress={() => navigation.navigate("Compare")} testID="mesure-comparer" />
      <Button kind="secondary" label={t("progres.autres")} onPress={() => setOuvert(true)} testID="progres-autres" />
      <LocalSheet visible={ouvert} onClose={() => setOuvert(false)} tall title={t("progres.autres")}>{ouvert ? <AutresMesures faits={faits} logs={logs} onFermer={() => setOuvert(false)} /> : null}</LocalSheet>
    </View>
  );
}

function AutresMesures({ faits, logs, onFermer }: { faits: Faits; logs: TrainingLog[]; onFermer: () => void }) {
  const navigation = useNavigation(), labo = useServerFlag("screens.laboratoire");
  const mesures = useMemo(() => {
    const options = { sport: faits.sport, periode: faits.periode }, dites = faits.reponses.map((r) => (r.forme === "barres" ? DITES[r.mesure] : undefined));
    return Reponses.mesures(logs, options).filter((id) => !dites.includes(id)).map((id) => { const m = Reponses.mesure(logs, id, options)!; return { id, mesure: m.mesure, total: m.valeurs.reduce((a, b) => a + b, 0) }; });
  }, [logs, faits]);
  // F38 : avec TITAN+, les totaux d'à côté laissent la semaine en cours ; ici elle compte, et c'est écrit.
  const { pas, tranches } = Reponses.mesure(logs, "seances", { sport: faits.sport, periode: faits.periode })!;
  const compte = faits.periode === "tout" ? t("progres.periodes.tout") : pas === "mois" ? t("progres.compte.mois", { count: tranches.length }) : t("progres.compte.semaine", { count: tranches.length });
  // i18n-dynamic: "progres.mesure."
  const nom = (id: string) => t(`progres.mesure.${id}` as MessageKey);
  return (
    <>
      <Txt as="secondary" testID="autres-periode">{compte}</Txt>
      {mesures.map(({ id, mesure, total }) => <ListRow key={id} title={nom(id)} note={id === "seances" ? Format.number(total) : ecrireValeur(mesure, total)} onPress={() => { onFermer(); navigation.navigate("Measure", { id }); }} testID={`mesure-${id}`} />)}
      {labo ? <ListRow title={t("laboratoire.titre")} onPress={() => { onFermer(); navigation.navigate("Laboratoire"); }} testID="mesure-laboratoire" /> : null}
      <ListRow title={nom("pas")} onPress={() => { onFermer(); navigation.navigate("Steps"); }} testID="mesure-pas" />
      <ListRow title={nom("discipline")} onPress={() => { onFermer(); navigation.navigate("Discipline"); }} testID="mesure-discipline" />
      <ListRow title={nom("moments")} onPress={() => { onFermer(); navigation.navigate("Moments"); }} last testID="mesure-moments" />
    </>
  );
}

/** Trop peu de séances : un exemple marqué comme tel, ce qu'il manque, un seul bouton. */
function Vide({ faits, onNoter, onTout }: { faits: Faits; onNoter: () => void; onTout: () => void }) {
  return (
    <View style={styles.vide} testID="progres-vide">
      <Txt as="legend">{t("progres.exemple")}</Txt>
      <GhostRidge minutes={EXEMPLE} />
      {faits.manque && faits.seances ? <Txt as="section">{t("progres.dejaNotees", { seances: t("common.sessions", { count: faits.seances }), duree: ecrireValeur("min", faits.totaux.minutes) })}</Txt> : null}
      {faits.manque && faits.estimees ? <Txt as="secondary">{phraseEstimees(faits.estimees)}</Txt> : null}
      <Txt>{phraseManque(faits)}</Txt>
      {faits.manque ? <Button session icon="plus" label={t("progres.noter")} onPress={onNoter} testID="progres-noter" /> : <Button kind="secondary" label={t("progres.voirTout")} onPress={onTout} testID="progres-tout" />}
    </View>
  );
}

const styles = StyleSheet.create({
  corps: { paddingHorizontal: layout.margin },
  reponses: { gap: layout.section, paddingTop: 20 },
  tete: { flexDirection: "row", alignItems: "center" },
  titre: { flex: 1 },
  grille: { flexDirection: "row", flexWrap: "wrap", rowGap: 16 },
  total: { flexBasis: "50%", flexGrow: 1, minWidth: 140 },
  suite: { marginTop: layout.section, gap: 12 },
  pub: { marginTop: layout.section },
  vide: { gap: 16, paddingTop: 8 },
});
