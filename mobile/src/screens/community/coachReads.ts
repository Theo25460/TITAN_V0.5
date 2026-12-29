/* What « Mon coach » and « Espace coach » read, and the words of a date, a measure or a refusal (L8). A follow can be stopped from the
   other side at any moment: nothing read here is written on the phone (data/queryClient.ts), only the short memory of
   data/coachMemory.ts. Rights, sharing and limits are the server's; the same calls as the website (js/app/coach-lectures.js). */
import { type InfiniteData, infiniteQueryOptions, type QueryClient, queryOptions, useInfiniteQuery, useQueries, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Format, Sports, Training } from "../../core";
import type { AthleteInbox } from "../../core/coachFollowup";
import { type Attempt, CoachAgain } from "../../core/coachReprise";
import { CoachBoard, type PlannedTask, type Week } from "../../core/coachTableau";
import { type BoardRow, CoachToDo } from "../../core/coachTraiter";
import type { TrainingLog } from "../../core/types";
import { coachFollowup, coachPlanned, ownerRpc, rpcMissing } from "../../data/api";
import { rememberCoach, type Unread, unreadOf, useCoachMemory } from "../../data/coachMemory";
import { useServerFlag } from "../../data/flags";
import { formatDate, getLocale, hasMessage, t } from "../../i18n";
import { useOnline } from "../../lib/network";
import { dateDe, jourLong, majuscule } from "../../lib/prevoir";
import { useMessage } from "../../ui/Message";

export type CoachLink = {
  id: string; athlete_id: string; athlete_name: string; coach_id: string; coach_name: string; paused: boolean; sport?: string | null;
  since_date?: string; accepted_at?: string; share_details?: boolean; share_notes?: boolean; /** The effort, from 1 to 10: closed until the athlete opens it for this coach. */ share_effort?: boolean; revision?: number;
};
export type CoachSnapshot = { owner: string; capacity?: number; seatsUsed?: number; plan?: { plan: "coach" | "coach_pro"; seats?: number } | null; links: CoachLink[]; /** This server knows the sharing of the effort. Without it, the effort never leaves. */ effort?: boolean };
export type Task = { id: string; status: "proposed" | "accepted" | "completed" | "declined" | "cancelled"; sport: string; title: string; planned_date: string; moved_date?: string | null; instructions?: string | null; revision: number; created_at: string };
export type CoachMessage = { id: string; body: string; at: string; mine: boolean; read?: boolean; feedback_id?: string | null };
export type Checkin = { week: string; scores?: Record<string, number> | null; note?: string | null; shared?: boolean };
export type SharedSession = Pick<TrainingLog, "id" | "sport" | "date" | "val" | "unit"> & { details?: Partial<TrainingLog["details"]> | null };
export type Side = "athlete" | "coach";
type Page<R> = { revision?: number; total: number; rows: R[] };

