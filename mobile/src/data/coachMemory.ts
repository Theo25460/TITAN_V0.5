/* What this phone remembers of an athlete's coach (L8), as the website does (js/app/coach-memoire.js): the Profil knows whether there is a
   coach, the Planning puts their portrait on their sessions, without one more call. Only the name of the coach, the title, sport and day of
   the sessions to come, and the line of the planning where each one was put: no message, no instruction, no note. It lives in the query
   cache under the account's own key, so signing out or changing account erases it (data/auth.tsx); a follow that stops takes its sessions
   with it, and a past day is never shown. */
import { useQuery, type QueryClient } from "@tanstack/react-query";
import { Format, type Schedule, WeekPlan } from "../core";
import { type JourLu, Prevision, type Prevue } from "../core/planning";

/** placed: TITAN wrote this line; otherwise it was already there, under the title of the coach (sure). born: the instant the line was born,
    which follows it. Before F3, a session of the coach took the first line of the same sport that day, whatever its title: those links,
    neither placed nor sure, are not read any more. */
export type CoachLine = { id: string; born: string; placed: boolean; sure?: true };
export type CoachSession = { id: string; link: string; title: string; sport: string; day: string; state: "proposed" | "accepted" | "cancelled" | "declined"; line?: CoachLine };
export type CoachMemory = { coaches: { id: string; name: string }[]; sessions: CoachSession[]; /** This account follows athletes. */ space: boolean };
type Link = { id: string; coach_name?: string | null; paused?: boolean };
type Task = { id: string; title: string; sport: string; planned_date: string; moved_date?: string | null; status: string };
/** The day of a session of the coach: the one the athlete moved it to, otherwise the coach's. */
export const dayOf = (x: Pick<Task, "planned_date" | "moved_date">) => x.moved_date || x.planned_date;
const DAY = /^\d{4}-\d{2}-\d{2}$/, LINE = /^\d{4}-\d{2}-\d{2}\/[0-6]$/, MAX = 40, COACHES = 5, FOLLOWED = -35;

export const memoryKey = (owner: string) => ["mon-coach", owner] as const;
const word = (v: unknown, n: number) => (typeof v === "string" ? v.trim().slice(0, n) : "");
const today = () => Format.dateKey(new Date());
const nobody = (owner: string) => !owner || owner.startsWith("guest_");

const trusted = (l?: CoachLine): CoachLine | undefined => (l && LINE.test(l.id) && (l.placed || l.sure) ? l : undefined);
const read = ({ line, ...s }: CoachSession): CoachSession => { const l = trusted(line); return l ? { ...s, line: l } : s; };
/** The sessions to come, proposed or accepted. One that was put on the planning stays a little after its day: its line may have gone
    further. Cancelled, it waits until its line is taken away (tidyCoach). */
const keep = (list: CoachSession[], now: string) => list.map(read).filter((s) => DAY.test(s.day) && s.title && s.sport
  && ((s.day >= now && (s.state === "proposed" || s.state === "accepted")) || (!!s.line && ["accepted", "cancelled", "declined"].includes(s.state) && s.day >= WeekPlan.addDays(now, FOLLOWED)))).slice(0, MAX);

/** links: the follows where this account is the athlete, as the server just gave them. tasks: { link id: proposals } of those just read;
    the others keep theirs, except what waits for an answer in a paused follow, that nobody can give any more. An account without a coach
    is remembered too: the Profil then offers to invite one. */
export function rememberCoach(qc: QueryClient, owner: string, { links, tasks = {}, space }: { links: readonly Link[]; tasks?: Record<string, readonly Task[]>; space?: boolean }, now = today()) {
  if (nobody(owner)) return;
  const before = qc.getQueryData<CoachMemory>(memoryKey(owner)), known = before?.sessions ?? [];
  const paused = new Set(links.filter((l) => l.paused).map((l) => String(l.id)));
  const coaches = links.slice(0, COACHES).map((l) => ({ id: String(l.id), name: word(l.coach_name, 80) }));
  const sessions = coaches.flatMap((c) => tasks[c.id]?.map((x): CoachSession => {
    const line = known.find((s) => s.id === x.id)?.line;
    return { id: String(x.id), link: c.id, title: word(x.title, 100), sport: word(x.sport, 80), day: dayOf(x), state: x.status as "proposed", ...(line ? { line } : {}) };
  }) ?? known.filter((s) => s.link === c.id && !(paused.has(c.id) && s.state === "proposed")));
  qc.setQueryData<CoachMemory>(memoryKey(owner), { coaches, sessions: keep(sessions, now), space: space ?? before?.space ?? false });
}

