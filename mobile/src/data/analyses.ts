/* Les analyses de TITAN+ (Comparer, Bilan, Mes vues). Le serveur calcule et décide de l'accès : l'application ne devine jamais un droit, elle
   lit sa réponse. Rien n'est gardé sur le téléphone (data/queryClient.ts) : un accès terminé ne laisse pas d'ancien résultat. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Analyses, cleDe, VuesGardees, type BilanLu, type ComparaisonLue, type Demande, type EcritureVue, type Vues } from "../core/analyses";
import { isNetworkError } from "../lib/errors";
import { isOnline } from "../lib/network";
import { ownerRpc, rpcMissing } from "./api";
import { useOwner } from "./auth";

/** `acces: false` : le serveur a répondu que TITAN+ est nécessaire. */
export type Reponse = { acces: true; kind: "comparison"; lu: ComparaisonLue } | { acces: true; kind: "report"; lu: BilanLu } | { acces: false };
const illisible = () => new Error("ANALYSIS_UNREADABLE");
export const fuseau = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
const refuse = (j: { version?: unknown; owner?: unknown; available?: unknown; reason?: unknown } | null, owner: string) => j?.version === 1 && j.owner === owner && j.available === false && j.reason === "premium_required";
const reseau = () => { if (!isOnline()) throw new Error("Network request failed"); };

export async function lireAnalyse(owner: string, d: Demande, zone = fuseau()): Promise<Reponse> {
  reseau();
  const demande = d.kind === "comparison" ? { p_weeks: d.options.weeks, p_sport: d.options.sport, p_timezone: zone } : { p_period: d.options.period, p_offset: d.options.offset, p_timezone: zone };
  const j = await ownerRpc<Record<string, unknown> | null>(owner, d.kind === "comparison" ? "titan_compare_periods" : "titan_practice_report", demande);
  if (refuse(j, owner)) return { acces: false };
  if (d.kind === "comparison") {
    if (!Analyses.validComparison(j, demande, owner)) throw illisible();
    return { acces: true, kind: "comparison", lu: j as unknown as ComparaisonLue };
  }
  if (!Analyses.valid(j, demande, owner)) throw illisible();
  return { acces: true, kind: "report", lu: j as unknown as BilanLu };
}

/** Relue à chaque ouverture : une séance notée entre-temps, un accès ouvert ou terminé se voient tout de suite. */
export function useAnalyse(d: Demande) {
  const owner = useOwner();
  return useQuery({ queryKey: ["analyses", owner, cleDe(d)], queryFn: () => lireAnalyse(owner, d), staleTime: 0, gcTime: 5 * 60_000, retry: false });
}

const cleVues = (owner: string) => ["analyses", owner, "vues"] as const;
export async function lireVues(owner: string): Promise<Vues> {
  reseau();
  const j = await ownerRpc<Vues>(owner, "titan_analysis_views", { p_id: null });
  if (!VuesGardees.validList(j, owner, null)) throw illisible();
  return j;
}
export function useVues() {
  const owner = useOwner();
  return useQuery({ queryKey: cleVues(owner), queryFn: () => lireVues(owner), staleTime: 0, gcTime: 5 * 60_000, retry: false });
}

/** Ce qu'une écriture a donné ; `perdu` : on ne sait pas, la même demande peut repartir sans créer deux vues. */
export type SuiteVue = "fait" | "pris" | "limite" | "ailleurs" | "plus" | "horsLigne" | "erreur" | "perdu";
const REFUS: Record<string, SuiteVue> = { VIEW_NAME_TAKEN: "pris", VIEW_LIMIT: "limite", VIEW_VERSION_CONFLICT: "ailleurs", VIEW_NOT_FOUND: "ailleurs", PREMIUM_REQUIRED: "plus" };
export async function ecrireVue(owner: string, p: EcritureVue): Promise<SuiteVue> {
  if (!isOnline()) return "horsLigne";
  try {
    const recu = await ownerRpc<unknown>(owner, "titan_mutate_analysis_view", p);
    return VuesGardees.validReceipt(recu, owner, p) ? "fait" : "perdu";
  } catch (e) {
    const message = String((e as { message?: unknown } | null)?.message ?? "");
    const code = Object.keys(REFUS).find((c) => message.includes(c));
    if (code) return REFUS[code]!;
    return isNetworkError(e) ? "perdu" : "erreur";
  }
}
export function useEcrireVue() {
  const owner = useOwner(), qc = useQueryClient();
  return useMutation({ networkMode: "always", retry: false, mutationFn: (p: EcritureVue) => ecrireVue(owner, p), onSettled: () => qc.invalidateQueries({ queryKey: cleVues(owner) }) });
}

/** Le serveur ne connaît pas encore cette fonction : réessayer n'y changerait rien. */
export const analyseAbsente = rpcMissing;
