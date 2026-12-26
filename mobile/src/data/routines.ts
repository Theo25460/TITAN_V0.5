/* Keeping, renaming and removing a strength routine. The library is one list of the profile: the change is applied to the list the server
   holds, so a routine kept on the website a minute ago is never lost. Nothing is said to be kept before the server's receipt shows it: above
   the limit of the offer, the server saves the rest of the profile and leaves the list as it was, without an error. */
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { changeRoutines, ROUTINES_MAX, sameName, storedRoutines, type RoutineChange } from "../core/routines";
import type { Profile } from "../core/types";
import { isOnline } from "../lib/network";
import { isVersionConflict } from "../lib/weekDecisionSave";
import * as api from "./api";
import { useOwner } from "./auth";
import { keys, useProfile } from "./hooks";
import { listProfileCopies, removeProfileCopy } from "./profileCopies";

export type RoutineOutcome = "done" | "full" | "taken" | "offline" | "error";
const listOf = (p: Profile | null | undefined) => storedRoutines(p?.game_state?.user?.gymRoutines);
export const routineLimit = (profile: Pick<Profile, "is_elite"> | null | undefined) => (profile?.is_elite === true ? ROUTINES_MAX.plus : ROUTINES_MAX.free);

export async function saveRoutine(owner: string, profile: Profile, change: RoutineChange, onReceipt: (receipt: Profile) => void): Promise<RoutineOutcome> {
  if (!isOnline()) return "offline";
  const before = new Set((await listProfileCopies(owner)).map((c) => c.key));
  let base = profile;
  try {
    for (let again = false; ; again = true) {
      const stored = listOf(base), next = changeRoutines(stored, change);
      if (change.do === "rename" && sameName(stored, change.label, change.id)) return "taken";
      if (next.length > Math.max(stored.length, routineLimit(base))) return "full";
      try {
        const receipt = await api.savePreferences(base, { gymRoutines: next });
        await api.assertOwner(owner);
        onReceipt(receipt);
        // The limit of the server is the only one that counts: its list says whether the change was taken.
        return JSON.stringify(listOf(receipt).map((r) => [r.id, r.label])) === JSON.stringify(next.map((r) => [r.id, r.label])) ? "done" : "full";
      } catch (e) {
        if (again || !isVersionConflict(e)) throw e;
        const fresh = await api.fetchProfile(owner);
        if (!fresh) throw e;
        base = fresh;
      }
    }
  } catch {
    return isOnline() ? "error" : "offline";
  } finally {
    // The person is told at once and the form still holds the exercises: no copy of a refused list waits in the settings.
    for (const c of await listProfileCopies(owner).catch(() => []))
      if (!before.has(c.key) && Object.keys(c.edit.prefs).join() === "gymRoutines") await removeProfileCopy(owner, c.key).catch(() => {});
  }
}

export function useSaveRoutine() {
  const owner = useOwner(), qc = useQueryClient(), profile = useProfile().data;
  return useMutation({
    networkMode: "always",
    retry: false,
    mutationFn: async (change: RoutineChange): Promise<RoutineOutcome> => {
      const known = qc.getQueryData<Profile | null>(keys.profile(owner)) ?? profile;
      return known ? saveRoutine(owner, known, change, (receipt) => qc.setQueryData(keys.profile(owner), receipt)) : isOnline() ? "error" : "offline";
    },
    onSettled: () => qc.invalidateQueries({ queryKey: keys.profile(owner) }),
  });
}