/* ---------- Words ---------- */
/* i18n-dynamic: "coach.refus." (the refusals of the server, listed by __tests__/coachTextes.test.ts from the migrations, and autre) */
export function coachRefusal(e: unknown): string {
  const code = String((e as { message?: unknown } | null)?.message ?? "");
  return /^[A-Z_]+$/.test(code) && hasMessage(`coach.refus.${code}`) ? t(`coach.refus.${code as "AUTH_REQUIRED"}`) : t("coach.refus.autre");
}
/** Never the name of a place kept for nobody: an account without a name is « Compte TITAN ». */
/** The other person of a follow: their portrait is the mountain of their identifier, the same as in Communauté. */
export const otherOf = (link: CoachLink, side: Side) => (side === "coach" ? link.athlete_id : link.coach_id);
export const nameOf = (link: CoachLink, side: Side) => (side === "coach" ? link.athlete_name : link.coach_name) || t("coach.personne");
const first = (s: string) => (getLocale() === "fr" ? s.replace(/^1 /, "1er ") : s);
/** « 24 décembre », with the year when it is another one. */
export function dayOf(v?: string | null): string {
  if (!v) return "";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? dateDe(v) : new Date(v);
  return Number.isNaN(d.getTime()) ? "" : first(formatDate(d, { day: "numeric", month: "long", ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: "numeric" }) }));
}
/** « demain », « samedi 26 décembre »: a session to come. */
export function planned(day: string, now = new Date()): string {
  if (day === Format.dateKey(now)) return t("coach.aujourdhui");
  return day === Format.dateKey(Format.addDays(now, 1)) ? t("coach.demain") : jourLong(day);
}
/** « Hier à 18:42 »: the time of a message. */
export const momentOf = (iso: string) => t("coach.le", { jour: majuscule(Format.relativeDay(iso)), heure: Format.time(iso).replace(/^0/, "") });
/** « 8 km, 45 min »: what a shared session says of itself, nothing guessed. */
export function measureOf(s: SharedSession): string {
  const minutes = Training.duration(s as TrainingLog);
  const said = s.unit === "km" ? Format.distance(s.val) : s.unit === "min" ? Format.duration(s.val) : s.unit === "saut" ? t("session.row.jumps", { count: Number(s.val) }) : `${Format.number(s.val)} ${s.unit || ""}`.trim();
  return [said === "—" ? "" : said, minutes && s.unit !== "min" ? Format.duration(minutes) : ""].filter(Boolean).join(", ");
}
export const sportName = (sport?: string | null) => (sport ? Sports.label(sport) : t("coach.tousSports"));
/** The server counts its days in universal time: the bounds sent to it are written the same way (the website's borne()). */
export const serverDay = (d: number | Date = Date.now()) => new Date(d).toISOString().slice(0, 10);

/* ---------- Who follows whom ---------- */
/** Who sees the coach space: an account with a Coach offer, or following at least one athlete whose share is active. */
export const isCoach = (owner: string, s: CoachSnapshot | null | undefined) => !!s && (!!s.plan || s.links.some((l) => l.coach_id === owner && !l.paused));
/** B2 C2-09: the follows of this coach that are paused (an offer that ended, places exceeded). Nothing is deleted; they resume on their own. */
export const pausedFollows = (owner: string, s: CoachSnapshot | null | undefined) => (s ? s.links.filter((l) => l.coach_id === owner && l.paused).length : 0);
/** B2 C2-09: also offered to a coach whose follows are all paused, who reads there that state and its way out. */
export const hasCoachSpace = (owner: string, s: CoachSnapshot | null | undefined) => isCoach(owner, s) || pausedFollows(owner, s) > 0;
export const linksOf = (owner: string, s: CoachSnapshot | null | undefined, side: Side) => (s?.links ?? []).filter((l) => (side === "coach" ? l.coach_id : l.athlete_id) === owner);

/* ---------- Reads ---------- */
/** Kept a few minutes in memory, never on the phone; signing out or changing account empties it by its second word (data/auth.tsx). */
export const coachingKey = (owner: string, ...rest: string[]) => ["coaching", owner, ...rest] as const;
const HELD = { retry: false, staleTime: 30_000, gcTime: 5 * 60_000 } as const;
export const portal = <T,>(owner: string, action: string, data: Record<string, unknown> = {}) => ownerRpc<T>(owner, "titan_coach_portal", { p_action: action, p_data: data });
/** « C'est elle »: this session of the log is the one the coach suggested. The person has said it, never TITAN. */
export async function linkSession(owner: string, followup: boolean, x: Pick<Task, "id" | "revision">, session: string) {
  if (!followup) return portal(owner, "assignment_status", { id: x.id, revision: x.revision, status: "completed", session_id: session });
  const r = await coachFollowup<{ ok?: boolean; code?: string } | null>(owner, "link", { id: x.id, revision: x.revision, session_id: session });
  if (r && r.ok === false) throw new Error(r.code);
  return r;
}
const signedIn = (owner: string) => !!owner && !owner.startsWith("guest_");
/** Read again: the follows of this account, or one part of one follow. */
export const refresh = (qc: QueryClient, owner: string, ...rest: string[]) => qc.invalidateQueries({ queryKey: coachingKey(owner, ...rest) });

