/* Comparer sur 4 semaines, gratuit ; sur 12 ou 26, le bilan d'un mois ou d'une année et les réglages gardés, avec TITAN+. Dans l'application comme
   sur le site (js/app/analyses.js). Le serveur calcule et décide de l'accès (4 semaines sans TITAN+ : le téléphone calcule, F38) ; cet écran montre sa réponse, l'attente, l'absence de réseau, la
   panne ou l'accès terminé. Des nombres côte à côte, jamais un jugement sur une baisse. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { CoverageNote } from "../../components/CoverageNote";
import { Screen } from "../../components/Screen";
import { Format, Sports } from "../../core";
import { Analyses, cleDe, SEMAINES, type BilanLu, type ComparaisonLue, type Demande, type PeriodeLue, type Somme } from "../../core/analyses";
import { Reponses } from "../../core/reponses";
import { analyseAbsente, useAnalyse, useVues } from "../../data/analyses";
import { useOwner } from "../../data/auth";
import { useLogs, useProfile } from "../../data/hooks";
import { formatDate, t, useLocale } from "../../i18n";
import { isNetworkError } from "../../lib/errors";
import { offreVisible } from "../../lib/offreVisible";
import { useFiltre } from "../../lib/progresFiltre";
import { ecrireValeur, jourMois, premier } from "../../lib/progresPhrases";
import type { RootParams } from "../../navigation/types";
import { layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { Bars, type Mark } from "../../ui/Charts";
import { ListRow, Section, Sport, Table } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Etiquette, EtiquetteSport, RangeeFiltres } from "./Filtres";
import { Valeurs } from "./Reponse";
import { GarderVue, MesVues, nomBilan } from "./Vues";

const jourDe = (cle: string) => new Date(`${cle}T12:00:00`);
const veille = (cle: string) => { const d = jourDe(cle); d.setDate(d.getDate() - 1); return d; };
const duree = (minutes: number) => ecrireValeur("min", minutes);
const seances = (n: number) => (n ? t("common.sessions", { count: n }) : t("analyses.aucuneSeance"));
const BILANS = ["month:0", "month:1", "year:0", "year:1"] as const;
type BilanId = (typeof BILANS)[number];
const Estimees = ({ n }: { n: number }) => (n ? <Txt as="secondary">{t("analyses.estimees", { count: n })}</Txt> : null);

export function AnalyseScreen({ route, navigation }: NativeStackScreenProps<RootParams, "Analyse">) {
  useLocale();
  const owner = useOwner(), journal = useLogs(), { active, coverage } = journal;
  const abonne = useProfile().data?.is_elite === true, vend = offreVisible(abonne);
  const [filtre] = useFiltre(owner);
  // Le sport choisi dans Progrès est repris au départ ; ensuite cet écran garde ses propres réglages.
  const [choisie, setChoisie] = useState<Demande | null>(null);
  const demande: Demande = choisie ?? (route.params?.kind === "report" ? { kind: "report", options: { period: "month", offset: 0 } } : { kind: "comparison", options: { weeks: route.params?.weeks ?? 4, sport: route.params?.sport !== undefined ? route.params.sport : filtre.sport } });
  const titre = t(demande.kind === "report" ? "analyses.bilan" : "analyses.comparer");
  useLayoutEffect(() => { navigation.setOptions({ title: titre }); }, [navigation, titre]);
  const q = useAnalyse(demande, { abonne, logs: active, coverage, lu: !journal.isLoading }), vues = useVues().data;
  const sports = useMemo(() => Reponses.sports(active), [active]);
  const [detail, setDetail] = useState(false), [liste, setListe] = useState(false), [aGarder, setAGarder] = useState<Demande | null>(null);
  // Un iPhone qui ne vend rien ne nomme pas ce qu'il ne peut pas ouvrir.
  const durees = SEMAINES.filter((n) => vend || n === Analyses.FREE_WEEKS || (demande.kind === "comparison" && n === demande.options.weeks));
  const r = q.data, garder = r?.acces === true && !("ici" in r), gardee = vues?.views.some((v) => cleDe(v) === cleDe(demande));
  return (
    <Screen padded={false} refreshing={q.isRefetching} onRefresh={() => void (q.ici && !abonne ? journal.refetch() : q.refetch())}>
      {r?.acces === false && demande.kind === "report" ? null : (
        <RangeeFiltres>
          {demande.kind === "comparison" ? (
            <>
              <EtiquetteSport sports={sports} sport={demande.options.sport} onChange={(sport) => setChoisie({ kind: "comparison", options: { ...demande.options, sport } })} />
              {durees.length > 1 ? <Etiquette titre={t("analyses.choisirSemaines")} options={durees.map((n) => ({ id: String(n), nom: t("analyses.semaines", { n }), note: abonne || n === Analyses.FREE_WEEKS ? undefined : "TITAN+" }))} valeur={String(demande.options.weeks)}
                onChange={(n) => setChoisie({ kind: "comparison", options: { ...demande.options, weeks: Number(n) as (typeof SEMAINES)[number] } })} testID="analyse-semaines" /> : null}
            </>
          ) : (
            <Etiquette<BilanId> titre={t("analyses.choisirBilan")} options={BILANS.map((id) => ({ id, nom: nomBilan({ period: id.split(":")[0]!, offset: Number(id.split(":")[1]) }) }))} valeur={`${demande.options.period}:${demande.options.offset}`}
              onChange={(id) => setChoisie({ kind: "report", options: { period: id.startsWith("year") ? "year" : "month", offset: id.endsWith("1") ? 1 : 0 } })} testID="analyse-bilan" />
          )}
        </RangeeFiltres>
      )}
      <View style={styles.corps} testID="analyse-corps">
        {r?.acces === false ? <Refus kind={demande.kind} onPlus={() => navigation.navigate("TitanPlus")} />
          : r?.kind === "comparison" ? <Comparaison j={r.lu} onDetail={() => setDetail(true)} />
            : r?.kind === "report" ? <Bilan j={r.lu} onDetail={() => setDetail(true)} />
              : q.arrive ? <CoverageNote coverage={coverage} loading={journal.isFetching} />
                : q.error ? <PanneAnalyse erreur={q.error} occupe={q.isFetching} onRetry={() => q.refetch()} /> : <Skeleton rows={4} />}
        {vues?.views.length || (garder && !gardee) ? (
          <View style={{ gap: 12 }}>
            {vues?.views.length ? <ListRow title={t("vuesGardees.titre")} note={Format.number(vues.views.length)} onPress={() => setListe(true)} last testID="analyse-vues" /> : null}
            {garder && vues && !gardee ? <Button kind="secondary" label={t("vuesGardees.garder")} onPress={() => setAGarder(demande)} testID="analyse-garder" /> : null}
          </View>
        ) : null}
      </View>
      {r?.acces ? <Detail lu={r} visible={detail} onClose={() => setDetail(false)} /> : null}
      {vues ? <MesVues vues={vues} visible={liste} onClose={() => setListe(false)} onOuvrir={setChoisie} /> : null}
      <GarderVue demande={aGarder} onClose={() => setAGarder(null)} />
    </Screen>
  );
}

/** Sans TITAN+, ou quand il vient de finir : ce que l'offre ouvre. Un iPhone qui ne vend rien ne mène à aucun achat. */
function Refus({ kind, onPlus }: { kind: Demande["kind"]; onPlus: () => void }) {
  return (
    <View style={{ gap: 16 }} testID="analyse-refus">
      <Txt>{t(kind === "report" ? "analyses.plusBilan" : "analyses.plusComparer")}</Txt>
      {offreVisible(false) ? <Button kind="secondary" label={t("analyses.voirPlus")} onPress={onPlus} testID="analyse-plus" /> : null}
    </View>
  );
}
function PanneAnalyse({ erreur, occupe, onRetry }: { erreur: unknown; occupe: boolean; onRetry: () => unknown }) {
  const absente = analyseAbsente(erreur);
  return (
    <View style={{ gap: 16 }} accessibilityRole="alert" testID="analyse-panne">
      <Txt>{t(absente ? "analyses.absent" : isNetworkError(erreur) ? "analyses.horsLigne" : "analyses.erreur")}</Txt>
      {absente ? null : <Button kind="secondary" label={t("common.retry")} loading={occupe} onPress={() => void onRetry()} testID="analyse-reessayer" />}
    </View>
  );
}

