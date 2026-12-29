/* What Communauté reads besides its main answer (useSocial). Each part has its server flag, closed until the owner opens it: closed,
   nothing is asked. The two shared goals are read when the view that shows them opens, never with the screen. */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import * as api from "../../data/api";
import { flagsQuery, useServerFlag } from "../../data/flags";
import { t } from "../../i18n";
import { errorMessage } from "../../lib/errors";
import { loadGuildChat } from "../../lib/nativeConnections";
import { useOnline } from "../../lib/network";

/** What is not here yet is on its way, or could not be asked: offline, a part never read is said to be missing, never shown as empty. */
type Read = { data: unknown; isError: boolean; isPending: boolean };
const stateOf = (q: Read, online: boolean, open = true) => ({ loading: open && online && q.isPending, failed: open && q.data === undefined && (q.isError || !online) });
/** For a page that exists behind a flag: before the flags have been read, nothing says that what was asked for is gone. */
export function useFlagsState(owner: string) {
  const q = useQuery(flagsQuery(owner));
  return { ...stateOf(q, useOnline()), refetch: q.refetch };
}

export const duoKey = (owner: string) => ["duo", owner] as const;
/** The Duo names a friend and what they do: it is never kept on the phone, and never shown while its state is unknown. */
export function useDuo(owner: string) {
  const online = useOnline();
  const q = useQuery({ queryKey: duoKey(owner), queryFn: () => api.fetchDuo(owner), enabled: online, networkMode: "online", retry: false, staleTime: 0, gcTime: 0 });
  return { data: online && !q.isError ? q.data ?? null : null, known: online && q.isSuccess, failed: online && q.isError, refetch: q.refetch };
}

export const cordeeKey = (owner: string) => ["cordees", owner] as const;
export function useCordees(owner: string) {
  const online = useOnline();
  const open = useServerFlag("screens.cordee");
  const q = useQuery({ queryKey: cordeeKey(owner), queryFn: () => api.fetchCordees(owner), enabled: open && online, retry: false, staleTime: 30_000 });
  return { open, list: open ? q.data?.cordees ?? [] : [], ...stateOf(q, online, open), error: q.error, refetch: q.refetch };
}

export const commonKey = (owner: string) => ["common-quest", owner] as const;
export const worldKey = (owner: string) => ["world-goal", owner] as const;
/** An older server without the function: nothing to show, not a failure. */
const orNone = <V,>(owner: string, name: string) => api.ownerRpc<V>(owner, name, {}).then((v) => v ?? null).catch((e) => { if (api.rpcMissing(e)) return null; throw e; });
/** The quest of the week and the shared goal. */
export function useShared(owner: string) {
  const online = useOnline();
  const questOn = useServerFlag("screens.commonquest"), goalOn = useServerFlag("screens.worldgoal");
  const quest = useQuery({ queryKey: commonKey(owner), queryFn: () => orNone<api.CommonQuest>(owner, "titan_common_quest_v1"), enabled: questOn, retry: false, staleTime: 60_000 });
  const goal = useQuery({ queryKey: worldKey(owner), queryFn: () => orNone<api.WorldGoal>(owner, "titan_world_goal_v1"), enabled: goalOn, retry: false, staleTime: 60_000 });
  const a = stateOf(quest, online, questOn), b = stateOf(goal, online, goalOn);
  return {
    quest: questOn ? quest.data ?? null : null,
    goal: goalOn ? goal.data ?? null : null,
    loading: a.loading || b.loading, failed: a.failed || b.failed,
    refetch: () => Promise.all([questOn ? quest.refetch() : null, goalOn ? goal.refetch() : null]),
  };
}

/** AUD-25: this week and the one before, when they were held and their credits not collected yet. */
export const cadenceKey = (owner: string) => ["cadence-week", owner] as const;
export const cadenceQuery = (owner: string) => ({ queryKey: cadenceKey(owner), queryFn: () => orNone<api.CadenceStatus>(owner, "titan_cadence_week_status_v1"), retry: false, staleTime: 60_000 });
export const heldWeeks = (status: api.CadenceStatus | undefined) => (status ? [{ ...status.current, now: true }, { ...status.previous, now: false }].filter((w) => w.held && !w.claimed) : []);
export function useHeldWeeks(owner: string) {
  const q = useQuery(cadenceQuery(owner));
  return { weeks: heldWeeks(q.data), ...stateOf(q, useOnline()), refetch: q.refetch };
}

