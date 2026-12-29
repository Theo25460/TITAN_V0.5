/* La page d'une séance (L3, PRO-16 à PRO-23, F39) : sa carte en grand, ou le dessin de ses mesures ; le nom, la note, six mesures au plus, une
   phrase ou rien, le relief et le cardio, le découpage, « Refaire ». Corriger, archiver, les sources et l'assistance sont dans le menu. Rien ne parle de serveur, de règle ni d'identifiant. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { completedNotes } from "../../lib/complete";
import { ChangesCard, useChanges } from "../../components/ChangesCard";
import { Icon, type IconName } from "../../components/Icon";
import { MatchCard, useMatches } from "../../components/MatchCard";
import { Tap } from "../../components/Pressable";
import { RouteTrace } from "../../components/RouteTrace";
import { ErrorState } from "../../components/States";
import { SyncCard, useSyncView } from "../../components/SyncCard";
import { useToast } from "../../components/Toast";
import { Format, Progression, Sports, Training } from "../../core";
import { Reponses } from "../../core/reponses";
import { sessionStory } from "../../core/shareStory";
import type { TrainingLog } from "../../core/types";
import { momentShare } from "../../data/api";
import { useAuth, useOwner } from "../../data/auth";
import { useServerFlag } from "../../data/flags";
import { useLogs, useProfile, useUpdateSession } from "../../data/hooks";
import { useModeles, useStructure } from "../../data/modeles";
import { partagerAvecTrace, TRACES_AMIS_FLAG, type ChoixTrace } from "../../data/tracesAmis";
import { formatDate, t, useLocale } from "../../i18n";
import { exercices, kilometres, lieuEscalade, mesuresDetail, partiesSeance, phraseSeance, type Exercice } from "../../lib/detailSeance";
import { errorMessage } from "../../lib/errors";
import { mesureSeance } from "../../lib/ligneSeance";
import { useOnline } from "../../lib/network";
import { jourLong } from "../../lib/progresPhrases";
import { ecrireMarque, gainDit, nomMarque, recordsSeance } from "../../lib/recordPhrases";
import { modeleDe, nomPartie, nomSeance } from "../../lib/structure";
import { isOld, resultXp } from "../../lib/result";
import { CarteApercu, useSuite } from "../../components/CarteApercu";
import { ImageSeance, useDessin } from "../../components/ImageSeance";
import { LARGEUR_MAX, useLargeur } from "../../components/Publication";
import { ReliefSeance } from "../../components/ReliefSeance";
import { BoutonSurvol, Survol } from "../../components/Survol";
import { suiteDe } from "../../lib/carte";
import { montees, pointsRelief } from "../../lib/relief";
import { useCarte } from "../../data/carte";
import { sessionRoute } from "../../lib/storyRoute";
import type { RootParams } from "../../navigation/types";
import { SpaceProvider } from "../../theme/space";
import { colors, layout, radius } from "../../theme/tokens";
import { BackButton, Button, IconButton } from "../../ui/Button";
import { Kilometres } from "../../ui/Charts";
import { ListRow, Section, Sport, Table } from "../../ui/Rows";
import { LocalSheet } from "../../ui/Sheet";
import { Skeleton } from "../../ui/Skeleton";
import { Figure, Txt } from "../../ui/Txt";
import { GarderModele } from "../modeles/GarderModele";
import { CoachFeedbackList } from "../community/CoachFeedback";
import { ChoixPartage, titrePartage } from "./ChoixPartage";
import { routeKey } from "./RoutesScreen";

type Props = NativeStackScreenProps<RootParams, "SessionDetail">;
/** Ce qui se lit d'un coup d'œil ; au-delà, la liste entière est derrière un bouton. */
const KM_VISIBLES = 12;
const majuscule = (s: string) => s.charAt(0).toLocaleUpperCase() + s.slice(1);

