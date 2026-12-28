/* A screen drawn from the whole journal (the hamlet, the character), on a new phone: it keeps its place and says why, never a poorer state than the
   true one. The rule is core/web/history-window.js, the same as the website (TitanData.attenteJournal). */
import { HistoryWindow } from "../core";
import { useOnline } from "../lib/network";
import { useAuth } from "./auth";
import { useLogs } from "./hooks";

export type AttenteJournal = ReturnType<typeof HistoryWindow.waiting>;
/** `entier`: every session of the account is here (or there is no account). `attente(kept)`: why the screen waits, or null; `kept`: this phone already remembers a state. */
export function useJournalEntier() {
  const { isDiscovery } = useAuth(), { coverage, isError, isFetching, refetch } = useLogs(), online = useOnline(), entier = isDiscovery === true || coverage?.complete === true, failed = isError && !isFetching;
  return { entier, attente: (kept: boolean): AttenteJournal => HistoryWindow.waiting({ complete: entier, kept, online, failed }), relire: () => void refetch() };
}
