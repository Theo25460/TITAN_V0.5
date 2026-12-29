/* F41 — les tracés que des amis ont choisi de montrer. Même logique que js/app/traces-amis.js, derrière « screens.traces_amis », fermé : rien n'est demandé.
     useTraceAmi(id, vu) → le dessin d'un partage, ou null. Les cartes montrées ensemble se demandent en une fois, vingt au plus ;
     useTracesFil        → les partages du Fil avec leur dessin, demandé juste avant qu'ils arrivent à l'écran ;
     retirerTrace        → par son auteur ; vrai si un tracé est parti ;
     usePartageTrace     → le dessin exact que les amis verraient, départ caché ou non, et les chiffres à écrire, demandés quand la feuille de partage s'ouvre.
   Rien ne s'écrit sur le téléphone (data/queryClient.ts, NEVER) : un tracé peut être retiré à tout moment. Un serveur sans la migration, une panne ou une
   absence de réseau : pas de tracé, et le reste ne change pas. */
import { type QueryClient, queryOptions, useQueries, useQuery, useQueryClient, type UseQueryResult } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useState } from "react";
import { TraceAmisRegles as T, type ApercuTrace, type DessinTrace } from "../core/traceAmis";
import { useOnline } from "../lib/network";
import { ownerRpc } from "./api";
import { ouRien } from "./commune";
import { useServerFlag } from "./flags";

export const TRACES_AMIS_FLAG = "screens.traces_amis";
const cle = (owner: string, partage: string) => ["traces-amis", owner, partage] as const;
const TENUE = { retry: false, staleTime: 5 * 60_000, gcTime: 5 * 60_000 } as const;

/* ---------- Lire : ce qui est demandé dans le même instant part ensemble ---------- */
type Attente = { id: string; rendre: (d: DessinTrace | null) => void; refuser: (e: unknown) => void };
const files = new Map<string, Attente[]>();
function demander(owner: string, id: string): Promise<DessinTrace | null> {
  return new Promise((rendre, refuser) => {
    const file = files.get(owner);
    if (file) { file.push({ id, rendre, refuser }); return; }
    files.set(owner, [{ id, rendre, refuser }]);
    setTimeout(() => {
      const tous = files.get(owner) ?? []; files.delete(owner);
      for (let i = 0; i < tous.length; i += T.BORNES.page) {
        const lot = tous.slice(i, i + T.BORNES.page);
        ouRien<unknown>(owner, "titan_moment_traces_v1", { p_ids: lot.map((a) => a.id) })
          .then((r) => { const lus = T.lire(r); lot.forEach((a) => a.rendre(lus[a.id] ?? null)); }, (e) => lot.forEach((a) => a.refuser(e)));
      }
    }, 0);
  });
}
const traceQuery = (owner: string, id: string) => queryOptions({ queryKey: cle(owner, id), queryFn: () => demander(owner, id), ...TENUE });

/** `vu` : la carte est montrée ou va l'être. */
export function useTraceAmi(owner: string, id: string, vu = true): DessinTrace | null {
  const ouvert = useServerFlag(TRACES_AMIS_FLAG), online = useOnline();
  const q = useQuery({ ...traceQuery(owner, id), enabled: ouvert && online && vu });
  return ouvert ? q.data ?? null : null;
}

/* ---------- Le Fil ---------- */
/** Le Fil n'attend pas ses dessins plus longtemps : les mots se montrent, le dessin les rejoint. */
const PATIENCE_FIL = 700;
const auPlus = <V,>(p: Promise<V>) => new Promise<void>((fini) => { const fin = setTimeout(fini, PATIENCE_FIL), rendre = () => { clearTimeout(fin); fini(); }; p.then(rendre, rendre); });
const lus = (rs: UseQueryResult<DessinTrace | null>[]) => ({ dessins: rs.map((r) => r.data ?? null), attend: rs.some((r) => r.isLoading) });
type DuFil = { id: string; kind?: string };
/** `montres` : les partages à l'écran, dans l'ordre. pret : faux tant que le tout premier dessin attend, un court instant ; prevoir : les partages qui
    vont arriver ; relire : on tire pour relire le Fil, un tracé retiré s'en va. Drapeau fermé : rien n'attend. */