export const followsQuery = (qc: QueryClient, owner: string) => queryOptions({
  queryKey: coachingKey(owner, "suivis"), ...HELD,
  queryFn: async () => {
    const s = await portal<CoachSnapshot>(owner, "snapshot");
    if (s?.owner !== owner || !Array.isArray(s.links)) throw new Error("AUTH_REQUIRED");
    // Signed out meanwhile, this read left the cache with everything of the account: nothing is written again after it.
    if (qc.getQueryState(coachingKey(owner, "suivis"))) rememberCoach(qc, owner, { links: linksOf(owner, s, "athlete"), space: hasCoachSpace(owner, s) });
    return s;
  },
});
export function useFollows(owner: string) {
  const online = useOnline(), qc = useQueryClient();
  const q = useQuery({ ...followsQuery(qc, owner), enabled: online && signedIn(owner) });
  return { data: q.data, failed: q.isError && !q.data, error: q.error, reading: q.isFetching, refetch: q.refetch };
}

export const unreadQuery = (owner: string) => queryOptions({ queryKey: coachingKey(owner, "nonlus"), queryFn: async () => (await ownerRpc<Record<string, number> | null>(owner, "titan_coach_unread_v1", {})) ?? {}, ...HELD });
/** { link id: how many messages wait }. false: it could not be read. */
export function useUnread(owner: string, enabled = true) {
  const online = useOnline(), open = useServerFlag("screens.coachtools");
  const q = useQuery({ ...unreadQuery(owner), enabled: online && open && enabled && signedIn(owner) });
  return { data: q.data, failed: q.isError && !q.data, loading: q.isLoading };
}
/** Who wrote, on the Accueil and behind the bell (F3). Read only on a phone that knows a coach or somebody to follow. */
export function useWaitingMessages(owner: string, ready = true): Unread {
  const memory = useCoachMemory(owner), known = !!memory && (memory.space || memory.coaches.length > 0), { data } = useUnread(owner, ready && known);
  return useMemo(() => unreadOf(memory, known ? data : null), [memory, known, data]);
}

/* ---------- All the athletes at once (F3) ---------- */
/** { link id: the date of the last shared session, or null }, in one read. It is before reading anybody's sessions that a coach must know who
    has none any more. undefined: no answer yet, or a server that does not have this function: the order of before stays, without asking again. */
export function useLastSessions(owner: string, enabled: boolean) {
  const online = useOnline();
  const q = useQuery({
    queryKey: coachingKey(owner, "dernieres"), ...HELD, enabled: enabled && online && signedIn(owner), staleTime: (x) => (x.state.data === null ? Infinity : HELD.staleTime),
    queryFn: async () => { try { const r = await ownerRpc<Record<string, string | null> | null>(owner, "titan_coach_last_sessions_v1", {}); return r && typeof r === "object" && !Array.isArray(r) ? r : null; } catch (e) { if (rpcMissing(e)) return null; throw e; } },
  });
  return { data: q.data ?? undefined, loading: q.isLoading, /** The server does not have it: useRecentSessions takes over. */ missing: q.data === null };
}
/** What is planned with each athlete since the oldest week shown: { link id: sessions }. undefined: not read. */
export function usePlannedAll(owner: string, links: readonly CoachLink[]) {
  const online = useOnline(), ids = links.filter((l) => !l.paused).map((l) => l.id).sort(), from = CoachBoard.debut();
  const q = useQuery({ queryKey: coachingKey(owner, "prevues", from, ids.join()), ...HELD, enabled: online && !!ids.length && signedIn(owner), queryFn: () => coachPlanned(owner, ids, from) });
  const data = useMemo(() => {
    if (!q.data) return undefined;
    const by: Record<string, PlannedTask[]> = {};
    for (const x of q.data) (by[x.link_id] ??= []).push(x);
    return by;
  }, [q.data]);
  return { data, loading: q.isLoading };
}
/* ---------- « À traiter » (N9) ---------- */
type Board = { owner: string; rows: Record<string, BoardRow> };
const boardKey = (owner: string) => coachingKey(owner, "traiter", Format.dateKey(new Date()));
/** Every athlete in one read, behind screens.coach_board. open: this screen is the one to show; a server without the function, or a flag it closed,
    leaves the screen of before, without asking again. */
