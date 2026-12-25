/* The sessions of a coach on the Planning (L8): where their portrait goes, the line that leaves when the coach cancels, and the only read
   the Planning ever makes for it, on a phone that does not know yet whether there is a coach (js/app/coach-memoire.js, « apprendre »). */
import { useIsRestoring, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef } from "react";
import type { JourLu } from "../../core/planning";
import { useOwner } from "../../data/auth";
import { type CoachPlaces, type CoachMemory, memoryKey, placeCoach, rememberCoach, tidyCoach, useCoachMemory } from "../../data/coachMemory";
import { useProfile } from "../../data/hooks";
import { useOnline } from "../../lib/network";
import type { Planning } from "../planning/donnees";
import { type CoachSnapshot, hasCoachSpace, linksOf, portal, type Task } from "./coachReads";

const COACHES = 3;
/** One read, and the answer stays, even « no coach ». Every account that already knows asks nothing. */
async function learn(owner: string, known: () => boolean, keep: (what: Parameters<typeof rememberCoach>[2]) => void) {
  const s = await portal<CoachSnapshot>(owner, "snapshot");
  if (s?.owner !== owner || !Array.isArray(s.links)) return;
  const links = linksOf(owner, s, "athlete");
  const read = await Promise.allSettled(links.filter((l) => !l.paused).slice(0, COACHES).map(async (l) => [l.id, (await portal<{ rows?: Task[] } | null>(owner, "assignments", { link_id: l.id, offset: 0 }))?.rows ?? []] as const));
  // « Mon coach », opened meanwhile, may have written: what it read is newer.
  if (!known()) keep({ links, tasks: Object.fromEntries(read.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []))), space: hasCoachSpace(owner, s) });
}

/** Two screens can be open one over the other: one cleaning at a time for a session. */
const going = new Set<string>();
/** Cancelled by the coach, or declined: the line TITAN had put, untouched, leaves the planning (tidyCoach). */
export function useCoachTidy({ schedule, today, lire, ecrire, pret }: Planning) {
  const owner = useOwner(), qc = useQueryClient(), memory = useCoachMemory(owner), online = useOnline(), profile = useProfile(), tried = useRef(new Set<string>());
  // The planning of the account must be here: nothing is written over an old copy.
  const here = online && pret && !!profile.data && !profile.isFetching;
  useEffect(() => {
    const done = here ? tidyCoach(memory, schedule, (day) => lire(day).s.jours, today) : null;
    if (!done) return;
    const over = (memory?.sessions ?? []).filter((s) => !done.memory.sessions.includes(s)).map((s) => s.id), mine = over.map((id) => `${owner}:${id}`);
    const forget = () => { qc.setQueryData<CoachMemory>(memoryKey(owner), (m) => (m ? { ...m, sessions: m.sessions.filter((s) => !over.includes(s.id)) } : m)); };
    if (!done.schedule) return forget();
    // Refused, it is tried again the next time the screen opens, never in a loop.
    if (mine.some((k) => going.has(k)) || mine.every((k) => tried.current.has(k))) return;
    mine.forEach((k) => { going.add(k); tried.current.add(k); });
    void ecrire({ schedule: done.schedule }, "").then((refused) => { if (!refused) forget(); }).finally(() => mine.forEach((k) => going.delete(k)));
  }, [here, memory, schedule, lire, today, ecrire, qc, owner]);
}

export function useCoachPlaces(plan: Planning): (days: readonly JourLu[]) => CoachPlaces {
  const owner = useOwner(), qc = useQueryClient(), memory = useCoachMemory(owner), online = useOnline(), restoring = useIsRestoring();
  const { schedule, today, pret } = plan, asked = useRef(""), account = useRef(owner);
  account.current = owner;
  useCoachTidy(plan);
  const signedIn = !!owner && !owner.startsWith("guest_");
  // After the first display of the Planning, and only then. Another account opened meanwhile gets nothing of the answer; signed out,
  // everything of this one has left the cache, and nothing is written again after it.
  useEffect(() => {
    if (!signedIn || memory || restoring || !online || !pret || asked.current === owner) return;
    asked.current = owner;
    void learn(owner, () => account.current !== owner || !qc.getQueryState(memoryKey(owner)) || !!qc.getQueryData(memoryKey(owner)), (what) => rememberCoach(qc, owner, what)).catch(() => {});
  }, [signedIn, memory, restoring, online, pret, owner, qc]);
  return useCallback((days) => placeCoach(memory, days, schedule, today), [memory, schedule, today]);
}