function Comparaison({ j, onDetail }: { j: ComparaisonLue; onDetail: () => void }) {
  const a = j.recent, b = j.previous, total = a.sessions + b.sessions;
  const dates = (p: PeriodeLue) => `${jourMois(jourDe(p.from))} – ${jourMois(veille(p.to))}`;
  const rangee = (titre: string, x: number, y: number, dire: (n: number) => string, last = false) => (
    <ListRow title={titre} detail={x === y ? undefined : `${x > y ? "+" : "−"}${dire(Math.abs(x - y))}`} value={dire(x)} under={t("progres.contre", { valeur: dire(y) })} last={last} />
  );
  return (
    <View style={{ gap: 12 }} testID="analyse-comparaison">
      <Txt as="section">{total ? t("analyses.contre", { recent: seances(a.sessions), avant: b.sessions ? Format.number(b.sessions) : t("analyses.aucune") }) : t("analyses.contreRien")}</Txt>
      <Txt as="secondary">{t("analyses.dates", { recent: dates(a), avant: dates(b) })}</Txt>
      {total ? (
        <View>
          {rangee(t("analyses.colonnes.seances"), a.sessions, b.sessions, Format.number)}
          {rangee(t("analyses.colonnes.jours"), a.active_days, b.active_days, Format.number)}
          {rangee(t("analyses.colonnes.temps"), a.minutes, b.minutes, duree)}
          <ListRow title={t("analyses.parSemaine")} onPress={onDetail} last testID="analyse-detail" />
        </View>
      ) : null}
      <Txt as="secondary">{t("analyses.semainesEntieres")}</Txt>
      <Estimees n={a.estimated_sessions + b.estimated_sessions} />
    </View>
  );
}

