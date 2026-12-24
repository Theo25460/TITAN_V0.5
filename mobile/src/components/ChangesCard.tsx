/* Ce que les corrections, l'archive et la restauration ont changé dans une séance, lu dans le compte (titan_session_changes_v1), avec les
   mots du site (src/core/web/history-ledger.js). Une feuille de la fiche ; sans la fonction du compte, rien ne s'affiche. */
import { useQuery } from "@tanstack/react-query";
import { Ledger, type SessionChangeEntry } from "../core";
import type { TrainingLog } from "../core/types";
import * as api from "../data/api";
import { useOwner } from "../data/auth";
import { getLocaleTag } from "../i18n";
import { useOnline } from "../lib/network";
import { ListRow } from "../ui/Rows";

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const when = (iso: string) => new Date(iso).toLocaleString(getLocaleTag(), { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

export function useChanges(log: TrainingLog): SessionChangeEntry[] {
  const owner = useOwner(), online = useOnline();
  const enabled = !!owner && log.syncStatus === "confirmed" && UUID.test(String(log.id)) && Number(log.revision) > 1;
  const q = useQuery({ queryKey: ["session-changes", owner, log.id, log.revision], queryFn: () => api.sessionChanges(owner, log.id), enabled: enabled && online, staleTime: 60_000, retry: false });
  return enabled && Array.isArray(q.data) ? q.data : [];
}

export function ChangesCard({ log }: { log: TrainingLog }) {
  const entries = useChanges(log);
  return <>{entries.map((e, k) => <ListRow key={`${e.revision}-${e.at}`} title={when(e.at)} detail={(e.changes || []).map(Ledger.changeText).join(", ")} last={k === entries.length - 1} testID="changes-entry" />)}</>;
}
