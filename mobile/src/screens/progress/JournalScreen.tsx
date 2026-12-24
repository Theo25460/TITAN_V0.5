/* Progrès, Séances : une rangée d'outils, puis un mois après l'autre, une rangée par séance (PRO-12, PRO-36, ACS-01). La même liste sert à
   une semaine et aux archives, qui ont leur page. Virtualisée : des milliers de séances restent fluides, et l'écran reste monté sous le
   détail, qui rend donc la liste à la même place. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { memo, useDeferredValue, useLayoutEffect, useMemo, useState } from "react";
import { RefreshControl, SectionList, StyleSheet, View } from "react-native";
import { AdBanner } from "../../components/AdBanner";
import { CoverageNote } from "../../components/CoverageNote";
import { OfflineBanner } from "../../components/OfflineBanner";
import { ErrorState } from "../../components/States";
import { Format, Progress, Sports } from "../../core";
import { Reponses } from "../../core/reponses";
import type { TrainingLog } from "../../core/types";
import { useOwner } from "../../data/auth";
import { describeSync } from "../../data/history";
import { matchesQuery, useLogs } from "../../data/hooks";
import { formatDate, t, useLocale } from "../../i18n";
import { correspond, jourSeance, mesureSeance } from "../../lib/ligneSeance";
import { matchBadge, type MatchBadge } from "../../lib/matchBadge";
import { useOnline } from "../../lib/network";
import { useFiltre } from "../../lib/progresFiltre";
import { deSport, premier } from "../../lib/progresPhrases";
import { seancesRecord } from "../../lib/recordPhrases";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider, spaceOfRoute } from "../../theme/space";
import { colors, layout } from "../../theme/tokens";
import { Button, IconButton } from "../../ui/Button";
import { SearchField } from "../../ui/Controls";
import { ListRow, Sport } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Txt } from "../../ui/Txt";
import { Calendrier } from "./Calendrier";
import { EtiquetteSport, RangeeFiltres } from "./Filtres";

const AUCUNE: TrainingLog[] = [];
type Mois = { title: string; data: TrainingLog[]; minutes: number };
const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

/** Les séances d'un mois, la plus récente d'abord. Chaque date n'est lue qu'une fois (V1.6.6 : dix mille séances). */
function parMois(logs: TrainingLog[]): Mois[] {
  const cetteAnnee = new Date().getFullYear(), groupes = new Map<string, TrainingLog[]>();
  for (const [quand, l] of logs.map((x) => [Date.parse(x.date), x] as const).sort((a, b) => (b[0] || 0) - (a[0] || 0))) {
    const d = new Date(quand), nom = Number.isFinite(quand) ? majuscule(formatDate(d, { month: "long", ...(d.getFullYear() === cetteAnnee ? {} : { year: "numeric" }) })) : t("progres.sansDate");
    if (!groupes.has(nom)) groupes.set(nom, []);
    groupes.get(nom)!.push(l);
  }
  return [...groupes.entries()].map(([title, data]) => ({ title, data, minutes: data.reduce((n, l) => n + (Number(l.details?.duration || l.details?.val2) || (l.unit === "min" ? Number(l.val) : 0)), 0) }));
}