export function useBoard(owner: string, enabled: boolean) {
  const online = useOnline(), flag = useServerFlag("screens.coach_board");
  const q = useQuery({
    queryKey: boardKey(owner), ...HELD, enabled: enabled && flag && online && signedIn(owner), staleTime: (x) => (x.state.data === null ? Infinity : HELD.staleTime),
    queryFn: async (): Promise<Board | null> => {
      try {
        const r = await ownerRpc<Board | null>(owner, "titan_coach_board_v1", { p_data: { days: CoachToDo.bornes() } });
        if (r?.owner !== owner || !r.rows || typeof r.rows !== "object") throw new Error("AUTH_REQUIRED");
        return r;
      } catch (e) { if (rpcMissing(e) || (e as { message?: unknown } | null)?.message === "FEATURE_DISABLED") return null; throw e; }
    },
  });
  return { open: enabled && flag && q.data !== null, rows: q.data?.rows, failed: q.isError && !q.data, away: !online && !q.data, refetch: q.refetch };
}
/** « C'est vu »: kept by the server for the other devices, and the line leaves here at once. It comes back if the facts change. */
export async function seenSignal(qc: QueryClient, owner: string, link: string, key: string, seen = true) {
  await ownerRpc(owner, "titan_coach_board_seen_v1", { p_link: link, p_key: key, p_seen: seen });
  qc.setQueryData<Board | null>(boardKey(owner), (b) => {
    const row = b?.rows[link], others = (row?.seen ?? []).filter((k) => k !== key);
    return b && row ? { ...b, rows: { ...b.rows, [link]: { ...row, seen: seen ? [...others, key] : others } } } : b;
  });
}

/** Never more than three reads at the same time. */
const AT_ONCE = 3;
let running = 0;
const line: (() => void)[] = [];
async function inTurn<T>(read: () => Promise<T>): Promise<T> {
  while (running >= AT_ONCE) await new Promise<void>((go) => { line.push(go); });
  running++;
  try { return await read(); } finally { running--; line.shift()?.(); }
}
/** The week that is over, for these athletes, on Monday and Tuesday only: { link id: minutes and sessions }. ready: it is known who comes
    first, so nobody is read for nothing. */
export function usePastWeeks(owner: string, links: readonly CoachLink[], ready: boolean): Record<string, Week> {
  const online = useOnline(), now = new Date(), open = ready && CoachBoard.passee(now) && online && signedIn(owner);
  const monday = Format.addDays(Format.weekStart(now), -7), from = serverDay(monday), to = serverDay(now);
  return useQueries({
    queries: links.map((l) => ({
      queryKey: coachingKey(owner, l.id, "semaine", from), ...HELD, enabled: open && !l.paused,
      queryFn: () => inTurn(() => portal<Page<SharedSession> | null>(owner, "sessions", { link_id: l.id, from_date: l.since_date && l.since_date > from ? l.since_date : from, to_date: to, offset: 0 })),
    })),
    combine: (all) => Object.fromEntries(all.flatMap((q, i) => (q.data ? [[links[i]!.id, CoachBoard.semaineDe(q.data.rows ?? [], 1, now)]] : []))),
  });
}
/** Without titan_coach_last_sessions_v1, the last shared sessions of these athletes, the newest first (F38, as js/app/coach-lectures.js does):
    { link id: sessions of the last year }. Athletes that are not read are not in it, and nothing is said of them. */
