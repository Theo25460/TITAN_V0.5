/* Server feature flags for the signed-in account (public.titan_feature_flags_v1, resolved per account with its rollout).
   A flag that is absent, unreadable or offline reads as closed: new social features stay hidden until the owner opens them. */
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ownerRpc } from "./api";
import { useOwner } from "./auth";

export const flagsKey = (owner: string) => ["server-flags", owner] as const;
export const flagsQuery = (owner: string) => queryOptions({
  queryKey: flagsKey(owner),
  queryFn: () => ownerRpc<{ flags?: Record<string, boolean> }>(owner, "titan_feature_flags_v1", {}),
  staleTime: 10 * 60_000,
  retry: false,
});

const REPLACED = ["screens.atlas", "screens.hameau", "screens.trouvailles"];
/** What a flag says. The village has taken the place of the Atlas, the hamlet and the finds: while it is open, those three are closed everywhere, whatever they say. */
export const flagIn = (flags: Record<string, boolean> | undefined, key: string): boolean =>
  flags?.[key] === true && !(flags["screens.village"] === true && REPLACED.includes(key));

/** `enabled: false` reads nothing from the server (and answers false): for a feature this build does not contain at all. */
/** Every server flag of the account at once (closed while unknown): for lists that hide what a closed flag hides. */
export function useServerFlags(): (key: string) => boolean {
  const owner = useOwner();
  const q = useQuery(flagsQuery(owner));
  const flags = q.data?.flags;
  return (key: string) => flagIn(flags, key);
}

export function useServerFlag(key: string, enabled = true): boolean {
  const owner = useOwner();
  const q = useQuery({ ...flagsQuery(owner), enabled });
  return enabled && flagIn(q.data?.flags, key);
}
/** The same answer, for what is drawn on top of a screen: it reads what the app already has and asks the server for nothing more. */
export function useFlagConnu(key: string): boolean {
  const owner = useOwner(), q = useQuery({ ...flagsQuery(owner), enabled: false });
  return flagIn(q.data?.flags, key);
}
