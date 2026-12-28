/* L4, le Planning (PLA-01 à PLA-04, PLA-06, PLA-07, NAV-17) : la semaine en sept lignes, le mois en tableau, l'objectif et le programme en
   deux lignes. Un seul écran à la place des sept cartes d'avant ; ce que chaque geste écrit est décidé par le module commun. */
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useEffect, useMemo, useRef, useState } from "react";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { Screen } from "../../components/Screen";
import { BlockScenario, Format, HistoryWindow, Progress as Regles, TrainingBlock, WeekPlan, WeekReview } from "../../core";
import { Accueil, Prevision, Programmes, type Prevue } from "../../core/planning";
import { useGoals } from "../../data/hooks";
import { t, useLocale } from "../../i18n";
import { useDemarrer } from "../../lib/demarrer";
import { reste, valeur } from "../../lib/objectifPhrases";
import { jourLong, dateDe } from "../../lib/prevoir";
import type { RootParams } from "../../navigation/types";
import { feuille } from "../../theme/mode";
import { layout, colors, radius } from "../../theme/tokens";
import { Button, IconButton, TARGET } from "../../ui/Button";
import { ListRow } from "../../ui/Rows";
import { Attente, enPanne } from "../../ui/Panne";
import { LARGE, Txt } from "../../ui/Txt";
import { Bilan, ChoixDuLundi, type DemandeBilan } from "./Bilan";
import { useCoachNews, useCoachPlaces } from "../community/coachPlaces";
import { Page, Signe, Tete } from "./Commun";
import { usePlanning, useVuLundi } from "./donnees";
import { Deplacee, Prevoir, type DemandeDeplacee, type DemandePrevoir } from "./Prevoir";
import { Modeles } from "./Modeles";
import { RappelFeuille, type ARappeler } from "./RappelFeuille";
import { SeanceCoach, type DemandeCoach } from "./SeanceCoach";
import { compte, compteMois, Mois, nomMois, nomSemaine, SeptJours } from "./Semaine";

/** Vingt-cinq semaines de chaque côté : au-delà, la barre s'arrête. */
const LOIN = 25;
type Props = NativeStackScreenProps<RootParams, "Plan">;