export function SessionDetailScreen(props: Props) {
  useLocale();
  const { navigation, route } = props;
  const q = useLogs();
  const online = useOnline();
  const { logs, archived } = q;
  // A record of one part of a session (N2) opens the whole session.
  const id = route.params.id.replace(/#\d+$/, ""), log = [...logs, ...archived].find((l) => l.id === id || l.client_event_id === id);
  if (log) return <Fiche {...props} log={log} logs={logs} />;
  /* Un lien vers une séance que ce téléphone n'a pas encore : elle n'est « introuvable » qu'une fois toutes les séances lues. */
  const partial = q.coverage?.complete === false;
  const panne = (q.data === undefined && q.isError) || (partial && !q.isFetching);
  return (
    <Cadre navigation={navigation}>
      <View style={styles.colonne}>
        {panne ? <ErrorState error={q.error} title={online ? t("session.detail.unavailable") : t("session.detail.offlineCheck")} onRetry={() => void q.refetch()} />
          : q.data === undefined || partial ? <View accessible accessibilityLabel={t("session.detail.loading")}><Skeleton rows={6} /></View>
          : (
            <View style={{ gap: 12, alignItems: "flex-start" }}>
              <Txt as="screen" accessibilityRole="header">{t("session.detail.notFound")}</Txt>
              <Txt>{t("session.detail.notFoundText")}</Txt>
              <Button label={t("session.detail.openJournal")} onPress={() => navigation.navigate("Tabs", { screen: "Progress", params: { tab: "sessions" } })} />
              <Button kind="text" label={t("session.detail.seeArchives")} onPress={() => navigation.replace("Journal", { archived: true })} testID="detail-missing-archives" />
            </View>
          )}
      </View>
    </Cadre>
  );
}

/** Le haut de la page : le retour, puis les actions. Sur un tracé, les boutons flottent dessus. */
function Cadre({ navigation, actions, dessus = false, children }: { navigation: Props["navigation"]; actions?: ReactNode; dessus?: boolean; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const rond = (x: ReactNode) => <View style={dessus ? styles.rond : undefined}>{x}</View>;
  return (
    <SpaceProvider space="progres">
      <View style={styles.page}>
        <View pointerEvents="box-none" style={[styles.barre, { paddingTop: insets.top + 4 }, dessus && styles.dessus]}>
          {rond(<BackButton onPress={() => (navigation.canGoBack() ? navigation.goBack() : navigation.navigate("Tabs", { screen: "Progress" }))} testID="detail-retour" />)}
          <View style={styles.actions}>{actions}</View>
        </View>
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: insets.bottom + layout.section }}>{children}</ScrollView>
      </View>
    </SpaceProvider>
  );
}

type Feuille = "menu" | "partager" | "km" | "comparables" | "modifications" | "sources" | null;

