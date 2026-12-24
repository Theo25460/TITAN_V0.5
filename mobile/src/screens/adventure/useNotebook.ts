import { useQuery } from "@tanstack/react-query";
import { fetchQuests, questKeys } from "../../data/adventureQuests";
import type { AdventureWorld } from "../../data/adventureRpg";
import { encounterReady, trailReady, useEncounters } from "../../data/encounters";

/** An encounter that is ready puts a point on the notebook (AVE-10). Two reads for an adventure under way, then nothing for ten
    minutes; the screen of a world, which this map replaces, asked for both at every opening. */
export function useReadyEncounter(owner: string, world: AdventureWorld, begun: boolean): boolean {
  const reads = begun && !owner.startsWith("guest_");
  const { snapshot } = useEncounters(owner, world, { enabled: reads });
  const quests = useQuery({ queryKey: questKeys.all(owner), queryFn: () => fetchQuests(owner), enabled: reads, staleTime: 600_000, retry: false });
  return encounterReady(snapshot) || trailReady(quests.data?.owner === owner ? quests.data : null);
}