export function useRecentSessions(owner: string, links: readonly CoachLink[], enabled: boolean): Record<string, SharedSession[]> {
  const online = useOnline(), now = Date.now(), to = serverDay(now), ago = serverDay(now - 365 * 86_400_000);
  return useQueries({
    queries: links.map((l) => ({
      queryKey: coachingKey(owner, l.id, "recentes", to), ...HELD, enabled: enabled && online && signedIn(owner) && !l.paused,
      queryFn: () => inTurn(() => portal<Page<SharedSession> | null>(owner, "sessions", { link_id: l.id, from_date: l.since_date && l.since_date > ago ? l.since_date : ago, to_date: to, offset: 0 })),
    })),
    combine: (all) => Object.fromEntries(all.flatMap((q, i) => (q.data ? [[links[i]!.id, q.data.rows ?? []]] : []))),
  });
}
/** Every session suggested in a follow, and every session shared over a period, page after page, read now. */
async function every<R extends { id: string }>(owner: string, action: "assignments" | "sessions", data: Record<string, unknown>, pages?: number) {
  let total = 0;
  const rows = await CoachAgain.toutes<R>(async (offset) => { const r = await portal<Page<R> | null>(owner, action, { ...data, offset }); total = Number(r?.total) || 0; return r; }, pages);
  return { total, rows: unique(rows) };
}
export const everyTask = (owner: string, link: string) => every<Task>(owner, "assignments", { link_id: link });
export const everyShared = (owner: string, link: string, from: string, to: string) => every<SharedSession>(owner, "sessions", { link_id: link, from_date: from, to_date: to }, 13);

/** The instructions of one session, as the coach wrote them, read now and never written on the phone. null: it is no longer in the follow. */
export function useInstructions(owner: string, link: string, id: string) {
  const online = useOnline();
  const q = useQuery({
    queryKey: coachingKey(owner, link, "consignes", id), ...HELD, enabled: online && !!link && !!id && signedIn(owner),
    queryFn: async (): Promise<string | null> => {
      for (let page = 0, offset = 0; page < 4; page++) {
        const r = await portal<Page<Task> | null>(owner, "assignments", { link_id: link, offset }), rows = r?.rows ?? [], x = rows.find((y) => y.id === id);
        if (x) return String(x.instructions ?? "").trim();
        offset += rows.length;
        if (!rows.length || offset >= Number(r?.total ?? 0)) break;
      }
      return null;
    },
  });
  return { text: q.data, failed: q.isError && q.data === undefined, away: !online && q.data === undefined, refetch: q.refetch };
}

const unique = <R extends { id: string }>(rows: R[]) => [...new Map(rows.map((r) => [r.id, r])).values()];

/** The sharing changed since the follow was read: the follow, then the parts read with the old one, are read again, once. */
function useSameRevision(owner: string, link: CoachLink | null, revision: number | undefined) {
  const qc = useQueryClient(), asked = useRef("");
  useEffect(() => {
    if (!link || revision === undefined || link.revision === undefined || revision === link.revision) return;
    const pair = `${link.id}:${link.revision}:${revision}`;
    if (asked.current === pair) return;
    asked.current = pair;
    void refresh(qc, owner, "suivis");
    void refresh(qc, owner, link.id);
  }, [qc, owner, link, revision]);
}

/** Pages of a hundred at most, asked one after the other with « offset ». */
const pagesQuery = <R extends { id: string }>(owner: string, id: string, part: string, action: "assignments" | "sessions", data: Record<string, unknown>) => infiniteQueryOptions({
  queryKey: coachingKey(owner, id, part), initialPageParam: 0, ...HELD,
  queryFn: async ({ pageParam }): Promise<Page<R>> => {
    const r = await portal<Page<R> | null>(owner, action, { link_id: id, ...data, offset: pageParam });
    return { revision: r?.revision, total: Number(r?.total) || 0, rows: r?.rows ?? [] };
  },
  getNextPageParam: (last, all) => { const read = all.reduce((n, p) => n + p.rows.length, 0); return last.rows.length && read < last.total ? read : undefined; },
});
/** away: no network, and this part was never read. The screen says so; bars that move would wait for nothing. */
function usePages<R extends { id: string }>(owner: string, link: CoachLink | null, part: string, action: "assignments" | "sessions", data: Record<string, unknown>, enabled: boolean) {
  const online = useOnline();
  const q = useInfiniteQuery({ ...pagesQuery<R>(owner, link?.id ?? "", part, action, data), enabled: enabled && online && !!link && !link.paused });
  const rows = useMemo(() => (q.data ? unique(q.data.pages.flatMap((p) => p.rows)) : undefined), [q.data]);
  useSameRevision(owner, link, q.data?.pages.at(-1)?.revision);
  return { rows, total: q.data?.pages.at(-1)?.total ?? 0, more: q.hasNextPage, next: () => { void q.fetchNextPage(); }, loadingMore: q.isFetchingNextPage, failed: q.isError && !q.data, away: !online && !q.data, refetch: q.refetch };
}
export const tasksQuery = (owner: string, link: string) => pagesQuery<Task>(owner, link, "seances", "assignments", {});
/** The proposals of every follow at once, behind screens.coach_followup. The bell (data/inbox.ts) looks at its last answer without asking. */
export const proposalsQuery = (owner: string) => queryOptions({ queryKey: ["coach-followup", owner] as const, queryFn: () => coachFollowup<AthleteInbox>(owner, "athlete"), retry: false, staleTime: 30_000 });
export const useTasks = (owner: string, link: CoachLink | null, enabled = true) => usePages<Task>(owner, link, "seances", "assignments", {}, enabled);
/** The exact list of a period: asked for only once somebody opens it. */
export const useShared = (owner: string, link: CoachLink | null, from: string, to: string, enabled: boolean) => usePages<SharedSession>(owner, link, `partage:${from}:${to}`, "sessions", { from_date: from, to_date: to }, enabled);