export function JournalScreen({ navigation, route, tab = false }: NativeStackScreenProps<RootParams, "Journal"> & { /** La vue Séances de l'onglet ; sinon, la page d'une semaine ou des archives. */ tab?: boolean }) {
  const q = useLogs();
  const locale = useLocale();
  const owner = useOwner();
  const online = useOnline();
  const [filtre, choisir] = useFiltre(owner);
  const { weekStart, archived = false, sport: sportDuLien } = (tab ? undefined : route.params) ?? {};
  // Une page ouverte par un lien montre tout ce que le lien promet : le filtre de l'onglet n'y cache rien.
  const [sportIci, setSportIci] = useState<string | null>(sportDuLien ?? null);
  const sport = tab ? filtre.sport : sportIci;
  const changer = (s: string | null) => (tab ? choisir({ sport: s }) : setSportIci(s));
  const [recherche, setRecherche] = useState<string | null>(null);
  const [feuille, setFeuille] = useState<"calendrier" | "menu" | null>(null);

  // La semaine compte les mêmes séances que son bilan (V1.6.3, partagé avec le site).
  const source = useMemo(() => (weekStart != null ? Progress.weekLogs(q.active, new Date(weekStart)) : archived ? q.archived : q.logs), [weekStart, archived, q.active, q.archived, q.logs]);
  const sports = useMemo(() => (tab ? Reponses.sports(q.active) : compter(source)), [tab, q.active, source]);
  const visibles = useMemo(() => source.filter((l) => (!sport || l.sport === sport) && correspond(l, recherche ?? "")), [source, sport, recherche]);
  const mois = useMemo(() => parMois(visibles), [visibles, locale]); // eslint-disable-line react-hooks/exhaustive-deps
  // Le signe d'un record suit la vue Records : des séances comptées, jamais une refusée ni une archivée (V1.6.3).
  // Calculé après la première image : la liste n'attend pas ce petit signe.
  const comptees = useDeferredValue(q.active, AUCUNE);
  const records = useMemo(() => seancesRecord(comptees), [comptees]);
  // V162-06 : les liens récents avec les imports, lus une fois pour toute la liste. La clé commence comme celle du détail d'une séance.
  const liens = useQuery({ ...matchesQuery(owner), enabled: !!owner && online });
  const rangsLiens = Array.isArray(liens.data) ? liens.data : null;

  const titre = weekStart != null ? t("progres.semaineTitre", { jour: premier(formatDate(new Date(weekStart), { day: "numeric", month: "long" })) }) : archived ? t("progres.archives") : t("common.tab.sessions");
  useLayoutEffect(() => { if (!tab) navigation.setOptions({ title: titre }); }, [navigation, tab, titre]);
  const ouvrir = (id: string) => { setFeuille(null); navigation.navigate("SessionDetail", { id }); };
  const aller = (faire: () => void) => { setFeuille(null); faire(); };

  // Une liste virtualisée, pas un <Screen> : elle nomme son espace elle-même (Progrès).
  const theme = spaceOfRoute("Journal");
  if (q.isLoading && !q.data) return <SpaceProvider space={theme}><View style={[styles.ecran, styles.marge]}><Skeleton rows={7} /></View></SpaceProvider>;
  if (q.error && !q.data) return <SpaceProvider space={theme}><View style={styles.ecran}><ErrorState error={q.error} onRetry={() => q.refetch()} /></View></SpaceProvider>;

  const vide = !source.length && !sport;
  return (
    <SpaceProvider space={theme}>
      <View style={styles.ecran}>
        <OfflineBanner />
        <SectionList
          sections={mois}
          keyExtractor={(l) => l.id}
          stickySectionHeadersEnabled
          initialNumToRender={14}
          windowSize={9}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.liste}
          refreshControl={<RefreshControl refreshing={q.isRefetching} onRefresh={() => q.refetch()} colors={[theme.accent]} progressBackgroundColor={colors.bg3} />}
          ListHeaderComponent={
            <View style={styles.entete}>
              {recherche !== null && !vide ? (
                <View style={styles.recherche} testID="rangee-filtres">
                  <View style={styles.champ}><SearchField label={t("progres.chercher")} value={recherche} onChangeText={setRecherche} autoFocus testID="seances-recherche" /></View>
                  <IconButton icon="close" label={t("progres.fermerRecherche")} onPress={() => setRecherche(null)} testID="seances-fermer-recherche" />
                </View>
              ) : vide && !tab ? null : (
                <RangeeFiltres actions={
                  <>
                    {vide ? null : <IconButton icon="search" label={t("progres.chercher")} onPress={() => setRecherche("")} testID="seances-chercher" />}
                    {vide ? null : <IconButton icon="calendar" label={t("progres.calendrier")} onPress={() => setFeuille("calendrier")} testID="seances-calendrier" />}
                    {/* Même sans séance : les archives et les parcours s'ouvrent d'ici. */}
                    {tab ? <IconButton icon="more" label={t("progres.menu")} onPress={() => setFeuille("menu")} testID="seances-menu" /> : null}
                  </>
                }>
                  {vide ? null : <EtiquetteSport sports={sports} sport={sport} onChange={changer} />}
                </RangeeFiltres>
              )}
              <View style={styles.notes}>
                {/* V1.6.6 : ce que ce téléphone a de l'historique ; une copie partielle ne se lit jamais comme complète. */}
                {archived ? null : <CoverageNote coverage={q.coverage} loading={q.isFetching} />}
                <AdBanner placement="journal" />
              </View>
            </View>
          }
          renderSectionHeader={({ section }) => (
            <View style={styles.mois}>
              <Txt as="section" style={styles.nomMois}>{section.title}</Txt>
              <Txt as="secondary">{[t("common.sessions", { count: section.data.length }), section.minutes ? Format.duration(section.minutes) : ""].filter(Boolean).join(", ")}</Txt>
            </View>
          )}
          renderItem={({ item, index, section }) => <Rangee log={item} record={records.has(item.id)} lien={matchBadge(item.id, rangsLiens)} last={index === section.data.length - 1} onOpen={ouvrir} />}
          ListEmptyComponent={
            <View style={styles.vide}>
              <Txt testID="seances-vide">{recherche && source.length ? (sport ? t("progres.aucunResultatSport", { sport: deSport(sport) }) : t("progres.aucunResultat")) : archived ? t("progres.sansArchives") : sport ? t("progres.sansSeancesSport", { sport: deSport(sport) }) : weekStart != null ? t("progres.sansSeance") : q.archived.length ? t("progres.toutArchive") : t("progres.sansSeances")}</Txt>
              {archived || (weekStart != null && !sport) || (recherche && !sport) ? null : sport
                ? <Button kind="secondary" label={t("progres.tousSports")} onPress={() => changer(null)} testID="seances-tous" />
                : q.archived.length ? <Button kind="secondary" label={t("progres.voirArchives")} onPress={() => navigation.navigate("Journal", { archived: true })} testID="seances-archives" />
                : <Button session icon="plus" label={t("progres.noter")} onPress={() => navigation.navigate("NewSession")} testID="seances-noter" />}
            </View>
          }
          ListFooterComponent={weekStart != null ? <View style={styles.pied}><Button kind="text" label={t("progres.toutesLesSeances")} onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions" } })} /></View> : null}
        />
        <Calendrier visible={feuille === "calendrier"} onClose={() => setFeuille(null)} logs={visibles} onOpen={ouvrir} />
        <LocalSheet visible={feuille === "menu"} onClose={() => setFeuille(null)} title={t("common.tab.sessions")}>
          <ListRow title={t("progres.archives")} note={t("common.sessions", { count: q.archived.length })} onPress={() => aller(() => navigation.navigate("Journal", { archived: true }))} testID="journal-archives" />
          <ListRow title={t("progres.parcours")} onPress={() => aller(() => navigation.navigate("Routes"))} last testID="journal-routes" />
        </LocalSheet>
      </View>
    </SpaceProvider>
  );
}