export type WeekCheers = { given: string[]; received: { id: string; name: string }[] };
export const weekCheersKey = (owner: string) => ["week-cheers", owner] as const;
/** F11: whom I encouraged this week, and who encourages me. null: this server does not know it yet. Never kept on the phone. */
export function useWeekCheers(owner: string, enabled = true) {
  const online = useOnline();
  const q = useQuery({ queryKey: weekCheersKey(owner), queryFn: () => orNone<WeekCheers>(owner, "titan_week_cheers_v1"), enabled: enabled && online, retry: false, staleTime: 60_000 });
  return { data: q.data ?? null, refetch: q.refetch };
}
export const weekCheer = (owner: string, to: string, on: boolean) => api.ownerRpc<WeekCheers>(owner, "titan_week_cheer_v1", { p_to: to, p_on: on });

export const blocksKey = (owner: string) => ["blocks", owner] as const;
/** The accounts I blocked: they are left out of the team and of its messages. */
export function useBlocked(owner: string, enabled = true) {
  const online = useOnline();
  const q = useQuery({ queryKey: blocksKey(owner), queryFn: () => api.fetchBlocks(owner), enabled: enabled && online, retry: false, staleTime: 60_000 });
  return useMemo(() => new Set((q.data ?? []).map((b) => b.id)), [q.data]);
}

/** The name and the code of my team: the answer of the week has neither. */
export const teamKey = (owner: string, team: string | null) => ["guild-identity", owner, team] as const;
export function useTeam(owner: string, team: string | null) {
  const q = useQuery({ queryKey: teamKey(owner, team), queryFn: () => api.fetchGuildIdentity(owner), enabled: !!team, staleTime: 10 * 60_000 });
  return { data: q.data && q.data.id === team ? q.data : null, failed: q.isError, refetch: q.refetch };
}

/** The messages of the team. They fade on the server after 72 hours, so they are never kept on the phone (data/queryClient.ts). */
export const chatKey = (owner: string, team: string | null) => ["team-chat", owner, team] as const;
export function useTeamChat(owner: string, team: string | null, open: boolean) {
  const online = useOnline();
  const q = useQuery({ queryKey: chatKey(owner, team), queryFn: () => loadGuildChat(owner), enabled: open && online && !!team, retry: false, staleTime: 30_000 });
  return { data: open ? q.data ?? null : null, failed: stateOf(q, online, open && !!team).failed, refetch: q.refetch };
}

export const clubsKey = (owner: string) => ["clubs", owner] as const;
/** Behind screens.clubs: closed, nothing is read. A club gives a number of members, never one of them. */
export function useClubs(owner: string) {
  const online = useOnline();
  const open = useServerFlag("screens.clubs");
  const q = useQuery({ queryKey: clubsKey(owner), queryFn: () => api.fetchClubs(owner), enabled: open && online, retry: false, staleTime: 60_000 });
  return { open, list: open ? q.data ?? [] : [], ...stateOf(q, online, open), refetch: q.refetch };
}

/* i18n-dynamic: "community.refusal." (one sentence per server refusal code) */
const CODES = ["LINK_INVALID", "LINK_OWN_CHALLENGE", "LINK_OWN", "LINK_LIMIT_5", "CHALLENGE_FULL", "CHALLENGE_LIMIT", "ACCOUNT_SUSPENDED", "SOCIAL_RATE_LIMIT", "FEATURE_DISABLED", "CORDEE_LIMIT_3", "CORDEE_INVITEES", "WEEK_CHEER_GONE"] as const;
/** The server's refusal in a sentence; anything else is the usual text. */
export function refusal(e: unknown): string {
  const raw = String((e as { message?: string })?.message ?? e ?? "");
  const code = CODES.find((k) => raw.includes(k));
  return code ? t(`community.refusal.${code}`) : errorMessage(e);
}
