/* F19 — les versions des autres : ce que l'application lit et envoie. Derrière « screens.deux_histoires » et « screens.cordee_commune », fermés : rien n'est
   demandé. Un serveur sans la migration 20270105350100 répond « inconnu », et l'histoire reste celle d'avant.
   Rien ne reste sur le téléphone (data/queryClient.ts) : un accord repris, une personne partie, et sa version n'est plus là. */
import { useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { useCallback, useMemo } from "react";
import { DeuxHistoires, type MotVisite } from "../core/deuxHistoires";
import { ditVersions } from "../i18n/versions";
import { useOnline } from "../lib/network";
import { useAct } from "../screens/community/useAct";
import { ownerRpc } from "./api";
import type { AtlasVue } from "./atlas";
import { COMMUNE_FLAG } from "./commune";
import { useServerFlag } from "./flags";

export const VERSIONS_FLAG = "screens.deux_histoires";
// i18n-dynamic: "versions."
const refus = (e: unknown) => ditVersions(`refus.${DeuxHistoires.refus(e) || "autre"}`);

/** Mes choix sont ceux que le serveur a reçus (`base`) : un geste encore en route n'ouvre rien. Un choix de plus fait une nouvelle question. */
export function useVersions(owner: string, { pack, base }: AtlasVue) {
  const qc = useQueryClient(), online = useOnline(), drapeau = useServerFlag(VERSIONS_FLAG), commune = useServerFlag(COMMUNE_FLAG), etat = base.etat, region = pack.id;
  const signature = useMemo(() => DeuxHistoires.signature(pack, etat), [pack, etat]), demande = drapeau && commune && !!signature;
  const cle = useMemo(() => ["versions", owner, region, signature] as unknown as QueryKey, [owner, region, signature]);
  const { data, refetch } = useQuery({
    queryKey: cle, enabled: demande && online, retry: false, staleTime: 5 * 60_000, gcTime: 10 * 60_000,
    // null : ce serveur ne connaît pas les versions, ou les a fermées. Ce n'est pas une panne.
    queryFn: () => ownerRpc<unknown>(owner, "titan_story_versions_v1", { p_region: region }).then((v) => v ?? null, (e) => { if (DeuxHistoires.absent(e)) return null; throw e; }),
  });
  const vues = useMemo(() => DeuxHistoires.lire(pack, etat, demande ? data : null), [pack, etat, demande, data]);
  const { act, notice, forget } = useAct(owner, refus);
  /** Le serveur rend la réponse entière. Un refus veut souvent dire que quelqu'un a bougé avant : tout se relit. `feuille` : le geste est fait dans la visite. */
  const geste = useCallback(async (nom: string, params: Record<string, unknown>, { fait, feuille, nomme }: { fait: string; feuille: boolean; nomme: boolean }) => {
    const r = await act("versions", () => ownerRpc<unknown>(owner, nom, { p_region: region, ...params }), { social: false, sheet: feuille, named: nomme, done: feuille ? undefined : fait });
    if (r.ok) qc.setQueryData(cle, r.value ?? null); else void qc.invalidateQueries({ queryKey: cle });
    return r.ok ? fait : "";
  }, [act, qc, cle, owner, region]);
  /** Donner ou reprendre son accord : un geste, sans question. Donner montre mon nom ; reprendre, non. */
  const montrer = useCallback((oui: boolean, feuille: boolean) => geste("titan_story_show_v1", { p_on: oui }, { fait: ditVersions(oui ? "montre" : "cache"), feuille, nomme: oui }), [geste]);
  /** Un mot de la liste chez une personne ; "" le reprend. */
  const laisser = useCallback((choix: string, chez: { id: string; nom: string }, mot: MotVisite | "") => geste("titan_story_word_v1", { p_fork: choix, p_host: chez.id, p_word: mot }, { fait: mot ? ditVersions("laisse", { nom: chez.nom }) : ditVersions("retire"), feuille: true, nomme: !!mot }), [geste]);
  return { vues, relire: refetch, montrer, laisser, /** Le refus d'un geste fait dans la visite. */ refus: notice, oublier: forget };
}
export type LesVersions = ReturnType<typeof useVersions>;
