/* The encounters of one world, read once and kept: the Rencontres page and the point on the notebook share the same answer. */
import { useQuery } from "@tanstack/react-query";
import { encounterModel } from "../lib/encounters";
import type { Quests } from "./adventureQuests";
import { fetchAdventureRpg, type AdventureWorld, type RpgSnapshot } from "./adventureRpg";

export const encounterKey = (owner: string, world: string) => ["adventureRpg", owner, world] as const;
const KEPT = 600_000;
/** `fresh`: the page was opened, so the server is asked again; otherwise ten minutes pass before another read. */
export function useEncounters(owner: string, world: AdventureWorld, { fresh = false, enabled = true }: { fresh?: boolean; enabled?: boolean } = {}) {
  const q = useQuery({ queryKey: encounterKey(owner, world), queryFn: () => fetchAdventureRpg(owner, world), staleTime: KEPT, retry: false, refetchOnMount: fresh ? "always" : true, enabled: enabled && !owner.startsWith("guest_") });
  // Never the answer of another account or of another world, even for one frame.
  const snapshot = q.data?.owner === owner && q.data.world === world ? q.data : null;
  return { ...q, snapshot };
}
/** Something waits for the player: a step of the story, or a trail between two worlds. */
export const encounterReady = (s: RpgSnapshot | null) => !!s?.active && encounterModel(s.world, s).ready;
export const trailReady = (q: Quests | null | undefined) => !!q?.chains.some((c) => ["available", "link", "choose", "ready"].includes(c.state));