export function PlanningScreen({ navigation, route }: Props) {
  useLocale();
  const plan = usePlanning(), { schedule, logs, active, today, zone, pauses, coverage, lire, options, pret, journal } = plan;
  const lecture = useGoals(), { data: buts } = lecture, depart = useDemarrer();
  const ceLundi = WeekPlan.weekOf(today), bornes = { min: WeekPlan.addDays(ceLundi, -7 * LOIN), max: WeekPlan.addDays(ceLundi, 7 * LOIN) };
  const borner = (k: string) => (k < bornes.min ? bornes.min : k > bornes.max ? bornes.max : k);
  // Vide : la semaine ou le mois d'aujourd'hui, même si minuit passe pendant que l'écran est ouvert.
  const [semaine, setSemaine] = useState(() => (route.params?.semaine ? borner(WeekPlan.weekOf(route.params.semaine)) : ""));
  const [enMois, setEnMois] = useState(false), [mois, setMois] = useState("");
  const [prevoir, setPrevoir] = useState<DemandePrevoir | null>(null), [deplacee, setDeplacee] = useState<DemandeDeplacee | null>(null), [bilan, setBilan] = useState<DemandeBilan | null>(null), [aRappeler, setARappeler] = useState<ARappeler | null>(null), [duneCoach, setDuneCoach] = useState<DemandeCoach | null>(null);
  const defile = useRef<ScrollView>(null), { vu, noter } = useVuLundi(today), { fontScale } = useWindowDimensions();

  const lundi = semaine || ceLundi, ici = lundi === ceLundi, cle = mois || today.slice(0, 7);
  const cette = useMemo(() => lire(ceLundi), [lire, ceLundi]), lue = useMemo(() => (ici ? cette : lire(lundi)), [ici, cette, lire, lundi]);
  const tableau = useMemo(() => (enMois ? Prevision.mois(schedule, active, { mois: cle, today, zone, pauses }) : null), [enMois, schedule, active, cle, today, zone, pauses]);
  const programme = useMemo(() => TrainingBlock.list(schedule, logs, options).filter((b) => b.state === "active" || b.state === "upcoming").sort((a, b) => a.start.localeCompare(b.start))[0] ?? null, [schedule, logs, options]);
  const enCours = useMemo(() => {
    const prevues = cette.s.jours.flatMap((j) => j.prevues);
    return (buts ?? []).filter((g) => !g.archived_at).map((g) => { const etat = Accueil.objectif(g, logs); return { objectif: g, etat, mene: Accueil.avecPrevues(g, etat, prevues, logs) }; }).filter((x) => x.etat.etat === "encours")
      .sort((a, b) => String(a.objectif.end_date).localeCompare(String(b.objectif.end_date)) || b.etat.part - a.etat.part);
  }, [buts, logs, cette]);
  // Où vont les séances du coach dans ce qui est montré (L8).
  const duCoach = useCoachNews(), placer = useCoachPlaces(plan), coachs = useMemo(() => placer(tableau ? tableau.semaines.flat() : lue.s.jours), [placer, tableau, lue]);
  const { vue, s } = lue, rien = ici && !s.prevues && !s.faites && !programme && !coachs.alone.size;
  // « Semaine dernière : 3 sur 4, 3 h 10 » : le lundi seulement, jusqu'à ce que la ligne soit ouverte.
  const derniere = useMemo(() => {
    if (vu || WeekPlan.dayIndex(today) !== 0) return null;
    const d = lire(WeekPlan.addDays(today, -7)).s;
    return { faites: d.faites, sur: d.prevues + d.enPlus, minutes: Math.round(d.jours.flatMap((j) => j.faites).reduce((n, x) => n + (Regles.minutesOf(x.log).minutes || 0), 0)) };
  }, [vu, today, lire]);

  /** Le premier jour libre à partir d'aujourd'hui : « + » le propose. */
  const jourLibre = () => {
    for (let i = 0; i < 14; i++) { const k = WeekPlan.addDays(today, i), j = lire(k).s.jours[WeekPlan.dayIndex(k)]!; if (!j.faites.length && !j.prevues.length) return k; }
    return today;
  };
  const ouvrir = route.params?.ouvrir;
  useEffect(() => {
    if (!ouvrir || !pret) return;
    // « Ma séance est prévue plus tard », sur le premier écran (R8) : demain, avec le sport s'il est déjà connu.
    setPrevoir(ouvrir === "demain" ? { jour: WeekPlan.addDays(today, 1), sport: route.params?.sport, modele: route.params?.modele } : { jour: jourLibre() });
    navigation.setParams({ ouvrir: undefined, sport: undefined, modele: undefined });
  }, [ouvrir, pret]); // eslint-disable-line react-hooks/exhaustive-deps

  const ouvrirPrevue = (p: Prevue) => {
    if (p.etat !== "manquee") return setPrevoir({ jour: p.jour, prevue: p });
    const parId = new Map(logs.map((l) => [WeekPlan.sessionId(l), l])), autres = lire(p.jour).vue.extra.map((e) => e.id).filter((x) => !p.candidats.includes(x));
    setDeplacee({ prevue: p, seances: [...p.candidats, ...autres].map((x) => parId.get(x)).filter((l) => l !== undefined).slice(0, 4) });
  };
  const allerA = (k: string) => { const suite = borner(WeekPlan.weekOf(k)); setSemaine(suite === ceLundi ? "" : suite); setEnMois(false); setMois(""); };
  const tourner = (sens: number) => {
    if (!enMois) return allerA(WeekPlan.addDays(lundi, 7 * sens));
    const m = dateDe(`${cle}-01`); m.setMonth(m.getMonth() + sens);
    const suite = Format.dateKey(m).slice(0, 7);
    setMois(suite === today.slice(0, 7) ? "" : suite);
  };
  const reprendre = async () => {
    // Une pause choisie au bilan du lundi s'annule avec son choix ; une autre se retire simplement.
    const choix = WeekReview.adjustments(schedule, { week: vue.week, today }).find((x) => x.action.kind === "pause");
    let suite: Parameters<typeof plan.ecrire>[0] = { cadencePauses: pauses.filter((k) => k !== vue.week) };
    if (choix) { try { const r = WeekReview.undo(schedule, pauses, { week: choix.week, today }); suite = { schedule: r.schedule, cadencePauses: r.pauses.filter((k) => k !== vue.week) }; } catch { /* la semaine du choix est finie : la pause se retire seule */ } }
    const faute = await plan.ecrire(suite, t("planning.bilan.enregistre"));
    if (faute) plan.message({ text: faute });
  };

  const seul = (x: string) => ({ vu: x, dit: x }), titre = enMois ? seul(nomMois(cle, today)) : nomSemaine(lundi), sous = enMois ? seul(tableau ? compteMois(tableau) : "") : compte(s), aujourdhui = enMois ? !mois : ici;
  const partielle = !HistoryWindow.covers(coverage, Date.parse(`${tableau ? tableau.semaines[0]![0]!.jour : lundi}T00:00:00`));
  // La ligne du lundi, la pause et ce qui a été choisi parlent d'une semaine : le mois d'aujourd'hui les garde, un autre mois non.
  const avecSemaine = !enMois || !mois;
  const suivi = !avecSemaine ? null : BlockScenario.followUp(schedule, logs, { ...options, week: lundi });
  const o = enCours[0], bas = enMois || lundi >= ceLundi, modeles = rien && !enMois ? Programmes.modeles({ logs, favoris: plan.favoris, schedule, today }) : [];
  // Plusieurs objectifs : la rangée du plus proche ouvre leur liste, et le dit au lecteur d'écran.
  const autres = enCours.length - 1, but = !o ? "" : o.mene ? t("planning.objectifMene", { count: o.mene.seances, valeur: valeur(o.etat.mesure, o.mene.valeur) }) : reste(o.etat);
  const retour = aujourdhui ? null : <Button kind="text" label={t("planning.retour")} onPress={() => { setSemaine(""); setMois(""); }} testID="planning-ici" />;
  const enLarge = fontScale > LARGE;
  const arrivent = partielle ? <Txt as="secondary" accessibilityLiveRegion="polite" testID="planning-partielle">{t(enMois ? "planning.partielleMois" : "planning.partielle")}</Txt> : null;
  return (
    <Page>
      <Tete titre={t("planning.titre")}>
        {pret ? <Button kind="secondary" label={t(enMois ? "planning.vueSemaine" : "planning.vueMois")} onPress={() => { setEnMois(!enMois); setSemaine(""); setMois(""); }} style={styles.vue} testID="planning-vue" /> : null}
        {pret ? <IconButton icon="plus" label={t("planning.prevoirSeance")} onPress={() => setPrevoir({ jour: jourLibre() })} testID="planning-ajouter" /> : null}
      </Tete>
      <Screen ref={defile} refreshing={journal.isRefetching} onRefresh={() => { void journal.refetch(); duCoach(); }} contentContainerStyle={{ paddingTop: 4 }}>
        {!pret ? <Attente q={journal} rows={7} phrase={t("accueil.panne")} /> : (
          <>
            {derniere?.faites && aujourdhui ? <ListRow title={t("planning.lundi", { fait: [derniere.sur > derniere.faites ? t("planning.sur", { n: derniere.faites, de: derniere.sur }) : t("planning.faites", { count: derniere.faites }), derniere.minutes ? Format.duration(derniere.minutes) : ""].filter(Boolean).join(", ") })} onPress={() => { setBilan({ semaine: WeekPlan.addDays(today, -7), nombres: derniere }); noter(); }} testID="planning-lundi" /> : null}
            <View style={styles.barre}>
              <View style={{ flex: 1 }}>
                <Txt as="section" beside={2 * TARGET + 12} accessibilityRole="header" accessibilityLiveRegion="polite" accessibilityLabel={titre.dit} testID="planning-titre">{titre.vu}</Txt>
                {sous.vu ? <Txt as="secondary" accessibilityLabel={sous.dit} testID="planning-compte">{sous.vu}</Txt> : null}
                {enLarge && retour ? <View style={{ alignSelf: "flex-start", marginLeft: -12 }}>{retour}</View> : null}
              </View>
              {enLarge ? null : retour}
              <View style={styles.fleches}>
                <IconButton icon="chevronLeft" label={t(enMois ? "planning.moisAvant" : "planning.avant")} disabled={!enMois && lundi <= bornes.min} onPress={() => tourner(-1)} testID="planning-avant" />
                <IconButton icon="chevron" label={t(enMois ? "planning.moisApres" : "planning.apres")} disabled={!enMois && lundi >= bornes.max} onPress={() => tourner(1)} testID="planning-apres" />
              </View>
            </View>
            {vue.paused && avecSemaine ? (
              <View style={[styles.pause, enLarge && { flexDirection: "column", alignItems: "flex-start" }]} testID="planning-pause">
                <Txt as="row" style={enLarge ? undefined : { flex: 1 }}>{t("planning.pause")}</Txt>
                {lundi >= ceLundi ? <Button kind="text" label={t("planning.reprendre")} disabled={plan.occupe} onPress={reprendre} testID="planning-reprendre" /> : null}
              </View>
            ) : null}
            {tableau ? <><Mois m={tableau} onSemaine={allerA} coachs={coachs} />{arrivent}</> : (
              <>
                <SeptJours s={s} vide={rien} coachs={coachs} gestes={{ ouvrirSeance: (id) => navigation.navigate("SessionDetail", { id }), ouvrirPrevue, demarrer: (p) => depart.demarrer(p), prevoir: (jour) => setPrevoir({ jour }), ouvrirCoach: (seance, prevue) => setDuneCoach({ seance, prevue }) }} />
                {arrivent}
                {rien ? <Button label={t("planning.prevoirSeance")} onPress={() => setPrevoir({ jour: jourLibre() })} style={{ marginTop: 8 }} testID="planning-prevoir" /> : null}
              </>
            )}
            <View style={styles.bas}>
              {!avecSemaine ? null : <ChoixDuLundi semaine={lundi} plan={plan} />}
              {suivi && !suivi.undone ? <ListRow visual={<Signe icone="chart" />} title={t("comparer.choisie", { nom: suivi.name })} detail={suivi.title} onPress={() => navigation.navigate("Comparaison", { id: suivi.id })} testID="planning-suivi" /> : null}
              {!bas ? null : (
                <>
                  {o ? <ListRow visual={<Signe icone="target" />} title={o.objectif.title} detail={but} accessibilityLabel={[o.objectif.title, but, autres ? t("planning.tousObjectifs", { count: autres }) : ""].filter(Boolean).join(", ")} onPress={() => navigation.navigate("Goals", autres ? undefined : { objectif: o.objectif.id })} testID="planning-objectif" /> : null}
                  {enPanne(lecture) ? <ListRow visual={<Signe icone="target" />} title={t("objectifs.panne")} detail={t("common.retry")} onPress={() => void lecture.refetch()} testID="planning-objectifs-panne" /> : null}
                  {programme ? <RangeeProgramme b={programme} last={enPanne(lecture)} onPress={() => navigation.navigate("Programme", { id: programme.id })} />
                    : modeles.length ? <Modeles liste={modeles} suite={!enPanne(lecture)} onChoisir={(modele) => navigation.navigate("ProgrammeNouveau", { modele })} /> : null}
                  {/* Puis de quoi créer. Sans la liste des objectifs, on propose d'abord de la relire. */}
                  {enPanne(lecture) ? null : <ListRow visual={<Signe icone="target" />} title={t("planning.nouvelObjectif")} last={Boolean(programme || modeles.length)} onPress={() => navigation.navigate("Goals", { nouveau: true })} testID="planning-nouvel-objectif" />}
                  {programme || modeles.length ? null : <ListRow visual={<Signe icone="route" />} title={t("planning.nouveauProgramme")} last onPress={() => navigation.navigate("ProgrammeNouveau", undefined)} testID="planning-nouveau-programme" />}
                </>
              )}
            </View>
          </>
        )}
      </Screen>
      <SeanceCoach demande={duneCoach} plan={plan} onClose={() => setDuneCoach(null)} onDemarrer={(p) => depart.demarrer(p)} onChanger={ouvrirPrevue} onRepondre={() => navigation.navigate("MyCoach")} />
      <Prevoir demande={prevoir} plan={plan} onClose={() => setPrevoir(null)} rappel={setARappeler} />
      <RappelFeuille seance={aRappeler} onClose={() => setARappeler(null)} />
      <Deplacee demande={deplacee} plan={plan} onClose={() => setDeplacee(null)} onReporter={(p) => setPrevoir({ jour: today, prevue: p })} />
      <Bilan demande={bilan} plan={plan} onClose={() => setBilan(null)} onVoir={() => allerA(WeekPlan.addDays(ceLundi, -7))} />
    </Page>
  );
}