function compter(logs: TrainingLog[]) {
  const n = new Map<string, number>();
  for (const l of logs) n.set(l.sport, (n.get(l.sport) || 0) + 1);
  return [...n.entries()].sort((a, b) => b[1] - a[1]).map(([sport, seances]) => ({ sport, seances }));
}

/** Une séance : son sport, son jour, sa mesure. Ce qui attend la personne (envoi, import à confirmer) se dit dessous. */
const Rangee = memo(function Rangee({ log, record, lien, last, onOpen }: { log: TrainingLog; record: boolean; lien: MatchBadge | null; last: boolean; onOpen: (id: string) => void }) {
  const m = mesureSeance(log);
  const envoi = log.syncStatus && log.syncStatus !== "confirmed" ? describeSync({ log, item: { status: log.syncStatus === "error" ? "error" : "pending", attempts: log.syncAttempts, reason: log.syncReason, code: log.syncCode } }).short : "";
  const alerte = [envoi, lien?.kind === "review" ? lien.label : ""].filter(Boolean).join(", ");
  return (
    <ListRow
      visual={<Sport icon={Sports.iconOf(log.sport)} family={Sports.familyOf(log.sport)} />}
      title={Sports.label(log.sport)} mark={record ? { icon: "trophy", label: t("progres.record") } : undefined}
      detail={[jourSeance(log.date), m.duree, lien && lien.kind !== "review" ? lien.label : ""].filter(Boolean).join(", ")}
      alert={alerte || undefined} value={m.valeur} under={m.sous} chevron={false} onPress={() => onOpen(log.id)} last={last} testID={`seance-${log.id}`}
    />
  );
});

const styles = StyleSheet.create({
  ecran: { flex: 1, backgroundColor: colors.bg },
  marge: { paddingHorizontal: layout.margin },
  liste: { paddingHorizontal: layout.margin, paddingBottom: 48, width: "100%", maxWidth: 720, alignSelf: "center" },
  entete: { marginHorizontal: -layout.margin },
  recherche: { flexDirection: "row", alignItems: "center", paddingLeft: layout.margin, paddingRight: 8 },
  champ: { flex: 1 },
  notes: { gap: 12, paddingTop: 8, paddingHorizontal: layout.margin },
  mois: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 12, paddingTop: 16, paddingBottom: 4, backgroundColor: colors.bg },
  nomMois: { flexGrow: 1 },
  vide: { gap: 16, paddingTop: 8 },
  pied: { alignItems: "flex-start", paddingTop: 8 },
});
