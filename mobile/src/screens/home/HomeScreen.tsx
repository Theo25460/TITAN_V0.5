/* L'Accueil (L4 : ACC-01 à ACC-21), de haut en bas : la semaine en un chiffre sur sa crête, les sept jours, une seule proposition pour
   aujourd'hui, un objectif, la mission de l'aventure, deux séances, un ami. Le même ordre et les mêmes règles que le site
   (js/app/accueil.js, core/planning.ts) ; le paysage du monde est peint derrière, par la barre du haut (Paysage.tsx). */
import { useQuery } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { StyleSheet, View, type Animated } from "react-native";
import { AdBanner } from "../../components/AdBanner";
import { Screen } from "../../components/Screen";
import { Progress, Sports } from "../../core";
import { Accueil, Prevision } from "../../core/planning";
import { useAuth } from "../../data/auth";
import { placeCoach, useCoachMemory } from "../../data/coachMemory";
import { useDrafts } from "../../data/drafts";
import { useAdventure, useGoals, useLogs, usePrefs, useProfile } from "../../data/hooks";
import { useLiveFlag, useSavedLive } from "../../data/live";
import { useSteps } from "../../data/steps";
import { t, useLocale } from "../../i18n";
import { useAfterPaint } from "../../lib/deferred";
import { useOnline } from "../../lib/network";
import { useGpsRecording } from "../../lib/useGpsRecording";
import { usePremieres } from "../../lib/premiereSemaine";
import { todayKey, useWeekPlan } from "../../lib/weekPlan";
import { layout } from "../../theme/tokens";
import { useCoachLearning } from "../community/coachPlaces";
import { cadenceQuery } from "../community/reads";
import { enPanne, Panne } from "../../ui/Panne";
import { Skeleton } from "../../ui/Skeleton";
import { Aujourdhui } from "./Aujourdhui";
import { PremiereSemaine, useCompteLu, useSuite } from "./PremiereSemaine";
import { RangeeMontre } from "./RangeeMontre";
import { RangeePersonnage } from "./RangeePersonnage";
import { Crete, SeptJours, Tete } from "./Semaine";
import { Dernieres, RangeeAmi, RangeeAventure, RangeeCompte, RangeeEcho, RangeeObjectif, RangeesCoach, RangeesMessages } from "./Suite";
import { VerificationBanner } from "./VerificationBanner";
import { RangeeHameau } from "../hameau/Rappels";

/** La crête ne pousse qu'une fois par ouverture de l'application. */
let dejaPoussee = false;

/** Ce qui attend sur ce téléphone : une sortie, une séance en direct, un brouillon qui contient vraiment quelque chose. */
function useAttente() {
  const drafts = useDrafts(), avecDirect = useLiveFlag(), direct = useSavedLive(), rec = useGpsRecording()?.rec ?? null, brouillon = drafts.stored?.draft;
  return {
    sortie: rec && Sports.conf(rec.sport) ? { sport: rec.sport, status: rec.status } : null,
    direct: avecDirect && direct && Sports.conf(direct.sport) ? { sport: direct.sport, statut: direct.status } : null,
    brouillon: brouillon && Sports.conf(brouillon.sport) && Progress.draftHasContent(brouillon, drafts.timer) ? { sport: brouillon.sport } : null,
  };
}