export function useTracesFil<M extends DuFil>(owner: string, montres: M[]): { lignes: (M & { trace?: DessinTrace })[]; pret: boolean; prevoir: (suite: DuFil[]) => Promise<void>; relire: () => void } {
  const client = useQueryClient(), ouvert = useServerFlag(TRACES_AMIS_FLAG), online = useOnline(), actif = ouvert && online;
  const seances = useMemo(() => montres.filter((m) => m.kind === "session"), [montres]);
  const { dessins, attend } = useQueries({ queries: seances.map((m) => ({ ...traceQuery(owner, m.id), enabled: actif })), combine: lus });
  const [passe, setPasse] = useState(false), la = montres.length > 0;
  useEffect(() => {
    if (passe || !la) return;
    if (!attend) { setPasse(true); return; }
    const fin = setTimeout(() => setPasse(true), PATIENCE_FIL);
    return () => clearTimeout(fin);
  }, [passe, la, attend]);
  const lignes = useMemo(() => montres.map((m) => { const trace = ouvert ? dessins[seances.indexOf(m)] : null; return trace ? { ...m, trace } : m; }), [montres, seances, dessins, ouvert]);
  const prevoir = useCallback(async (suite: DuFil[]) => {
    const ids = actif ? suite.filter((m) => m.kind === "session").map((m) => m.id) : [];
    if (ids.length) await auPlus(Promise.all(ids.map((id) => client.prefetchQuery(traceQuery(owner, id)))));
  }, [actif, client, owner]);
  const relire = () => { if (actif) void client.invalidateQueries({ queryKey: ["traces-amis", owner] }); };
  return { lignes, pret: passe || !attend, prevoir, relire };
}

export async function retirerTrace(client: QueryClient, owner: string, id: string): Promise<boolean> {
  const parti = (await ownerRpc<boolean>(owner, "titan_moment_trace_remove_v1", { p_moment: id })) === true;
  client.setQueryData(cle(owner, id), null);
  return parti;
}

/* ---------- Partager ---------- */
const apercuQuery = (owner: string, seance: string) => queryOptions({
  queryKey: cle(owner, `apercu:${seance}`),
  queryFn: async () => T.apercu(await ouRien<unknown>(owner, "titan_moment_trace_preview_v1", { p_log_id: seance })),
  ...TENUE, staleTime: 60_000,
});
/** Le partage n'attend pas plus longtemps une réponse qui ne vient pas. */
const PATIENCE = 2500;
/** `seance` : la séance à montrer, ou null (un record, une séance non confirmée). `ouverte` : la feuille de partage est à l'écran. */
export function usePartageTrace(owner: string, seance: string | null, ouverte: boolean): () => Promise<ApercuTrace | null> {
  const client = useQueryClient(), possible = useServerFlag(TRACES_AMIS_FLAG) && !!seance;
  useEffect(() => { if (possible && ouverte) void client.prefetchQuery(apercuQuery(owner, seance!)); }, [client, possible, ouverte, owner, seance]);
  return async () => {
    if (!possible) return null;
    let fin: ReturnType<typeof setTimeout> | undefined;
    const lent = new Promise<null>((dire) => { fin = setTimeout(() => dire(null), PATIENCE); });
    try { return await Promise.race([client.fetchQuery(apercuQuery(owner, seance!)).catch(() => null), lent]); } finally { clearTimeout(fin); }
  };
}
/** Ce qui part : l'aperçu, et le choix de cacher son départ. */
export type ChoixTrace = { apercu: ApercuTrace; cacher: boolean };
/** En une fois : le partage et son tracé, ou rien. Les mots disent les chiffres de ce qui est dessiné, comme le serveur les écrit. */
export function partagerAvecTrace(owner: string, { apercu, cacher }: ChoixTrace, p: { title: string; detail?: string | null; sport?: string | null; logId: string }) {
  const vue = cacher ? apercu.cache : apercu.entier, dire = (mots: string) => T.dire(mots, vue, apercu);
  return ownerRpc<string>(owner, "titan_moment_share_trace_v1", { p_title: dire(p.title), p_detail: p.detail ? dire(p.detail) || null : null, p_sport: p.sport ?? null, p_log_id: p.logId, p_hide_start: cacher });
}
/** Ce tracé ne peut plus partir ; le partage, si. */
export const traceRefuse = (e: unknown) => {
  const o = (e ?? {}) as { code?: unknown; message?: unknown };
  return o.code === "PGRST202" || /TRACE_UNAVAILABLE|TRACE_AGE|FEATURE_DISABLED|Could not find/.test(String(o.message ?? ""));
};
