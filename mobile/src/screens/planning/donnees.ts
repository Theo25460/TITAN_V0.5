/* Ce que tous les écrans du Planning lisent et écrivent (L4) : la semaine d'un jour, relue par le module commun, et un seul chemin pour
   enregistrer. Les règles sont celles d'avant : rien ne s'écrit sans connexion, un planning changé ailleurs se réunit, la phrase le dit. */
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useCallback, useEffect, useMemo, useReducer, useState } from "react";
import { AppState } from "react-native";
import { WeekPlan, type Schedule, type WeekPlanView } from "../../core";
import { Prevision, type SemaineLue } from "../../core/planning";
import { useOwner } from "../../data/auth";
import { useLogs, usePrefs, useSavePrefs } from "../../data/hooks";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { useOnline } from "../../lib/network";
import { deviceZone, todayKey } from "../../lib/weekPlan";
import { useMessage, type Message } from "../../ui/Message";

/** Le jour d'aujourd'hui, relu quand l'application revient au premier plan : après minuit, la semaine a changé. */
export function useAujourdhui(): string {
  const [, relire] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const suivi = AppState.addEventListener("change", (etat) => { if (etat === "active") relire(); });
    return () => suivi.remove();
  }, []);
  return todayKey();
}

export type Lue = { vue: WeekPlanView; s: SemaineLue };
/** Écrit, puis dit `texte` ; vide, le changement se voit déjà à l'écran. Rend la phrase du refus, vide quand c'est enregistré : une feuille ouverte la montre elle-même. */
export type Ecrire = (quoi: { schedule?: Schedule; cadencePauses?: string[]; weeklyGoalSessions?: number }, texte: string, action?: Message["action"]) => Promise<string>;

export function usePlanning() {
  const prefs = usePrefs(), enregistrement = useSavePrefs(), journal = useLogs(), enLigne = useOnline(), message = useMessage();
  const { logs, active, coverage } = journal;
  const today = useAujourdhui(), zone = deviceZone(), pauses = prefs.cadencePauses, favoris = prefs.favoriteSports;
  const schedule = useMemo(() => (prefs.schedule ?? {}) as Schedule, [prefs.schedule]);
  const lire = useCallback((jour: string): Lue => {
    const vue = WeekPlan.week(schedule, logs, { week: jour, today, zone, pauses });
    return { vue, s: Prevision.semaine(vue, active, { today, zone }) };
  }, [schedule, logs, active, today, zone, pauses]);
  const { mutateAsync } = enregistrement;
  const ecrire = useCallback<Ecrire>(async (quoi, texte, action) => {
    if (!enLigne) return t("progress.week.offline");
    try {
      const recu = await mutateAsync({ prefs: quoi });
      const dit = (recu as { scheduleMerged?: boolean }).scheduleMerged ? t("progress.week.mergedOther") : texte;
      if (dit) message({ text: dit, action });
      return "";
    } catch (e) { return errorMessage(e); }
  }, [enLigne, mutateAsync, message]);
  /** Ce que demandent les modules des programmes, des bilans et des comparaisons. */
  const options = useMemo(() => ({ today, zone, pauses, logs }), [today, zone, pauses, logs]);
  return { schedule, logs, active, pauses, favoris, today, zone, coverage, journal, lire, ecrire, options, message, occupe: enregistrement.isPending, pret: journal.data !== undefined };
}
export type Planning = ReturnType<typeof usePlanning>;

/** La ligne du lundi disparaît une fois ouverte : un repère par compte et par jour, sur ce téléphone. */
export function useVuLundi(today: string): { vu: boolean; noter: () => void } {
  const cle = `titan_semaine_vue:${useOwner()}`;
  const [lu, setLu] = useState<{ cle: string; jour: string | null } | null>(null);
  useEffect(() => {
    let suivi = true;
    AsyncStorage.getItem(cle).catch(() => null).then((jour) => { if (suivi) setLu({ cle, jour }); });
    return () => { suivi = false; };
  }, [cle]);
  return {
    // Tant que le repère n'est pas lu, la ligne attend : elle n'apparaît pas pour disparaître aussitôt.
    vu: lu?.cle !== cle || lu.jour === today,
    noter: () => { setLu({ cle, jour: today }); AsyncStorage.setItem(cle, today).catch(() => {}); },
  };
}