type Talk = { rows: CoachMessage[]; more: boolean };
/** whole: the screen shows every message it reads, and the way to the ones before. */
export function useMessages(owner: string, link: CoachLink | null, { whole = false, focused = true }: { whole?: boolean; focused?: boolean } = {}) {
  const online = useOnline(), open = useServerFlag("screens.coachtools"), id = link?.id ?? "", qc = useQueryClient();
  const q = useInfiniteQuery({
    queryKey: coachingKey(owner, id, "messages"), initialPageParam: null as string | null, enabled: open && online && !!link && !link.paused, ...HELD,
    queryFn: async ({ pageParam }): Promise<Talk> => { const r = await ownerRpc<Partial<Talk> | null>(owner, "titan_coach_messages_v1", { p_link: id, p_before: pageParam }); return { rows: r?.rows ?? [], more: !!r?.more }; },
    getNextPageParam: (last) => (last.more && last.rows[0] ? last.rows[0].at : undefined),
  });
  const rows = useMemo(() => (q.data ? unique([...q.data.pages].reverse().flatMap((p) => p.rows)) : undefined), [q.data]);
  // The oldest message that was new on arrival: the conversation shows everything from there, even once it is read.
  const fresh = rows?.find((m) => !m.mine && !m.read), from = useRef<CoachMessage | null>(null);
  if (from.current && !rows?.some((m) => m.id === from.current?.id)) from.current = null;
  if (fresh && (!from.current || fresh.at < from.current.at)) from.current = fresh;
  // Shown, therefore read: the server is told once per message, only when one of the other side was still new. It marks the whole follow:
  // when new messages may remain before the page received, it waits until the whole conversation is open.
  const siens = rows?.filter((m) => !m.mine) ?? [], newest = siens.filter((m) => !m.read).at(-1)?.id, told = useRef("");
  const hidden = !whole && !!q.hasNextPage && !siens.some((m) => m.read);
  useEffect(() => {
    if (!newest || !online || !focused || hidden || told.current === newest) return;
    told.current = newest;
    ownerRpc(owner, "titan_coach_messages_read_v1", { p_link: id }).then(() => {
      qc.setQueryData<Record<string, number>>(unreadQuery(owner).queryKey, (n) => (n && id in n ? Object.fromEntries(Object.entries(n).filter(([k]) => k !== id)) : n));
      void refresh(qc, owner, "traiter");
    }).catch(() => {});
  }, [newest, online, focused, hidden, owner, id, qc]);
  return { open, rows, from: from.current?.id, more: q.hasNextPage, next: () => { void q.fetchNextPage(); }, loadingMore: q.isFetchingNextPage, failed: q.isError && !q.data, away: !online && !q.data, refetch: q.refetch };
}

/** A message leaves once. A lost answer does not say whether it arrived: before the same words leave again, the conversation is read, and a message
    of mine that was not known before the first try is enough. The try is kept with what was read of this follow, and leaves with it. */
