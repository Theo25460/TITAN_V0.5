/* Ce que le serveur garde du Profil (L7) : le titre porté, la vitrine et l'insigne Pionnier, comme js/app/profil-serveur.js sur le site.
   Trois lectures à l'ouverture. Les titres d'expédition se lisent quand une feuille les montre, ou quand la carte publique les demande.
   Un serveur plus ancien n'a pas ces fonctions : la réponse est alors null et l'écran s'en passe. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { Insigne } from "../lib/insignes";
import { ownerRpc, rpcMissing, wearTitle, type ExpeditionTitle } from "./api";
import { useOwner } from "./auth";

const cle = (sujet: string, owner: string) => ["profil", owner, sujet] as const;
const facultative = <T,>(lecture: Promise<T>) => lecture.catch((e) => { if (rpcMissing(e)) return null; throw e; });
const nommes = (liste: unknown): Insigne[] | null => (Array.isArray(liste) ? liste.filter((x) => x && typeof x.key === "string").map((x) => ({ key: x.key, label: x.label ?? null })) : null);

export type Porte = { key: string | null; label: string | null };
export function usePorte() {
  const owner = useOwner();
  return useQuery({ queryKey: cle("porte", owner), queryFn: () => facultative(ownerRpc<Porte | null>(owner, "titan_displayed_title", {})).then((d) => (d ? { key: d.key ?? null, label: d.label ?? null } : null)) });
}
export function useVitrine() {
  const owner = useOwner();
  return useQuery({ queryKey: cle("vitrine", owner), queryFn: () => facultative(ownerRpc<unknown>(owner, "titan_showcase_v1", {})).then(nommes) });
}
export function usePionnier() {
  const owner = useOwner();
  return useQuery({ queryKey: cle("pionnier", owner), queryFn: () => facultative(ownerRpc<{ granted?: boolean; cohort?: string } | null>(owner, "titan_pioneer_v1", {})).then((d) => (d?.granted === true && d.cohort ? String(d.cohort).slice(0, 40) : null)) });
}
/** Les titres d'expédition gagnés. `lire` : seulement quand un écran les montre. */
export function useTitres(lire: boolean) {
  const owner = useOwner();
  return useQuery({ queryKey: cle("titres", owner), queryFn: () => facultative(ownerRpc<ExpeditionTitle[] | null>(owner, "titan_expedition_titles", {})).then((d) => (Array.isArray(d) ? d : [])), enabled: lire });
}

/** Porter un titre, ou aucun. Le serveur vérifie qu'il est gagné. */
export function usePorter() {
  const owner = useOwner(), qc = useQueryClient();
  return useMutation({ mutationFn: (key: string | null) => wearTitle(owner, key), onSuccess: (d) => qc.setQueryData(cle("porte", owner), { key: d?.key ?? null, label: d?.label ?? null }) });
}
/** Trois insignes au plus, dans l'ordre du choix. */
export function useMontrer() {
  const owner = useOwner(), qc = useQueryClient();
  return useMutation({ mutationFn: (keys: string[]) => ownerRpc<unknown>(owner, "titan_set_showcase_v1", { p_keys: keys.slice(0, 3) }), onSuccess: (d) => { const liste = nommes(d); if (liste) qc.setQueryData(cle("vitrine", owner), liste); } });
}