/** null: this phone does not know yet. */
export function useCoachMemory(owner: string): CoachMemory | null {
  const { data } = useQuery<CoachMemory>({ queryKey: memoryKey(owner), queryFn: () => Promise.reject(new Error("HELD_ONLY")), enabled: false });
  return data && Array.isArray(data.coaches) && Array.isArray(data.sessions) ? data : null;
}

/* ---------- A session of the coach has one place on the planning, and only one ---------- */
type Poses = { poses?: Record<string, { ne?: string }> };
const weeksOf = (schedule: Schedule) => (schedule?.weeks ?? {}) as Record<string, Poses | undefined>;
const bornOf = (schedule: Schedule, id: string) => word(weeksOf(schedule)[id.slice(0, 10)]?.poses?.[id]?.ne, 40);
// The decision taken on a line: the same reading as the planning's own (core/web/week-plan.js).
const { decisionOf } = WeekPlan as unknown as { decisionOf(week: Poses | undefined, id: string): { kind: string } | null };
/** This session was just accepted, and this line of the planning is its own. */
export function linkLine(qc: QueryClient, owner: string, x: Omit<Task, "status"> & { link: string }, id: string, schedule: Schedule, placed: boolean, now = today()) {
  const m = qc.getQueryData<CoachMemory>(memoryKey(owner));
  if (nobody(owner) || !m || !LINE.test(id)) return;
  const s: CoachSession = { id: x.id, link: x.link, title: word(x.title, 100), sport: word(x.sport, 80), day: dayOf(x), state: "accepted", line: { id, born: bornOf(schedule, id), placed, ...(placed ? {} : { sure: true }) } };
  qc.setQueryData<CoachMemory>(memoryKey(owner), { ...m, sessions: keep([...m.sessions.filter((y) => y.id !== x.id), s], now) });
}
/** Where the line is now: born at that instant, it may have changed place. "": it is gone. */
function whereIs(schedule: Schedule, { id, born }: CoachLine): string {
  if (!born || bornOf(schedule, id) === born) return id;
  for (const w of Object.values(weeksOf(schedule))) for (const [k, p] of Object.entries(w?.poses ?? {})) if (p?.ne === born) return k;
  return "";
}
/** The lines already taken by a session of the coach. */
export const takenLines = (m: CoachMemory | null | undefined, schedule: Schedule) => (m?.sessions ?? []).map(read).flatMap((s) => (s.line ? [whereIs(schedule, s.line)] : []));
const alive = (schedule: Schedule, id: string) => !!id && decisionOf(weeksOf(schedule)[id.slice(0, 10)], id)?.kind !== "skip";
/** The title of the coach, as a line of the planning keeps it. */
const sameTitle = (p: Prevue, s: Pick<CoachSession, "title" | "sport">) => p.sport === s.sport && [p.note, Prevision.ecrireMesure(p.km ? { km: p.km, note: p.note } : { note: p.note }).note].includes(Prevision.ecrireMesure({ note: s.title }).note);

export type FromCoach = CoachSession & { coach: string };
export type CoachPlaces = { /** a line of the planning, then the name of the coach */ on: Map<string, string>; /** the same line, then the session */ sessions: Map<string, FromCoach>; /** a day, then the sessions that have no line */ alone: Map<string, FromCoach[]> };
/** What some days of the planning show of the coach. Put here, a session follows its line: moved, it is over there; taken away, it is
    nowhere. Put on another device, the same title and the same sport in the week are enough. The same sport that day is not: that session is
    the person's own, and the coach's has its own line. */