export function HomeScreen({ scroll }: { scroll?: Animated.Value }) {
  useLocale();
  const { isDiscovery: visiteur, owner } = useAuth();
  const q = useLogs(), objectifs = useGoals(), prefs = usePrefs(), aventure = useAdventure(), profil = useProfile();
  const online = useOnline();
  // L'ouverture de l'Accueil relit les pas du jour (data/steps.ts). Ils se lisent dans Statistiques.
  const pas = useSteps();
  const { active } = q, jour = todayKey(), plan = useWeekPlan();
  const { sortie, direct, brouillon } = useAttente();
  // L'heure vraie, relue quand le carnet ou le jour change : lue à midi, une séance de ce soir ne compterait que demain.
  const maintenant = useMemo(() => new Date(), [active, jour]); // eslint-disable-line react-hooks/exhaustive-deps
  const siennes = useMemo(() => active.slice().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)), [active]);
  const semaine = useMemo(() => Prevision.semaine(plan, active, { today: jour, zone: null }), [plan, active, jour]);
  // Un 3 écrit par une ancienne version attend deux semaines sur un compte tout neuf ; un choix se montre tout de suite.
  const { reponses } = usePremieres(owner ?? ""), choisie = prefs.weeklyGoalSessions !== null && (prefs.weeklyGoalSessions !== 3 || reponses?.choisie === true);
  const tete = useMemo(() => Accueil.tete(active, { cible: prefs.weeklyGoalSessions, choisie, pauses: prefs.cadencePauses, now: maintenant }), [active, prefs.weeklyGoalSessions, choisie, prefs.cadencePauses, maintenant]);
  const habitude = useMemo(() => (active.length ? Accueil.comparaison(active, { now: maintenant }) : null), [active, maintenant]);
  // Les séances d'un coach qui n'ont pas de ligne au planning, comme sur le Planning (data/coachMemory.ts).
  const memoire = useCoachMemory(owner ?? ""), duCoach = useMemo(() => placeCoach(memoire, semaine.jours, prefs.schedule, jour).alone, [memoire, semaine, prefs.schedule, jour]);
  const ceJour = (duCoach.get(jour) ?? []).filter((s) => s.state === "accepted").map((s) => ({ titre: s.title, sport: s.sport, coach: s.coach }));
  const propose = Accueil.aujourdhui({ logs: active, semaine, sortie, direct, brouillon, coach: ceJour });
  const objectif = useMemo(() => Accueil.prochainObjectif(objectifs.data ?? [], active, { now: maintenant }), [objectifs.data, active, maintenant]);
  const premier = siennes.length === 1;
  // Un ami se lit après le premier affichage : l'Accueil s'ouvre avec ce que le téléphone sait déjà.
  const apres = useAfterPaint(() => true, []) ?? false;
  // Une semaine tenue donne des crédits à prendre : ils s'annoncent dans la cloche (data/inbox.ts), l'Accueil ne fait que les demander.
  useQuery({ ...cadenceQuery(owner ?? ""), enabled: Boolean(owner) && !visiteur && apres });
  // Le coaching aussi : un téléphone neuf apprend une fois s'il y a un suivi, puis une lecture dit qui a écrit (F3).
  useCoachLearning(apres && !visiteur);
  const pousse = useRef(!dejaPoussee).current;
  const attend = q.isLoading && !q.data, panne = enPanne(q);
  if (siennes.length) dejaPoussee = true;
  const [posee, setPosee] = useState(""), compteLu = useCompteLu();
  const { suite: premiere, repondre } = useSuite({ logs: active, propose, premier, posee, today: jour, pret: !attend && !panne && compteLu });

  const relire = () => {
    void q.refetch(); void profil.refetch(); void aventure.refetch(); void objectifs.refetch();
    if (pas.connected) pas.refresh(false).catch(() => {});
  };
  const suite = [
    objectif && !panne ? <RangeeObjectif key="objectif" objectif={objectif.objectif} etat={objectif.etat} seul={premier} /> : null,
    // F23 : le personnage et ce qui vient ; une pièce pas encore regardée s'annonce ici.
    panne || !siennes.length ? null : <RangeePersonnage key="personnage" />,
    // Une question à la fois : la mission parle aussi de la prochaine séance, elle revient après la réponse.
    // F24 : ce qui a changé au hameau, ou ce qui vient.
    panne || !siennes.length ? null : <RangeeHameau key="hameau" />,
    premiere && premiere.quoi !== "posee" ? null : <RangeeAventure key="aventure" />,
  ];
  return (
    <Screen tab padded={false} scroll={scroll} refreshing={q.isRefetching} onRefresh={relire}>
      <View style={styles.corps}>
        <VerificationBanner />
        {attend ? <View style={styles.attente}><Skeleton rows={4} /></View> : (
          <>
            {/* Sans le carnet, on sait ce qui est prévu, pas ce qui a été fait : aucun nombre, et rien de ce qu'on dit à un compte neuf. */}
            {panne ? <Panne q={q} phrase={t("accueil.panne")} /> : <View style={styles.semaine}>
              <Tete tete={tete} habitude={habitude} premier={premier} />
              <Crete logs={active} maintenant={maintenant} pousse={pousse} />
              {siennes.length || semaine.prevues || duCoach.size ? <SeptJours semaine={semaine} coach={duCoach} /> : null}
            </View>}
            {premiere ? <PremiereSemaine suite={premiere} logs={active} repondre={repondre} onPosee={setPosee} /> : panne && propose?.etat === "premiere" ? null : <Aujourdhui propose={propose} />}
            <RangeesCoach seances={propose?.etat === "coach" ? ceJour.slice(1) : ceJour} />
            {visiteur ? null : <RangeesMessages lire={apres} />}
            {panne ? null : <RangeeMontre logs={active} />}
            <View>{suite}</View>
            <Dernieres logs={siennes} />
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
  corps: { paddingHorizontal: layout.margin, paddingTop: 8, gap: 20 },
  semaine: { gap: 12 },
  attente: { paddingTop: 160 },
});
