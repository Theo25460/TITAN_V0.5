/* What the notebook reads for itself, when it opens: the season (behind its server flag) and the titles won on expeditions. The rest is
   already held by the map. Ten minutes are kept, so going back and forth between the map and the notebook reads nothing more. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchSeason, fetchTitles, seasonJoin } from "./api";
import { useServerFlag } from "./flags";

const KEPT = 600_000;
const real = (owner: string) => !!owner && !owner.startsWith("guest_");
export const seasonKey = (owner: string) => ["season", owner] as const;

export function useSeason(owner: string) {
  const qc = useQueryClient(), open = useServerFlag("screens.seasons");
  const q = useQuery({ queryKey: seasonKey(owner), queryFn: () => fetchSeason(owner), staleTime: KEPT, retry: false, enabled: open && real(owner) });
  const join = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => seasonJoin(owner, id, on),
    // Whatever was answered, the server says what is true now; « Événements » shows the same season.
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: seasonKey(owner) }), qc.invalidateQueries({ queryKey: ["events", owner] })]),
  });
  return { season: open ? q.data ?? null : null, join };
}
export const useTitles = (owner: string) => useQuery({ queryKey: ["expedition-titles", owner] as const, queryFn: () => fetchTitles(owner), staleTime: KEPT, retry: false, enabled: real(owner) }).data ?? [];
