import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager, onlineManager, QueryClient } from "@tanstack/react-query";
import { ServeurCalmeRules } from "../core";
import { onServeurEssai } from "../lib/calme";
import { toAppError } from "../lib/errors";

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      gcTime: 7 * 24 * 3600_000,
      // Offline: show the last known data instead of an error, refetch when the connection returns.
      networkMode: "offlineFirst",
      retry: (count, error) => {
        const e = toAppError(error);
        return !e.permanent && e.code !== "AUTH_REQUIRED" && e.code !== ServeurCalmeRules.CODE && count < 2;
      },
      refetchOnReconnect: true,
    },
    mutations: { networkMode: "online", retry: false },
  },
});

// F14: the server was down (lib/calme.ts). The open screens left in error read again, only while the person looks at the app.
onServeurEssai(() => {
  if (!focusManager.isFocused() || !onlineManager.isOnline()) return;
  void queryClient.refetchQueries({ type: "active", predicate: (q) => q.state.status === "error" && q.state.fetchStatus === "idle" });
});

/* Small server answers (profile, adventure, goals, Atelier, community) are kept on the device between launches.
   The training log has its own chunked cache (logsCache.ts). Every query key starts with the owner id. */
export const persister = createAsyncStoragePersister({ storage: AsyncStorage, key: "titan.query-cache.v1", throttleTime: 2000 });
export const PERSIST_BUSTER = "titan-android-1";
/* What a coach and an athlete share is never kept on the phone: a follow can be stopped from the other side at any moment. Only the short
   memory of data/coachMemory.ts is ("mon-coach": names, titles, days). */
const NEVER = [
  // Written in their own place on the phone (lib/premiereSemaine.ts, lib/rappelSeance.ts): one copy, never two that disagree.
  "premiere-semaine", "seance-notee", "rappel-seance",
  "logs", "export", "duo", "team-chat", "week-cheers", "coaching", "coach-followup", "coach-feedback", "coach-programs", "coach-cycles",
  // Comparaisons, bilans et vues de TITAN+ : le serveur décide de l'accès à chaque ouverture (data/analyses.ts).
  "analyses",
  // La Cordée, les sorties et leurs lieux de rendez-vous, les réponses : une invitation peut être retirée à tout moment (data/commune.ts).
  "commune",
  // Les zones privées disent où la personne habite : elles restent en mémoire (screens/settings/PrivateZonesScreen.tsx).
  "private-zones",
  // Une date de santé (lot K) : en mémoire seulement (data/convalescence.tsx).
  "convalescence",
  // Le tracé montré par un ami : son auteur peut le retirer à tout moment (data/tracesAmis.ts).
  "traces-amis",
];
export const shouldPersist = (key: readonly unknown[]) => !NEVER.includes(String(key[0]));
