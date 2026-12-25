/* The quests of the week and of the month (L5, AVE-06): read once for the Aventure tab, then kept on this phone until a session is sent
   (invalidateAfterSession marks them old) or ten minutes have passed: coming back to the tab does not read them again. The badge of a finished quest is claimed by itself, once, with the call that already existed. The rules stay on the server. */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { useOnline } from "../lib/network";
import { fetchPeriodicQuests, questClaim, type PeriodicQuests } from "./api";
import { useOwner } from "./auth";

export const periodicKey = (owner: string) => ["periodic-quests", owner] as const;
type Asked = { kind?: string; complete?: boolean; claimed?: boolean; period_start?: string } | null | undefined;

/** `claiming`: this screen is in front, it may ask for the badges. `onKept`: a badge has just been given. */
export function usePeriodicQuests({ claiming = false, onKept }: { claiming?: boolean; onKept?: (kind: string) => void } = {}) {
  const owner = useOwner(), qc = useQueryClient(), online = useOnline();
  const q = useQuery({ queryKey: periodicKey(owner), queryFn: () => fetchPeriodicQuests(owner), staleTime: 600_000, retry: false, enabled: !!owner });
  const { isStale, isFetching, refetch } = q;
  // The tab stays alive behind the others: what became old meanwhile is read when it comes back in front.
  useEffect(() => { if (claiming && online && isStale && !isFetching) void refetch(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [claiming, online]);
  const asked = useRef(new Set<string>());
  const claim = useMutation({
    mutationFn: ({ scope }: { scope: "week" | "month"; kind: string }) => questClaim(owner, scope),
    onSuccess: (_r, { kind }) => { onKept?.(kind); void qc.invalidateQueries({ queryKey: periodicKey(owner) }); void qc.invalidateQueries({ queryKey: ["events", owner] }); },
  });
  const data = q.data ?? null, { mutate, isPending } = claim;
  useEffect(() => {
    if (!claiming || !online || isPending || !data) return;
    for (const [scope, quest] of [["week", data.week], ["month", data.month]] as [("week" | "month"), Asked][]) {
      const key = `${owner}:${scope}:${quest?.kind}:${quest?.period_start}`;
      if (!quest?.complete || quest.claimed || asked.current.has(key)) continue;
      // One try per quest while this screen lives: a refusal waits for the next opening.
      asked.current.add(key);
      mutate({ scope, kind: String(quest.kind) });
      return;
    }
  }, [claiming, online, isPending, data, mutate, owner]);
  return { quests: data as PeriodicQuests | null, loading: q.isLoading, failed: q.isError && !data, retry: () => void refetch() };
}