function Fiche({ navigation, log, logs }: Props & { log: TrainingLog; logs: TrainingLog[] }) {
  const langue = useLocale();
  const update = useUpdateSession();
  const online = useOnline();
  const owner = useOwner();
  const { isDiscovery } = useAuth();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const { height, width, fontScale } = useWindowDimensions(), largeur = useLargeur();
  const username = useProfile().data?.username ?? null;
  const envoi = useSyncView(log).view.state;
  const sources = useMatches(log), modifications = useChanges(log);
  const [feuille, setFeuille] = useState<Feuille>(null);

  const d = log.details ?? {}, confirmed = log.syncStatus === "confirmed", archivee = Boolean(log.archived_at);
  const eventId = log.client_event_id ?? null;
  const trace = useQuery({ queryKey: [...routeKey(owner), "event", eventId], queryFn: () => sessionRoute(owner, eventId), enabled: !!eventId, staleTime: 60_000 });
  const track = trace.data?.track ?? null, parcours = trace.data?.id ?? null;
  const avecCarte = useCarte(), suite = useSuite(avecCarte, trace.data), hautTrace = insets.top + Math.max(200, Math.min(400, Math.round(height * 0.4))), ouvrir = parcours ? () => navigation.navigate("Route", { id: parcours }) : undefined;
  // Une séance qui annonce une trace lui garde sa place pendant la lecture.
  const dessine = !!track || (trace.isLoading && Boolean(d.gpxStats || (d as { gps?: unknown }).gps));

  const { grille, autres } = useMemo(() => mesuresDetail(log), [log, langue]);
  const records = useMemo(() => (confirmed && !archivee ? recordsSeance(logs, log) : []), [confirmed, archivee, logs, log]);
  const phrase = useMemo(() => (archivee ? null : phraseSeance(Reponses.seance(log, logs), log)), [archivee, log, logs, langue]);
  const comparables = useMemo(() => (archivee ? [] : Progression.comparables(log, logs)?.retained ?? []), [archivee, log, logs]);
  const km = useMemo(() => kilometres(log, track), [log, track, langue]);
  const lue = useMemo(() => suite ?? (trace.data ? suiteDe(trace.data.doc, trace.data.track) : null), [suite, trace.data]), points = useMemo(() => pointsRelief(log, lue), [log, lue]);
  const monte = useMemo(() => montees(points, km.length)?.map((n) => t("progres.fiche.monte", { n })) ?? null, [points, km, langue]);
  const dessin = useDessin(log, largeur, { track });
  const [survol, setSurvol] = useState(false);
  const parties = useMemo(() => partiesSeance(log), [log, langue]), series = useMemo(() => (parties ? [] : exercices(log)), [parties, log, langue]);
  const structureOuverte = useStructure(), modele = useModeles()?.templates.find((m) => m.id === d.structure?.from);
  const lieu = lieuEscalade(log), famille = Sports.familyOf(log.sport);

  /* Archiver et restaurer se défont : l'action se fait tout de suite, « Annuler » est dans le message (V12-17). */
  async function archiver() {
    setFeuille(null);
    try {
      const row = await update.mutateAsync({ log, patch: { archived: !archivee } });
      toast({
        kind: "ok",
        title: archivee ? t("session.detail.restored") : t("session.detail.archived"),
        message: archivee ? t("session.detail.restoredText") : t("session.detail.archivedText"),
        action: archivee ? undefined : {
          label: t("common.cancel"),
          onPress: () => update.mutateAsync({ log: row, patch: { archived: false } })
            .then(() => toast({ kind: "ok", title: t("session.detail.restored") }))
            .catch((e) => toast({ kind: "err", title: t("session.detail.restoreFailed"), message: errorMessage(e) })),
        },
      });
      if (!archivee) navigation.goBack();
    } catch (e) {
      toast({ kind: "err", title: t("session.detail.updateFailed"), message: errorMessage(e) });
    }
  }

  const aller = (vers: () => void) => () => { setFeuille(null); vers(); };
  const liee = !online ? t("progres.fiche.connexion") : undefined;
  const menu: { id: string; icon: IconName; titre: string; detail?: string; note?: string; faire?: () => void }[] = [
    ...(confirmed ? [{ id: "corriger", icon: "edit" as const, titre: t("session.detail.correct"), detail: liee, faire: online ? aller(() => navigation.navigate("SessionEdit", { id: log.id })) : undefined }] : []),
    ...(parcours ? [{ id: "parcours", icon: "route" as const, titre: t("progres.fiche.voirParcours"), faire: aller(() => navigation.navigate("Route", { id: parcours })) }] : []),
    ...(comparables.length ? [{ id: "comparables", icon: "chart" as const, titre: t("progres.fiche.comparables"), note: String(comparables.length), faire: () => setFeuille("comparables") }] : []),
    ...(sources.length ? [{ id: "sources", icon: "link" as const, titre: t("community.match.title"), faire: () => setFeuille("sources") }] : []),
    ...(modifications.length ? [{ id: "modifications", icon: "clock" as const, titre: t("common.changes.title"), faire: () => setFeuille("modifications") }] : []),
    ...(confirmed ? [{ id: "archiver", icon: archivee ? "restore" as const : "archive" as const, titre: archivee ? t("session.detail.restore") : t("session.detail.archive"), detail: liee, faire: online && !update.isPending ? () => void archiver() : undefined }] : []),
    { id: "anomalie", icon: "alert", titre: t("progres.fiche.anomalie"), faire: aller(() => navigation.navigate("Feedback", { seance: { id: eventId ?? log.id, sport: log.sport, date: log.date } })) },
  ];
  const partageable = !archivee && log.syncStatus !== "error" && envoi !== "refused";
  const image = () => navigation.navigate("ShareStory", { kind: "session", input: sessionStory(log, { logs, name: username }) });
  /** Ses amis aussi, quand leur Fil sait montrer un tracé (F41) : la même règle qu'après la séance, trente jours au plus. */
  const auxAmis = useServerFlag(TRACES_AMIS_FLAG) && online && confirmed && !isDiscovery && !isOld(log);
  const partager = () => (auxAmis ? setFeuille("partager") : image());
  async function envoyer(trace: ChoixTrace | null) {
    const mots = { title: titrePartage(log), detail: null, sport: log.sport, logId: log.id };
    await (trace ? partagerAvecTrace(owner, trace, mots) : momentShare({ kind: "session", ...mots, visibility: "friends" }));
    toast({ kind: "ok", title: t("session.result.shared") });
  }
  const rond = dessine ? styles.rond : undefined, longue = grille.some((m) => (m.valeur + m.unite).length > 11), colonnes = width / fontScale < 200 ? 1 : fontScale > 1.3 || width < 340 || longue ? 2 : 3;

  return (
    <Cadre navigation={navigation} dessus={dessine} actions={<>
      {partageable ? <View style={rond}><IconButton icon="share" label={t("session.detail.share")} onPress={partager} testID="detail-share" /></View> : null}
      <View style={rond}><IconButton icon="more" label={t("progres.menu")} onPress={() => setFeuille("menu")} testID="detail-menu" /></View>
    </>}>
      {suite ? (
        <View>
          <CarteApercu suite={suite} height={hautTrace} top={insets.top + 48} uni onOuvrir={ouvrir} />
          <BoutonSurvol suite={suite} onPress={() => setSurvol(true)} />
        </View>
      ) : dessine ? (
        <Tap testID="detail-trace" onPress={ouvrir} disabled={!parcours} accessibilityLabel={parcours ? t("progres.fiche.voirParcours") : t("entry.result.route")} style={{ alignItems: "stretch" }}>
          <RouteTrace track={track} height={hautTrace} top={insets.top + 48} />
        </Tap>
      ) : dessin ? <View style={styles.image} testID="detail-image"><ImageSeance dessin={dessin} width={largeur} /></View> : null}
      <View style={styles.colonne}>
        {dessine || dessin ? null : <View testID="detail-sport" style={{ marginBottom: 12 }}><Sport icon={Sports.iconOf(log.sport)} family={famille} framed /></View>}
        <View style={{ gap: 4 }} testID="detail-titre">
          <Txt as="screen" accessibilityRole="header">{nomSeance(log)}</Txt>
          <Txt as="secondary">{`${dateDite(Training.shown(log))}, ${Format.time(Training.shown(log))}`}</Txt>
          {lieu ? <Txt as="secondary">{lieu}</Txt> : null}
          {archivee ? <Txt as="secondary" color={colors.warn}>{t("progres.fiche.archivee")}</Txt> : null}
          <Xp log={log} confirmed={confirmed} refusee={envoi === "refused"} online={online} visiteur={isDiscovery} />
        </View>
        {d.note ? <View testID="detail-note" style={{ marginTop: 12 }}><Txt accessibilityLabel={`${t("progres.fiche.note")}, ${d.note}`}>{d.note}</Txt></View> : null}
        <View style={styles.grille} testID="detail-mesures">
          {grille.map((m) => (
            <View key={m.id} testID={`mesure-${m.id}`} accessible accessibilityLabel={[m.nom, m.unite ? `${m.valeur} ${m.unite}` : m.valeur, m.dit].filter(Boolean).join(", ")} style={{ width: `${100 / colonnes}%`, paddingRight: 8 }}>
              <Figure value={m.valeur} unit={m.unite || undefined} />
              <Txt as="secondary">{m.nom}</Txt>
            </View>
          ))}
        </View>
        {completedNotes(log).map((n) => <Txt key={n} as="secondary" testID="detail-origine">{n}</Txt>)}
        {!confirmed ? <View style={styles.bloc}><SyncCard log={log} onCorrect={(item) => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: item.payload.details.client_event_id!, replaces: item.key })} onRemoved={() => navigation.goBack()} onPending={() => navigation.navigate("Pending")} /></View> : null}
        {sources.some((s) => s.needs_review) ? <View style={styles.bloc}><ListRow visual={<Icon name="alert" size={24} color={colors.warn} />} title={t("progres.fiche.aVerifier")} last onPress={() => setFeuille("sources")} testID="detail-verifier" /></View> : null}
        {records.length ? (
          <View style={styles.bloc} testID="detail-records">
            {records.map((r, k) => (
              <ListRow key={r.id} visual={<Icon name="trophy" size={24} color={colors.am} />} title={nomMarque(r)} detail={gainDit(r, new Date()) || t("session.detail.firstMark")} value={ecrireMarque(r, r.valeur!)}
                last={k === records.length - 1} onPress={() => navigation.navigate("RecordPage", { sport: r.sport, id: r.id })} testID={`detail-record-${r.id}`} />
            ))}
          </View>
        ) : null}
        {phrase ? <Txt style={styles.bloc} testID="detail-phrase"><Txt as="row">{phrase.strong}</Txt>{phrase.rest}</Txt> : null}
        <ReliefSeance points={points} />
        {km.length ? (
          <View testID="detail-km">
            <Section title={t("live.sum.splits")}>
              <Kilometres rows={km.slice(0, KM_VISIBLES)} montees={monte} />
              {km.length > KM_VISIBLES ? <Button kind="text" style={styles.serre} label={t("progres.fiche.tousKm", { n: km.length })} onPress={() => setFeuille("km")} /> : null}
            </Section>
          </View>
        ) : null}
        {series.length ? <View testID="detail-series"><Series liste={series} /></View> : null}
        {parties ? (
          <View testID="detail-parties">
            {parties.map((p, k) => (
              <View key={k} testID={`detail-partie-${k}`}>
                {parties.length > 1 || p.prevu ? (
                  <Section title={parties.length > 1 ? nomPartie(p.sport) : undefined}>
                    {p.fait ? <Txt as="secondary">{p.fait}</Txt> : null}
                    {p.prevu ? <Txt as="secondary">{t("modeles.ditPrevu", { v: p.prevu })}</Txt> : null}
                  </Section>
                ) : null}
                <Series liste={p.blocs} />
              </View>
            ))}
          </View>
        ) : null}
        {autres.length ? <Section title={t("progres.autres")}><View>{autres.map((m, k) => <ListRow key={m.id} title={m.nom} note={m.valeur} last={k === autres.length - 1} testID={`autre-${m.id}`} />)}</View></Section> : null}
        {/* Le retour du coach sur cette séance ; rien si son drapeau est fermé ou s'il n'a rien écrit. */}
        {confirmed && /^[0-9a-f-]{36}$/i.test(log.id) ? <CoachFeedbackList owner={owner} online={online} sessionId={log.id} /> : null}
        <Button kind="secondary" style={[styles.serre, { marginTop: 20 }]} label={t("session.detail.redo")} onPress={() => navigation.navigate("SessionForm", { sport: log.sport, duplicateOf: log.id })} testID="detail-refaire" />
        {structureOuverte && modeleDe(log) ? <View style={styles.serre}><GarderModele structure={() => modeleDe(log)} titre={modele?.title} origine={modele?.id} /></View> : null}
      </View>

      {survol && suite ? <Survol suite={suite} sport={log.sport} nom={nomSeance(log)} onFermer={() => setSurvol(false)} /> : null}
      <ChoixPartage owner={owner} seance={auxAmis ? log.id : null} visible={feuille === "partager"} onClose={() => setFeuille(null)} onImage={aller(image)} onShare={envoyer} />
      <LocalSheet visible={feuille === "menu"} onClose={() => setFeuille(null)} title={t("progres.menu")}>
        {menu.map((m, k) => <ListRow key={m.id} visual={<Icon name={m.icon} size={24} color={m.faire ? colors.tx : colors.tx4} />} title={m.titre} detail={m.detail} note={m.note} chevron={false} last={k === menu.length - 1} onPress={m.faire} testID={`menu-${m.id}`} />)}
      </LocalSheet>
      <LocalSheet visible={feuille === "km"} onClose={() => setFeuille(null)} tall title={t("live.sum.splits")}><Kilometres rows={km} montees={monte} /></LocalSheet>
      <LocalSheet visible={feuille === "comparables"} onClose={() => setFeuille(null)} tall title={t("progres.fiche.comparables")}>
        {comparables.map((c, k) => { const m = mesureSeance(c.log); return <ListRow key={c.id} title={jourLong(Training.at(c.log))} detail={m.duree || undefined} value={m.valeur} under={m.sous} last={k === comparables.length - 1} onPress={aller(() => navigation.push("SessionDetail", { id: c.log.id }))} testID={`comparable-${k + 1}`} />; })}
      </LocalSheet>
      <LocalSheet visible={feuille === "sources"} onClose={() => setFeuille(null)} tall title={t("community.match.title")}><MatchCard log={log} logs={logs} onAsk={() => setFeuille(null)} /></LocalSheet>
      <LocalSheet visible={feuille === "modifications"} onClose={() => setFeuille(null)} tall title={t("common.changes.title")}><ChangesCard log={log} /></LocalSheet>
    </Cadre>
  );
}

