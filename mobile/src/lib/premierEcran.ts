import { notifyManager, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { Profile, TrainingLog } from "../core/types";
import { keys, prefsOf, useSavePrefs } from "../data/hooks";
import { isOnline } from "./network";
import { ownerKey, readJSON, writeJSON } from "./storage";

/* « Plus tard » sur « Par quoi commences-tu ? » (L9). Remettre à plus tard n'est pas un choix de sport ni de rythme : rien ne part au
   serveur. Le téléphone retient seulement, pour ce compte, que la question a été posée ; la déconnexion l'efface avec le reste. Il le
   retient aussi quand la personne a choisi mais que le compte n'a pas pu l'enregistrer, sans réseau par exemple.
   La première séance confirmée répond à la question : `onboardedAt` est alors écrit sur le compte, une fois, et rien d'autre. */
const key = (owner: string) => ownerKey("onboarding-later", owner);
export const putOff = (owner: string) => writeJSON(key(owner), true);

/** `undefined` while the phone's storage is being read: the navigator waits instead of flashing the wrong first screen. */
export function usePutOff(owner: string): boolean | undefined {
  useAnsweredByASession(owner);
  const [state, setState] = useState<{ owner: string; later: boolean } | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    void readJSON<unknown>(key(owner), false).then((v) => alive && setState({ owner, later: v === true }));
    return () => {
      alive = false;
    };
  }, [owner]);
  return state?.owner === owner ? state.later : undefined;
}

/** What is on the phone for this key, read again when it changes; it never asks the server. The cache speaks at once, even while a screen
    is being drawn (its first read adds the query): batchCalls waits for the next turn, so the navigator is never redrawn in the middle. */
function useFetched<T>(queryKey: readonly string[]): T | undefined {
  const qc = useQueryClient();
  return useSyncExternalStore(useCallback((changed) => qc.getQueryCache().subscribe(notifyManager.batchCalls(changed)), [qc]), () => qc.getQueryData<T>(queryKey));
}

/** Whoever writes a session down has started, even if the question was put off or never seen (an invitation opens the challenge). Both
    reads look at what the other screens already fetched; a write that fails is tried again the next time the application opens. */
function useAnsweredByASession(owner: string) {
  const profile = useFetched<Profile>(keys.profile(owner));
  const sessions = useFetched<TrainingLog[]>(keys.logs(owner));
  const save = useSavePrefs();
  const written = useRef<string | null>(null);
  const due = !!profile && !prefsOf(profile).onboardedAt && !!sessions?.some((l) => !l.syncStatus || l.syncStatus === "confirmed");
  useEffect(() => {
    if (!due || written.current === owner || !isOnline()) return;
    written.current = owner;
    void save.mutateAsync({ prefs: { onboardedAt: new Date().toISOString() } }).catch(() => undefined);
  }, [due, owner, save]);
}
