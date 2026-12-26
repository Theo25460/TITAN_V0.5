import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef } from "react";
import { AdventureRules, Carte, Progress } from "../../core";
import { fetchQuests, questKeys } from "../../data/adventureQuests";
import type { AdventureWorld } from "../../data/adventureRpg";
import { encounterReady, trailReady, useEncounters } from "../../data/encounters";
import { useAdventure, useLogs, usePrefs } from "../../data/hooks";
import type { useJourney } from "../../data/journey";
import { usePeriodicQuests } from "../../data/periodicQuests";
import { type Discovery, type JourneyModel, journeyModel } from "../../lib/journey";
import { useOnline } from "../../lib/network";

/** An encounter that is ready puts a point on the notebook (AVE-10). Two reads for an adventure under way, then nothing for ten
    minutes; the screen of a world, which this map replaces, asked for both at every opening. */
export function useReadyEncounter(owner: string, world: AdventureWorld, begun: boolean): boolean {
  const reads = begun && !owner.startsWith("guest_");
  const { snapshot } = useEncounters(owner, world, { enabled: reads });
  const quests = useQuery({ queryKey: questKeys.all(owner), queryFn: () => fetchQuests(owner), enabled: reads, staleTime: 600_000, retry: false });
  return encounterReady(snapshot) || trailReady(quests.data?.owner === owner ? quests.data : null);
}

/** The quests of the week and of the month, as lines: under the map, or in the notebook when the Atlas holds the map (N5). */
export function useQuestLines(watch?: Parameters<typeof usePeriodicQuests>[0]) {
  const { quests, ...reading } = usePeriodicQuests(watch), { active: logs } = useLogs(), prefs = usePrefs(), s = useAdventure().data ?? null;
  const lines = useMemo(() => {
    const cadence = Progress.cadence(logs, { target: prefs.weeklyGoalSessions ?? undefined, pauses: prefs.cadencePauses, now: new Date() });
    const free = s ? AdventureRules.weeklyQuestPaths(logs, prefs.weeklyGoalSessions ?? undefined, new Date(), { favoriteSports: prefs.favoriteSports, cadencePaused: cadence.currentPaused }).main : null;
    return Carte.quetes({ semaine: quests?.week, mois: quests?.month, libre: free });
  }, [quests, logs, prefs.weeklyGoalSessions, prefs.cadencePauses, prefs.favoriteSports, s]);
  return { quests, reading, lines };
}

/** A place reached on foot, a milestone of the level: they appear without a gesture. The confirmation that existed is asked once for each
    number of steps and each level; the server alone dates them. Gives back what the server says of this account. */
export function useArrivals(owner: string, front: boolean, journey: ReturnType<typeof useJourney>, onPlace?: (place: Discovery) => void): JourneyModel | null {
  const online = useOnline(), model = journeyModel(journey.snapshot, owner), asked = useRef<string | null>(null), current = useRef(owner);
  current.current = owner;
  const at = model ? `${owner}:${model.snapshot.totalSteps}:${model.snapshot.career.level}` : "";
  const reached = front && online && !journey.busy && !journey.error && !!(model?.readyCount || model?.careerReadyCount);
  useEffect(() => {
    if (!reached || !model || asked.current === at) return;
    asked.current = at;
    const before = new Set(model.earned.map((d) => d.id));
    void journey.sync().then((after) => {
      const place = current.current === owner ? journeyModel(after, owner)?.earned.find((d) => !before.has(d.id)) : null;
      if (place) onPlace?.(place);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reached, at]);
  return model;
}