const nomsDe = (j: BilanLu) => j.series.map((s) => (j.period === "year" ? formatDate(jourDe(s.from), { month: "long" }) : formatDate(jourDe(s.from), { weekday: "long", day: "numeric" })));
function Bilan({ j, onDetail }: { j: BilanLu; onDetail: () => void }) {
  const annee = j.period === "year", debut = jourDe(j.from);
  const titre = t(annee ? "analyses.enAnnee" : "analyses.en", { seances: seances(j.sessions), periode: annee ? String(debut.getFullYear()) : formatDate(debut, { month: "long" }) });
  if (!j.sessions) return <Txt as="section" testID="analyse-bilan-vide">{titre}</Txt>;
  const noms = nomsDe(j), minutes = j.series.map((s) => s.minutes), n = noms.length, haut = minutes.indexOf(Math.max(...minutes));
  const reperes: Mark[] = [...new Set([0, Math.floor((n - 1) / 2), n - 1])].map((index) => { const d = jourDe(j.series[index]!.from); return { index, text: annee ? premier(formatDate(d, { month: "short" })) : jourMois(d) }; });
  const phrase = t(annee ? "analyses.grosMois" : "analyses.grosJour", { jour: noms[haut]!, duree: duree(minutes[haut]!) });
  const chiffre = (nom: string, valeur: string, last = false) => <ListRow dense title={nom} value={valeur} last={last} />;
  const parTemps = [...j.sports].sort((x, y) => y.minutes - x.minutes), detailSport = (s: Somme) => seances(s.sessions);
  return (
    <View style={{ gap: 16 }} testID="analyse-bilan-lu">
      <Txt as="section">{titre}</Txt>
      <View>
        {chiffre(t("analyses.colonnes.seances"), Format.number(j.sessions))}
        {chiffre(t("analyses.colonnes.jours"), Format.number(j.active_days))}
        {chiffre(t("analyses.colonnes.temps"), duree(j.minutes), true)}
      </View>
      <Estimees n={j.estimated_sessions} />
      <Bars sentence={phrase} values={minutes} labels={noms} marks={reperes} current={j.current ? n - 1 : -1} format={duree} action={<IconButton icon="chevron" label={t("progres.valeurs", { phrase })} onPress={onDetail} testID="analyse-detail" />} />
      <Section title={t("analyses.parSport")} first>
        <View>{parTemps.map((s, k) => <ListRow key={s.sport} visual={<Sport icon={Sports.iconOf(s.sport)} family={Sports.familyOf(s.sport)} />} title={Sports.label(s.sport)} detail={detailSport(s)} value={duree(s.minutes)} last={k === parTemps.length - 1} testID={`analyse-sport-${s.sport}`} />)}</View>
      </Section>
    </View>
  );
}

/** Toutes les valeurs, la plus récente en tête (ACS-02). */
function Detail({ lu, visible, onClose }: { lu: { kind: "comparison"; lu: ComparaisonLue } | { kind: "report"; lu: BilanLu }; visible: boolean; onClose: () => void }) {
  let titre: string, contenu: ReactNode;
  if (lu.kind === "comparison") {
    titre = t("analyses.parSemaine");
    contenu = <Table head={[t("analyses.semaine"), t("analyses.colonnes.seances"), t("analyses.colonnes.temps")]} rows={[...lu.lu.previous.series, ...lu.lu.recent.series].reverse().map((s) => [jourMois(jourDe(s.from)), Format.number(s.sessions), duree(s.minutes)])} testID="analyse-semaine" />;
  } else {
    const noms = nomsDe(lu.lu);
    titre = t(lu.lu.period === "year" ? "analyses.parMois" : "analyses.parJour");
    contenu = <Valeurs titre={titre} lignes={lu.lu.series.map((s, k) => ({ nom: noms[k]!, valeur: s.minutes ? duree(s.minutes) : t("progres.rien") })).reverse()} />;
  }
  return <LocalSheet visible={visible} onClose={onClose} title={titre} tall>{visible ? contenu : null}</LocalSheet>;
}

const styles = StyleSheet.create({ corps: { paddingHorizontal: layout.margin, paddingTop: 8, gap: layout.section } });
