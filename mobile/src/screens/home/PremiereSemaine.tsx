/* La première semaine d'un inscrit (R8) : après une séance, une question à la fois, en une touche, dont celle de ne pas répondre. Les mêmes règles
   et les mêmes mots que le site (js/app/accueil.js) ; rien n'est choisi d'avance et rien ne presse. */
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Progress, Sports, WeekPlan, type Schedule } from "../../core";
import { Prevision, Prochaine, type Aujourdhui, type Prevue } from "../../core/planning";
import type { TrainingLog } from "../../core/types";
import { useNavigation } from "@react-navigation/native";
import { useOwner } from "../../data/auth";
import { usePrefs, useProfile } from "../../data/hooks";
import { formatTime, t } from "../../i18n";
import { habituelle, jourLong, mesures, nomPrevue } from "../../lib/prevoir";
import { usePremieres, useVientDeNoter, type Premieres } from "../../lib/premiereSemaine";
import { quand, rappelQuery, useRappel } from "../../lib/rappelSeance";
import { Button } from "../../ui/Button";
import { Chip } from "../../ui/Controls";
import { ListRow } from "../../ui/Rows";
import { Txt } from "../../ui/Txt";
import { VisuelSport } from "../planning/Commun";
import { Prevoir, type DemandePrevoir } from "../planning/Prevoir";
import { RappelFeuille } from "../planning/RappelFeuille";
import { usePlanning } from "../planning/donnees";

export type Suite = { quoi: "jour" | "but" } | { quoi: "posee"; prevue: Prevue };

/** Ce qui suit une séance : la prochaine quand elle est prévue, ou la question. `null` : l'Accueil propose ce qu'il proposait. */
export function useSuite({ logs, propose, premier, posee, today, pret }: { logs: TrainingLog[]; propose: Aujourdhui; premier: boolean; posee: string; today: string; pret: boolean }): { suite: Suite | null; repondre: (plus: Premieres) => void } {
  const owner = useOwner(), prefs = usePrefs(), { reponses, repondre } = usePremieres(owner), vient = useVientDeNoter(owner);
  const libre = !propose || (vient && propose.etat === "refaire");
  const suite = useMemo((): Suite | null => {
    if (!pret || !reponses || !libre) return null;
    // L'heure vraie : celle de l'Accueil date de son ouverture, et une réponse donnée à l'instant lui serait postérieure.
    const now = new Date(), demander = (prevue: boolean) => Prochaine.question({ logs, cible: prefs.weeklyGoalSessions, prevue, refus: reponses, vient, now });
    // Cinq semaines ne se relisent que si l'une des deux réponses en dépend.
    if (!premier && !posee && !demander(false)) return null;
    const prevues = Prochaine.avenir((prefs.schedule ?? {}) as Schedule, logs, { today, zone: null, pauses: prefs.cadencePauses, apres: true });
    const p = prevues.find((x) => x.id === posee) ?? (premier ? prevues[0] : undefined), q = demander(prevues.length > 0);
    if (p && q !== "but") return { quoi: "posee", prevue: p };
    return q ? { quoi: q } : null;
  }, [pret, reponses, libre, logs, prefs, vient, premier, posee, today]);
  return { suite, repondre };
}

export function PremiereSemaine({ suite, logs, repondre, onPosee }: { suite: Suite; logs: TrainingLog[]; repondre: (plus: Premieres) => void; onPosee: (id: string) => void }) {
  return suite.quoi === "but" ? <Combien logs={logs} repondre={repondre} /> : <Quand suite={suite} logs={logs} repondre={repondre} onPosee={onPosee} />;
}

const Question = ({ titre, children, testID }: { titre: string; children: ReactNode; testID: string }) => (
  <View style={styles.question} testID={testID}>
    <Txt as="section" accessibilityRole="header">{titre}</Txt>
    <View style={styles.reponses}>{children}</View>
  </View>
);

