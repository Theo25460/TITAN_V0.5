/* Server feature flags for the signed-in account (public.titan_feature_flags_v1, resolved per account with its rollout).
   A flag that is absent, unreadable or offline reads as closed: new social features stay hidden until the owner opens them. */
import { useQuery } from "@tanstack/react-query";
import { ownerRpc } from "./api";
import { useOwner } from "./auth";

/** B2 navigation A of B1 (Accueil, Journal, Séance, Aventure, Communauté; « Toutes les fonctions »). Closed by default: opening it
    is the owner's decision, on the server. */
export const NAV_B1_FLAG = "screens.nav_b1";

export const flagsKey = (owner: string) => ["server-flags", owner] as const;

/** `enabled: false` reads nothing from the server (and answers false): for a feature this build does not contain at all. */
/** Every server flag of the account at once (closed while unknown): for lists that hide what a closed flag hides. */
export function useServerFlags(): (key: string) => boolean {
  const owner = useOwner();
  const q = useQuery({
    queryKey: flagsKey(owner),
    queryFn: () => ownerRpc<{ flags?: Record<string, boolean> }>(owner, "titan_feature_flags_v1", {}),
    staleTime: 10 * 60_000,
    retry: false,
  });
  const flags = q.data?.flags;
  return (key: string) => flags?.[key] === true;
}

export function useServerFlag(key: string, enabled = true): boolean {
  const owner = useOwner();
  const q = useQuery({
    queryKey: flagsKey(owner),
    queryFn: () => ownerRpc<{ flags?: Record<string, boolean> }>(owner, "titan_feature_flags_v1", {}),
    staleTime: 10 * 60_000,
    retry: false,
    enabled,
  });
  return enabled && q.data?.flags?.[key] === true;
}
