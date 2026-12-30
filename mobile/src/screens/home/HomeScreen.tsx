/* L'Accueil (L4 : ACC-01 à ACC-21, F39), de haut en bas : la semaine en un chiffre et ses sept jours, la dernière séance racontée avec son image, une
   seule proposition pour aujourd'hui, un objectif, la mission de l'aventure, une séance d'avant, un ami. Le même ordre et les mêmes règles que
   le site (js/app/accueil.js, core/planning.ts). */
import { useQuery } from "@tanstack/react-query";
import { Children, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { AdBanner } from "../../components/AdBanner";
import { LigneConvalescence } from "../../components/Convalescence";
import { ImageDepart } from "../../components/ImageSeance";
import { Publication, useLargeur } from "../../components/Publication";
import { Screen } from "../../components/Screen";
import { Progress, Sports } from "../../core";
import { Accueil, Prevision } from "../../core/planning";
import { Reponses } from "../../core/reponses";
import { useAuth } from "../../data/auth";
import { placeCoach, useCoachMemory } from "../../data/coachMemory";
import { useConvalescence } from "../../data/convalescence";
import { useDrafts } from "../../data/drafts";
import { useAdventure, useGoals, useLogs, usePrefs, useProfile } from "../../data/hooks";
import { useLiveFlag, useSavedLive } from "../../data/live";
import { useSteps } from "../../data/steps";
import { t, useLocale } from "../../i18n";
import { useCadrer } from "../../lib/cadrer";
import { useAfterPaint } from "../../lib/deferred";
import { phraseSeance } from "../../lib/detailSeance";
import { useOnline } from "../../lib/network";
import { resultSuccess } from "../../lib/result";
import { useGpsRecording } from "../../lib/useGpsRecording";
import { usePremieres } from "../../lib/premiereSemaine";
import { todayKey, useWeekPlan } from "../../lib/weekPlan";
import { colors, layout } from "../../theme/tokens";
import { useCoachLearning } from "../community/coachPlaces";
import { cadenceQuery } from "../community/reads";
import { enPanne, Panne } from "../../ui/Panne";
import { Skeleton } from "../../ui/Skeleton";
import { Aujourdhui } from "./Aujourdhui";
import { PremiereSemaine, useCompteLu, useSuite } from "./PremiereSemaine";
import { RangeeJeu } from "./RangeeJeu";
import { RangeeMontre } from "./RangeeMontre";
import { SeptJours, Tete } from "./Semaine";
import { Dernieres, RangeeAmi, RangeeAventure, RangeeCompte, RangeeEcho, RangeeObjectif, RangeesCoach, RangeesMessages } from "./Suite";
import { VerificationBanner } from "./VerificationBanner";

/** Ce qui attend sur ce téléphone : une sortie, une séance en direct, un brouillon qui contient vraiment quelque chose. */
function useAttente() {
  const drafts = useDrafts(), avecDirect = useLiveFlag(), direct = useSavedLive(), rec = useGpsRecording()?.rec ?? null, brouillon = drafts.stored?.draft;
  return {
    sortie: rec && Sports.conf(rec.sport) ? { sport: rec.sport, status: rec.status } : null,
    direct: avecDirect && direct && Sports.conf(direct.sport) ? { sport: direct.sport, statut: direct.status } : null,
    brouillon: brouillon && Sports.conf(brouillon.sport) && Progress.draftHasContent(brouillon, drafts.timer) ? { sport: brouillon.sport } : null,
  };
}

/** Deux parties se séparent par une bande, d'un bord à l'autre ; une partie vide n'en laisse pas. */
const Partie = ({ children }: { children: ReactNode }) => (Children.toArray(children).length ? <View style={styles.partie}>{children}</View> : null);

export function HomeScreen() {
  useLocale();
  const navigation = useNavigation(), largeur = useLargeur();
  const { isDiscovery: visiteur, owner } = useAuth();
  const q = useLogs(), objectifs = useGoals(), prefs = usePrefs(), aventure = useAdventure(), profil = useProfile();
  const online = useOnline();
  // Convalescence (lot K) : seulement ce qui est fait. Ni objectif, ni séance prévue, ni question ; une séance commencée reste à finir.
  const calme = Boolean(useConvalescence().depuis);
  // L'ouverture de l'Accueil relit les pas du jour (data/steps.ts). Ils se lisent dans Statistiques.
  const pas = useSteps();
  const { active } = q, jour = todayKey(), plan = useWeekPlan();
  const { sortie, direct, brouillon } = useAttente();
  // L'heure vraie, relue quand le carnet ou le jour change : lue à midi, une séance de ce soir ne compterait que demain.
  const maintenant = useMemo(() => new Date(), [active, jour]); // eslint-disable-line react-hooks/exhaustive-deps
  const siennes = useMemo(() => active.slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), [active]);
  const semaine = useMemo(() => {
    const s = Prevision.semaine(plan, active, { today: jour, zone: null });
    return calme ? { ...s, prevues: 0, jours: s.jours.map((j) => ({ ...j, prevues: [] })) } : s;
  }, [plan, active, jour, calme]);
  // Un 3 écrit par une ancienne version attend deux semaines sur un compte tout neuf ; un choix se montre tout de suite.
  const { reponses } = usePremieres(owner ?? ""), choisie = prefs.weeklyGoalSessions !== null && (prefs.weeklyGoalSessions !== 3 || reponses?.choisie === true);
  const tete = useMemo(() => Accueil.tete(active, { cible: calme ? null : prefs.weeklyGoalSessions, choisie, pauses: prefs.cadencePauses, now: maintenant }), [active, prefs.weeklyGoalSessions, choisie, prefs.cadencePauses, maintenant, calme]);
  const habitude = useMemo(() => (active.length && !calme ? Accueil.comparaison(active, { now: maintenant }) : null), [active, maintenant, calme]);
  // Les séances d'un coach qui n'ont pas de ligne au planning, comme sur le Planning (data/coachMemory.ts).
  const memoire = useCoachMemory(owner ?? ""), duCoach = useMemo(() => (calme ? new Map() as ReturnType<typeof placeCoach>["alone"] : placeCoach(memoire, semaine.jours, prefs.schedule, jour).alone), [memoire, semaine, prefs.schedule, jour, calme]);
  const ceJour = (duCoach.get(jour) ?? []).filter((s) => s.state === "accepted").map((s) => ({ titre: s.title, sport: s.sport, coach: s.coach }));
  const possible = Accueil.aujourdhui({ logs: active, semaine, sortie, direct, brouillon, coach: ceJour }), propose = calme && possible?.etat !== "reprendre" ? null : possible;
  const objectif = useMemo(() => Accueil.prochainObjectif(objectifs.data ?? [], active, { now: maintenant }), [objectifs.data, active, maintenant]);
  const premier = siennes.length === 1;
  // Un ami se lit après le premier affichage : l'Accueil s'ouvre avec ce que le téléphone sait déjà.
  const apres = useAfterPaint(() => true, []) ?? false;
  // Une semaine tenue donne des crédits à prendre : ils s'annoncent dans la cloche (data/inbox.ts), l'Accueil ne fait que les demander.
  useQuery({ ...cadenceQuery(owner ?? ""), enabled: Boolean(owner) && !visiteur && apres });
  // Le coaching aussi : un téléphone neuf apprend une fois s'il y a un suivi, puis une lecture dit qui a écrit (F3).
  useCoachLearning(apres && !visiteur);
  const attend = q.isLoading && !q.data, panne = enPanne(q);
  const [posee, setPosee] = useState(""), compteLu = useCompteLu();
  const { suite: question, repondre } = useSuite({ logs: active, propose, premier, posee, today: jour, pret: !attend && !panne && compteLu }), premiere = calme ? null : question;

  const relire = () => {
    void q.refetch(); void profil.refetch(); void aventure.refetch(); void objectifs.refetch();
    if (pas.connected) pas.refresh(false).catch(() => {});
  };
  const suite = [
    objectif && !panne && !calme ? <RangeeObjectif key="objectif" objectif={objectif.objectif} etat={objectif.etat} seul={premier} /> : null,
    // F23, F24, F25 : le personnage, les trouvailles ou le hameau, celui dont la suite est la plus proche. Les autres sont dans l'Aventure.
    panne || !siennes.length ? null : <RangeeJeu key="jeu" jour={jour} />,
    // Une question à la fois : la mission parle aussi de la prochaine séance, elle revient après la réponse.
    premiere && premiere.quoi !== "posee" ? null : <RangeeAventure key="aventure" />,
  ];
  // La phrase de son détail : un record battu, sinon ce qu'elle vaut face aux séances semblables. Rien quand il n'y a rien de vrai à dire.
  const recente = siennes[0], dite = useMemo(() => {
    if (!recente) return null;
    const reussie = resultSuccess(recente, { logs: active, now: maintenant });
    return reussie?.kind === "record" ? reussie.sentence : phraseSeance(Reponses.seance(recente, active), recente, maintenant);
  }, [recente, active, maintenant]);
  const derniere = recente, bloc = premiere ? <PremiereSemaine suite={premiere} logs={active} repondre={repondre} onPosee={setPosee} /> : (panne && propose?.etat === "premiere") || !propose ? null : <Aujourdhui propose={propose} />;
  // Une séance prévue ou commencée passe avant l'image ; « Refaire », une question ou rien viennent après elle.
  const attendue = !premiere && Boolean(propose) && !["refaire", "premiere"].includes(propose!.etat);
  // Au téléphone, la barre ne coupe pas la rangée qui suit l'image.
  const { ref: rangees, moins } = useCadrer(attend || !derniere ? "" : [derniere.id, attendue, Boolean(bloc), Boolean(objectif)].join(), objectif ? 82 : undefined);
  const image = panne ? null : derniere ? <Publication log={derniere} phrase={dite} owner={owner ?? ""} lire={apres} moins={moins} onOuvrir={(id) => navigation.navigate("SessionDetail", { id })} /> : <View style={styles.depart}><ImageDepart width={largeur} /></View>;
  return (
    <Screen tab padded={false} refreshing={q.isRefetching} onRefresh={relire}>
      <View style={styles.corps}>
        <VerificationBanner />
        <LigneConvalescence />
        {attend ? <View style={styles.attente}><Skeleton rows={4} /></View> : (
          <>
            {/* Sans le carnet, on sait ce qui est prévu, pas ce qui a été fait : aucun nombre, et rien de ce qu'on dit à un compte neuf. */}
            {panne ? <Panne q={q} phrase={t("accueil.panne")} /> : siennes.length || semaine.prevues || duCoach.size || ["cible", "pause"].includes(tete.etat) ? <View style={styles.semaine}>
              <Tete tete={tete} habitude={habitude} premier={premier} />
              {siennes.length || semaine.prevues || duCoach.size ? <SeptJours semaine={semaine} coach={duCoach} /> : null}
            </View> : null}
            {attendue ? bloc : null}
            {image && derniere ? <Partie>{image}</Partie> : image}
            {bloc && !attendue ? derniere ? <Partie>{bloc}</Partie> : bloc : null}
            <RangeesCoach seances={propose?.etat === "coach" ? ceJour.slice(1) : ceJour} />
            {visiteur ? null : <RangeesMessages lire={apres} />}
            {panne ? null : <RangeeMontre logs={active} />}
            <View style={siennes.length ? styles.partie : undefined}><View ref={rangees} collapsable={false}>{suite}</View></View>
            <Dernieres logs={siennes.slice(1)} />
            <RangeeEcho logs={active} jour={jour} />
            {visiteur ? (siennes.length ? <RangeeCompte /> : null) : <RangeeAmi lire={apres && online} />}
            <AdBanner placement="hq" />
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  corps: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 16 },
  semaine: { gap: 12 },
  partie: { marginHorizontal: -layout.margin, paddingHorizontal: layout.margin, borderTopWidth: 8, borderTopColor: colors.bg2, paddingTop: 12 },
  depart: { marginHorizontal: -layout.margin },
  attente: { paddingTop: 160 },
});