function RangeeProgramme({ b, last, onPress }: { b: ReturnType<typeof TrainingBlock.list>[number]; last: boolean; onPress: () => void }) {
  const ici = b.state === "active" && b.currentIndex >= 0, n = ici ? (b.weeks[b.currentIndex]?.days ?? []).filter(Boolean).length : 0;
  return <ListRow visual={<Signe icone="route" />} title={ici ? t("planning.programme", { nom: b.title, n: b.currentIndex + 1, de: b.weeks.length }) : b.title} last={last} onPress={onPress} testID="planning-programme"
    detail={ici ? (n ? t("planning.programmeSeances", { count: n }) : undefined) : t("planning.programmeAvenir", { jour: jourLong(b.start) })} />;
}

const styles = feuille(() => ({
  vue: { minHeight: TARGET, paddingHorizontal: 14, paddingVertical: 4, marginRight: 4 },
  barre: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 56 },
  fleches: { flexDirection: "row", marginRight: -12 },
  pause: { flexDirection: "row", alignItems: "center", gap: 8, minHeight: 56, paddingLeft: 16, paddingRight: 4, paddingVertical: 4, borderRadius: radius.r2, backgroundColor: colors.bg2 },
  bas: { borderTopWidth: 1, borderTopColor: colors.line2, marginTop: layout.margin - 12 },
}));