/** « Demain », « Dans 2 jours » : le sport et la durée de la séance qui vient d'être faite. « Autre jour » : la feuille de « Prévoir ». */
function Quand({ suite, logs, repondre, onPosee }: { suite: Suite; logs: TrainingLog[]; repondre: (plus: Premieres) => void; onPosee: (id: string) => void }) {
  const owner = useOwner(), plan = usePlanning(), { today, schedule, message } = plan, rappel = useRappel(owner), garde = useQueryClient();
  const [feuille, setFeuille] = useState<DemandePrevoir | null>(null), [aRappeler, setARappeler] = useState<Prevue | null>(null);
  useEffect(() => { void garde.prefetchQuery(rappelQuery(owner)); }, [garde, owner]);
  const dernier = useMemo(() => logs.filter((l) => Sports.conf(l.sport)).sort((a, b) => Date.parse(b.date) - Date.parse(a.date))[0]?.sport ?? "", [logs]);
  const prevoir = async (dans: number) => {
    const jour = WeekPlan.addDays(today, dans);
    if (!dernier) return setFeuille({ jour });
    let r: ReturnType<typeof Prevision.prevoir>;
    try { r = Prevision.prevoir(schedule, { jour, sport: dernier, minutes: habituelle(mesures(dernier, logs)).minutes }, { today }); } catch { return setFeuille({ jour, sport: dernier }); }
    onPosee(r.id);
    const faute = await plan.ecrire({ schedule: r.schedule }, "");
    if (faute) message({ text: faute });
  };
  const jourDit = (jour: string) => (jour === WeekPlan.addDays(today, 1) ? t("planning.demain") : jourLong(jour));
  const p = suite.quoi === "posee" ? suite.prevue : null, sonne = p && rappel?.id === p.id ? rappel : null;
  return (
    <View>
      {p ? (
        <ListRow visual={<VisuelSport sport={p.sport} />} title={nomPrevue(p)} last testID="accueil-posee" chevron={false} onPress={() => setFeuille({ jour: p.jour, prevue: p })}
          detail={[t("accueil.quand.prevue", { jour: jourDit(p.jour) }), sonne ? t("accueil.rappel.a", { heure: formatTime(quand(sonne)) }) : ""].filter(Boolean).join(", ")}
          control={<Button kind="text" label={t("accueil.rappel.bouton")} onPress={() => setARappeler(p)} testID="accueil-rappel" />} />
      ) : (
        <Question titre={t("accueil.quand.question")} testID="accueil-quand">
          <Chip label={t("accueil.quand.demain")} onPress={() => void prevoir(1)} testID="quand-1" />
          <Chip label={t("accueil.quand.deuxJours")} onPress={() => void prevoir(2)} testID="quand-2" />
          <Chip label={t("accueil.quand.autre")} onPress={() => setFeuille({ jour: WeekPlan.addDays(today, 1), sport: dernier })} testID="quand-autre" />
          <Chip label={t("accueil.quand.saisPas")} onPress={() => { repondre({ jour: Date.now() }); message({ text: t("accueil.quand.daccord") }); }} testID="quand-non" />
        </Question>
      )}
      <Prevoir demande={feuille} plan={plan} onClose={() => setFeuille(null)} onPosee={(x) => onPosee(x.id)} />
      <RappelFeuille seance={aRappeler} onClose={() => setARappeler(null)} />
    </View>
  );
}

/** Deux d'abord : les jours déjà faits comptent tout de suite. */
function Combien({ logs, repondre }: { logs: TrainingLog[]; repondre: (plus: Premieres) => void }) {
  const navigation = useNavigation(), plan = usePlanning(), { message } = plan;
  const choisir = async (n: number) => {
    const faute = await plan.ecrire({ weeklyGoalSessions: n }, "");
    if (faute) return message({ text: faute });
    repondre({ choisie: true });
    const c = Progress.cadence(logs, { target: n, pauses: plan.pauses });
    message({ text: t(c.currentDays >= n ? "accueil.combien.tenue" : "accueil.combien.visee") });
  };
  return (
    <Question titre={t("accueil.combien.question")} testID="accueil-combien">
      {[2, 3, 4].map((n) => <Chip key={n} label={t("accueil.combien.jours", { count: n })} onPress={() => void choisir(n)} testID={`combien-${n}`} />)}
      <Chip label={t("accueil.combien.autre")} onPress={() => navigation.navigate("WeekGoal")} testID="combien-autre" />
      <Chip label={t("accueil.combien.tard")} onPress={() => repondre({ but: Date.now() })} testID="combien-non" />
    </Question>
  );
}

/** Le compte est lu : sans lui, « aucun jour visé » voudrait seulement dire qu'on ne le sait pas encore. */
export const useCompteLu = () => useProfile().data !== undefined;

const styles = StyleSheet.create({
  question: { gap: 12 },
  reponses: { flexDirection: "row", flexWrap: "wrap", columnGap: 8 },
});