export function placeCoach(m: CoachMemory | null, days: readonly JourLu[], schedule: Schedule, now = today()): CoachPlaces {
  const on = new Map<string, string>(), held = new Map<string, FromCoach>(), alone = new Map<string, FromCoach[]>();
  const sessions = keep(m?.sessions ?? [], now);
  if (!m || !sessions.length) return { on, sessions: held, alone };
  const shown = days.filter((j) => !j.passe && j.jour >= now), coach = (s: CoachSession) => m.coaches.find((c) => c.id === s.link)?.name || "";
  const take = (s: CoachSession, right: (p: Prevue) => boolean) => { const p = shown.flatMap((j) => j.prevues).find((x) => !on.has(x.id) && right(x)); if (p) { on.set(p.id, coach(s)); held.set(p.id, { ...s, coach: coach(s) }); } return !!p; };
  const accepted = sessions.filter((s) => s.state === "accepted"), lost: CoachSession[] = [];
  for (const s of accepted) {
    if (!s.line) continue;
    const id = whereIs(schedule, s.line);
    if (alive(schedule, id)) take(s, (p) => p.id === id && p.sport === s.sport); else lost.push(s);
  }
  // Gone to another week, the line was born again there: its title says so.
  for (const s of lost) take(s, (p) => sameTitle(p, s));
  const rest = accepted.filter((s) => !s.line && !take(s, (p) => WeekPlan.weekOf(p.jour) === WeekPlan.weekOf(s.day) && sameTitle(p, s)));
  for (const s of [...rest, ...sessions.filter((x) => x.state === "proposed")]) {
    const j = shown.find((x) => x.jour === s.day);
    if (j && (s.state === "proposed" || !j.faites.some(({ log }) => log.sport === s.sport))) alone.set(s.day, [...(alone.get(s.day) ?? []), { ...s, coach: coach(s) }]);
  }
  return { on, sessions: held, alone };
}
/** Can this session take its day? « here »: it is there, under its title (line). « busy »: the person already has this sport that day (others),
    they choose. « free » or « past ». */
export type Spot = { state: "here" | "busy" | "free" | "past"; line: string; others: Prevue[] };
export function spotOf(m: CoachMemory | null | undefined, schedule: Schedule, lire: Reading, x: Omit<Task, "status">, now = today()): Spot {
  const day = dayOf(x);
  if (!DAY.test(day) || day < now) return { state: "past", line: "", others: [] };
  const days = lire(day), { on, sessions } = placeCoach(m ?? null, days, schedule, now);
  const own = days.flatMap((j) => j.prevues).find((p) => sessions.get(p.id)?.id === x.id), free = (days.find((j) => j.jour === day)?.prevues ?? []).filter((p) => p.sport === x.sport && !on.has(p.id));
  const line = own ?? free.find((p) => sameTitle(p, x));
  return line ? { state: "here", line: line.id, others: [] } : { state: free.length ? "busy" : "free", line: "", others: free };
}
/** Done and linked: it does not wait any more, as after a new reading. */
export function doneWith(qc: QueryClient, owner: string, id: string) {
  qc.setQueryData<CoachMemory>(memoryKey(owner), (m) => (m ? { ...m, sessions: m.sessions.filter((s) => s.id !== id) } : m));
}
/** Who wrote and was not read yet, on both sides. A follow this phone does not know: an athlete for a coach, otherwise a coach accepted elsewhere. */
export type Unread = { coaches: { id: string; name: string }[]; athletes: string[] };
export function unreadOf(m: CoachMemory | null | undefined, counts: Record<string, number> | null | undefined): Unread {
  const waits = Object.keys(counts ?? {}).filter((id) => Number(counts![id]) > 0), coachOf = (id: string) => m?.coaches.find((c) => c.id === id);
  return { coaches: waits.filter((id) => coachOf(id) || !m?.space).map((id) => coachOf(id) ?? { id, name: "" }), athletes: m?.space ? waits.filter((id) => !coachOf(id)) : [] };
}
/** What waits for an answer, today included: the bell says it without a call. */
export const proposedTo = (m: CoachMemory | null, now = today()): FromCoach[] =>
  (m?.sessions ?? []).filter((s) => s.state === "proposed" && s.day >= now).map((s) => ({ ...s, coach: m!.coaches.find((c) => c.id === s.link)?.name || "" }));
