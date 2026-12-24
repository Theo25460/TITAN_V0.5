/* What this phone remembers of an athlete's coach (L8), as the website does (js/app/coach-memoire.js): the Profil knows whether there is a
   coach, the Planning puts their portrait on their sessions, without one more call. Only the name of the coach, and the title, sport and
   day of the sessions to come: no message, no instruction, no note. It lives in the query cache under the account's own key, so signing
   out or changing account erases it (data/auth.tsx); a follow that stops takes its sessions with it, and a past day is never shown. */
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { Format } from "../core";

export type CoachMemory = { coaches: { id: string; name: string }[]; sessions: { link: string; title: string; sport: string; day: string; state: "proposed" | "accepted" }[]; /** This account follows athletes. */ space: boolean };
type Link = { id: string; coach_name?: string | null };
type Task = { title: string; sport: string; planned_date: string; status: string };
const DAY = /^\d{4}-\d{2}-\d{2}$/, MAX = 40, COACHES = 5;

export const memoryKey = (owner: string) => ["mon-coach", owner] as const;
const word = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const today = () => Format.dateKey(new Date());

/** Only what is still to come, proposed or accepted. */
const toCome = (list: CoachMemory["sessions"], now: string) => list.filter((s) => DAY.test(s.day) && s.day >= now && (s.state === "proposed" || s.state === "accepted") && s.title && s.sport).slice(0, MAX);

/** links: the follows where this account is the athlete, as the server just gave them. tasks: { link id: proposals } of those just read;
    the others keep theirs. An account without a coach is remembered too: the Profil then offers to invite one. */
export function rememberCoach(qc: QueryClient, owner: string, { links, tasks = {}, space }: { links: readonly Link[]; tasks?: Record<string, readonly Task[]>; space?: boolean }, now = today()) {
  if (!owner || owner.startsWith("guest_")) return;
  const before = qc.getQueryData<CoachMemory>(memoryKey(owner));
  const coaches = links.slice(0, COACHES).map((l) => ({ id: String(l.id), name: word(l.coach_name, 80) }));
  const sessions = coaches.flatMap((c) => tasks[c.id]?.map((x) => ({ link: c.id, title: word(x.title, 100), sport: word(x.sport, 80), day: x.planned_date, state: x.status as "proposed" })) ?? (before?.sessions ?? []).filter((s) => s.link === c.id));
  qc.setQueryData<CoachMemory>(memoryKey(owner), { coaches, sessions: toCome(sessions, now), space: space ?? before?.space ?? false });
}

/** null: this phone does not know yet. Nothing is asked for it. */
export function useCoachMemory(owner: string): CoachMemory | null {
  const { data } = useQuery<CoachMemory>({ queryKey: memoryKey(owner), queryFn: () => Promise.reject(new Error("HELD_ONLY")), enabled: false });
  return data && Array.isArray(data.coaches) ? data : null;
}
export type FromCoach = CoachMemory["sessions"][number] & { coach: string };
/** The sessions of one day, with the name of their coach. */
export const coachSessions = (memory: CoachMemory | null, day: string, now = today()): FromCoach[] =>
  toCome(memory?.sessions ?? [], now).filter((s) => s.day === day).map((s) => ({ ...s, coach: memory?.coaches.find((c) => c.id === s.link)?.name || "" }));
