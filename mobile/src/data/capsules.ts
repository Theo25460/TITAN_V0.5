/* « Lettres à moi-même » (AUD-40): what the server keeps, read by the notebook and by the notifications of their dates (ReminderSync). */
import { queryOptions, useQuery } from "@tanstack/react-query";
import * as api from "./api";
import { useOwner } from "./auth";

export const capsulesKey = (owner: string) => ["capsules", owner] as const;
export const capsulesQuery = (owner: string) => queryOptions({ queryKey: capsulesKey(owner), queryFn: () => api.fetchCapsules(owner), staleTime: 5 * 60_000 });
export function useCapsules() {
  const owner = useOwner();
  return useQuery(capsulesQuery(owner));
}