/** Un exercice : son nom, ce qu'il a pesé, ses séries. */
const Series = ({ liste }: { liste: Exercice[] }) => liste.map((e, k) => (
  <Section key={k}>
    <View style={styles.exercice}><Txt as="row" style={{ flex: 1 }}>{e.nom}</Txt>{e.volume ? <Txt as="secondary">{e.volume}</Txt> : null}</View>
    {e.notes?.map((n) => <Txt key={n} as="secondary">{n}</Txt>)}
    {e.lignes.length ? <Table head={e.tete} rows={e.lignes} testID="serie" /> : null}
    {e.reste ? <Txt as="secondary" testID="serie-reste">{e.reste}</Txt> : null}
  </Section>
));

function dateDite(d: Date): string {
  const an = d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" as const };
  return majuscule(formatDate(d, { weekday: "long", day: "numeric", month: "long", ...an }));
}

/** « +886 XP », et rien d'autre : le montant gagné est celui du compte. Avant sa réponse, aucun « + » (PRO-22). */
function Xp({ log, confirmed, refusee, online, visiteur }: { log: TrainingLog; confirmed: boolean; refusee: boolean; online: boolean; visiteur: boolean }) {
  const d = log.details ?? {}, recu = d.serverReward as { reward_held?: boolean; held_xp?: number } | undefined, xp = Number(log.xp) || 0;
  let dit: string;
  if (refusee) return null;
  if (!confirmed) { const r = resultXp({ log, status: "pending", online, visitor: visiteur }); dit = r.state === "historical" ? r.title : [r.title, r.note].filter(Boolean).join(", "); }
  else if (d.historical) dit = t("entry.result.noXp");
  else if (recu?.reward_held) dit = Number(recu.held_xp) > 0 ? t("entry.result.held", { xp: Format.number(Number(recu.held_xp)) }) : t("entry.result.heldSession");
  else if (!xp) dit = t(d.dailyCapped || d.weeklyCapped ? "entry.result.capXp" : "entry.result.noXp");
  else dit = d.dailyCapped || d.weeklyCapped ? t("progres.fiche.plafond", { n: Format.number(xp) }) : `+${Format.number(xp)} XP`;
  return <Txt as="secondary" testID="detail-xp">{dit}</Txt>;
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.bg },
  barre: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 12, zIndex: 1 },
  dessus: { position: "absolute", top: 0, left: 0, right: 0 },
  actions: { flexDirection: "row", gap: 8 },
  rond: { borderRadius: radius.pill, backgroundColor: colors.bg },
  colonne: { width: "100%", maxWidth: 560, alignSelf: "center", paddingHorizontal: layout.margin, paddingTop: 20 },
  grille: { flexDirection: "row", flexWrap: "wrap", rowGap: 20, marginTop: 20 },
  bloc: { marginTop: 20 },
  exercice: { flexDirection: "row", alignItems: "baseline", gap: 12 },
  serre: { alignSelf: "flex-start" },
  image: { width: "100%", maxWidth: LARGEUR_MAX, alignSelf: "center", marginTop: 8 },
});