export async function sendWords(qc: QueryClient, owner: string, link: string, body: string) {
  const key = coachingKey(owner, link, "essai"), before = qc.getQueryData<Attempt>(key);
  if (before?.dit === body) {
    const r = await ownerRpc<Partial<Talk> | null>(owner, "titan_coach_messages_v1", { p_link: link, p_before: null });
    if (CoachAgain.dejaParti(before, r?.rows ?? [])) return qc.removeQueries({ queryKey: key });
  } else {
    const read = qc.getQueryData<InfiniteData<Talk>>(coachingKey(owner, link, "messages"));
    qc.setQueryData<Attempt>(key, { dit: body, le: Date.now(), sus: (read?.pages ?? []).flatMap((p) => p.rows).filter((m) => m.mine).map((m) => m.id) });
  }
  await ownerRpc(owner, "titan_coach_message_send_v1", { p_link: link, p_body: body });
  qc.removeQueries({ queryKey: key });
}

export function useCheckins(owner: string, link: CoachLink | null, enabled = true) {
  const online = useOnline(), open = useServerFlag("screens.coachtools"), id = link?.id ?? "";
  const q = useQuery({ queryKey: coachingKey(owner, id, "points"), queryFn: async () => (await ownerRpc<{ rows?: Checkin[] } | null>(owner, "titan_coach_checkins_v1", { p_link: id }))?.rows ?? [], enabled: enabled && open && online && !!link && !link.paused, ...HELD });
  return { open, rows: q.data, failed: q.isError && !q.data, away: !online && !q.data, refetch: q.refetch };
}

/* ---------- The agreement ---------- */
/** What each answer opens, and nothing more; the detail (day, sport, loads) is then set in « Ce que mon coach voit ». */
export const SHARES = { seances: { share_details: false, share_notes: false }, ressenti: { share_details: false, share_notes: true } } as const;
export type Share = keyof typeof SHARES;
/** The one place where this account accepts a coach: the code, the day it starts, the choice, the explicit consent. */
export const acceptCoach = (owner: string, token: string, choice: Share, since = serverDay()) =>
  portal<{ id?: string } | null>(owner, "accept", { token, since_date: since, sport: null, ...SHARES[choice], consent: true });

/** This follow as it was read last. The server refuses what starts from an older version; a follow that is gone says so. */
export function freshLink(qc: QueryClient, owner: string, id: string): CoachLink {
  const link = qc.getQueryData<CoachSnapshot>(coachingKey(owner, "suivis"))?.links.find((l) => l.id === id);
  if (!link) throw new Error("SHARING_UNAVAILABLE");
  return link;
}

/* ---------- One gesture ---------- */
const MOVED = ["COACH_CONFLICT", "INVALID_TRANSITION"];
/** Sends one thing: it needs the network, a second tap while it runs is the same gesture, another gesture waits for its turn, and what the
    server changed is read again.
    Gives back the sentence of a refusal, empty when it is done: a sheet shows it itself, a screen says it. */
export function useGesture(owner: string) {
  const qc = useQueryClient(), online = useOnline(), say = useMessage();
  const running = useRef<{ id: string; end: Promise<string> } | null>(null), [busy, setBusy] = useState("");
  // The other side moved first: the screen is read again before the button answers, so that the next try starts from the right version.
  const run = useCallback((id: string, send: () => Promise<unknown>, { done = "", read = [["suivis"]] }: { /** Said when it is done. */ done?: string; /** The parts read again. */ read?: string[][] } = {}): Promise<string> => {
    const before = running.current;
    if (before) return before.id === id ? before.end : before.end.then(() => run(id, send, { done, read }));
    if (!online) return Promise.resolve(t("community.offline"));
    setBusy(id);
    const again = () => Promise.all(read.map((part) => refresh(qc, owner, ...part))).catch(() => {});
    const going = (async () => {
      try {
        await send();
        if (done) say({ text: done });
        return "";
      } catch (e) {
        if (MOVED.includes(String((e as { message?: unknown } | null)?.message))) await again();
        return coachRefusal(e);
      } finally { running.current = null; setBusy(""); void again(); }
    })();
    running.current = { id, end: going };
    return going;
  }, [online, owner, qc, say]);
  return { run, busy, online, say };
}
