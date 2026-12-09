/* E4.1 (V172-04) — a decision of the week saved while another device changed the profile. The server refuses the write
   (PROFILE_VERSION_CONFLICT: the profile version read is no longer the current one). The website keeps both copies and merges the
   planning occurrence by occurrence (src/core/web/week-plan.js merge(): the most recent decision on an occurrence wins, the other
   device's decisions, revisions, bilans and blocks stay). Android used to say « Non enregistré » and the choice had to be made again:
   it now reads the current profile, merges the same way and saves once more. Any other failure, or a second conflict, is reported. */
import { WeekPlan, type Schedule } from "../core";
import type { Profile } from "../core/types";
import type { ProfileCopy } from "../data/profileCopies";

export const isVersionConflict = (e: unknown) => {
  const x = e as { code?: unknown; message?: unknown } | null;
  return String(x?.code) === "40001" || String(x?.message ?? e ?? "").includes("PROFILE_VERSION_CONFLICT");
};

export type ScheduleSaveDeps = {
  save: (schedule: Schedule) => Promise<unknown>;
  fetchProfile: () => Promise<Profile | null>;
  useProfile: (fresh: Profile) => void;
  listCopies: () => Promise<ProfileCopy[]>;
  removeCopy: (key: string) => Promise<void>;
};

/** Saves `schedule`; on a version conflict, merges it with the server's schedule and saves the merge. `merged` says it happened. */
export async function saveScheduleMerging(schedule: Schedule, deps: ScheduleSaveDeps): Promise<{ merged: boolean }> {
  const kept = new Set((await deps.listCopies().catch(() => [] as ProfileCopy[])).map((c) => c.key));
  try {
    await deps.save(schedule);
    return { merged: false };
  } catch (e) {
    if (!isVersionConflict(e)) throw e;
    const fresh = await deps.fetchProfile();
    if (!fresh) throw e;
    const remote = ((fresh.game_state?.user as { schedule?: Schedule } | undefined)?.schedule ?? {}) as Schedule;
    deps.useProfile(fresh);
    await deps.save(WeekPlan.merge(schedule, remote));
    // The copy kept by the refused write is now on the server, inside the merge: the recovery card must not offer it again.
    for (const c of await deps.listCopies().catch(() => [] as ProfileCopy[]))
      if (!kept.has(c.key) && Object.keys(c.edit?.prefs ?? {}).join() === "schedule") await deps.removeCopy(c.key);
    return { merged: true };
  }
}