type Reading = (day: string) => readonly JourLu[];
const plannedOn = (lire: Reading, day: string) => lire(day).find((j) => j.jour === day)?.prevues ?? [];
/** The rule, in one place: TITAN only takes away or moves the line that is the very one it would write for this session. Same sport, same
    day, same note, same minutes, same km, and not « every week ». id: that line, otherwise the first that fits. "": the line is the
    person's, it stays. lire: the week of a day, as the planning reads it. */
export function intactLine(schedule: Schedule, lire: Reading, { title, sport, day }: { title: string; sport: string; day: string }, id = ""): string {
  const own = Prevision.lireMesure(Prevision.ecrireMesure({ note: title }));
  return plannedOn(lire, day).find((p) => (!id || p.id === id) && p.sport === sport && p.note === own.note && p.minutes === own.minutes && p.km === own.km && !Prevision.chaqueSemaine(schedule, p.id))?.id ?? "";
}
type Moving = Omit<Task, "status">;
/** Gone to another week, the line was born again there: its title says so, as for the portrait (placeCoach). */
const goneElsewhere = (schedule: Schedule, lire: Reading, s: Pick<CoachSession, "title" | "sport">, now: string) => Object.keys(weeksOf(schedule))
  .some((monday) => WeekPlan.addDays(monday, 6) >= now && lire(monday).some((j) => j.jour >= now && j.prevues.some((p) => sameTitle(p, s))));
/** An accepted session changes its day or its title: its line follows when nobody touched it (intactLine). « reste »: changed or planned by
    the person, or a past day, it stays. "": nothing changes on the planning. js/app/coach-memoire.js, « suivre ». */
export function followLine(m: CoachMemory | null | undefined, schedule: Schedule, lire: Reading, before: Moving, after: Moving, now = today()): { schedule: Schedule; id: string } | "reste" | "" {
  const day = dayOf(before), to = { jour: dayOf(after), sport: after.sport, note: after.title };
  if (day === to.jour && before.title === to.note && before.sport === to.sport) return "";
  const line = trusted(m?.sessions.find((s) => s.id === before.id)?.line), id = line ? whereIs(schedule, line) : "";
  if (line && !alive(schedule, id)) return goneElsewhere(schedule, lire, before, now) ? "reste" : "";
  const mine = !line || line.placed ? intactLine(schedule, lire, { title: before.title, sport: before.sport, day }, id) : "";
  if (mine && (line || !takenLines(m, schedule).includes(mine))) {
    try { const done = Prevision.prevoir(schedule, { ...to, remplace: mine }, { today: now }); return { schedule: done.schedule, id: done.id }; } catch { return "reste"; }
  }
  return line || plannedOn(lire, day).some((p) => sameTitle(p, before)) ? "reste" : "";
}
/** Cancelled by the coach, or declined: the line TITAN had put and nobody touched goes away (intactLine). Any other stays, without a
    portrait. schedule: what has to be written, null when nothing has. */
export function tidyCoach(m: CoachMemory | null, schedule: Schedule, lire: Reading, now = today()): { memory: CoachMemory; schedule: Schedule | null } | null {
  const over = (m?.sessions ?? []).filter((s) => s.state === "cancelled" || s.state === "declined");
  if (!m || !over.length) return null;
  const intact = over.flatMap((s) => {
    if (!s.line?.placed || s.day < now) return [];
    const id = whereIs(schedule, s.line), own = id && intactLine(schedule, lire, s, id);
    return own ? [own] : [];
  });
  return { memory: { ...m, sessions: m.sessions.filter((s) => !over.includes(s)) }, schedule: intact.length ? intact.reduce((next, id) => Prevision.retirer(next, id, { today: now }).schedule, schedule) : null };
}
