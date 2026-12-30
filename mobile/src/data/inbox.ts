/* What the bell gathers (NAV-24): a friend request, an invitation to a challenge, a beacon ready to be lit, a session a coach suggests, a message of a coach or of an athlete,
   the credits of a held week, imports to check, and the cheers received. Everything comes from answers this phone already holds: the reads below are the ones of the
   other screens with `enabled: false`, so looking at them never calls the server. The list screen refreshes the community, and what a known coach suggests, on opening. */
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { Progress, type SessionMatchRow } from "../core";
import type { AthleteInbox } from "../core/coachFollowup";
import type { AdventureSnapshot } from "../core/types";
import type { Annonce } from "../core/village";
import { useAnnonces } from "./annonces";
import { proposalsQuery, unreadQuery } from "../screens/community/coachReads";
import { cadenceQuery, heldWeeks } from "../screens/community/reads";
import type { CadenceStatus, SocialOverview } from "./api";
import { useAtlasOuvert } from "./atlas";
import { useVillageOuvert } from "./village";
import { useOwner } from "./auth";
import { type FromCoach, proposedTo, type Unread, unreadOf, useCoachMemory } from "./coachMemory";
import { attenteQuery, type Attente, COMMUNE_FLAG } from "./commune";
import { flagsQuery } from "./flags";
import { adventureQuery, matchesQuery, socialQuery } from "./hooks";

/** `waits`: an answer is expected, so the bell has its dot. A cheer is only good news. `at`: the day it is about. */
export type InboxItem = { id: string; waits: boolean; at: string | null } & (
  | { kind: "friend"; user: string; name: string; avatar: string }
  | { kind: "challenge"; title: string }
  | { kind: "beacon"; world: string; chapter: number }
  | { kind: "coach"; coach: string; title: string }
  | { kind: "message"; /** Who wrote; empty for the athletes of a coach, who are only counted. */ coach: string; athletes: number }
  | { kind: "match"; count: number; log: string }
  | { kind: "week"; week: string; now: boolean; days: number; goal: number; reward: number }
  | { kind: "cheer"; title: string; count: number }
  /** Written by TITAN: a maintenance first, the rest after everything else. It never puts the dot on the bell. */
  | { kind: "annonce"; annonce: Annonce }
  /** Ce que la Cordée attend de moi (N8) : on y répond sur sa page. `nom` vide : la personne a quitté TITAN. */
  | { kind: "cordee"; quoi: "invite" | "sortie" | "seance" | "defi" | "meme"; nom: string; /** Le nom de la Cordée, ou la sortie à ouvrir. */ de: string }
);
export type InboxData = { owner: string; annonces?: Annonce[]; cordee?: Attente | null; social?: SocialOverview | null; adventure?: AdventureSnapshot | null; /** The Atlas took the place of the old Adventure (N6): its beacons call nobody. */ atlas?: boolean; matches?: SessionMatchRow[] | null; coaching?: AthleteInbox | null; /** What this phone remembers, when that answer is not here. */ proposed?: readonly FromCoach[]; /** The conversations of the coaching that wait (F3). */ messages?: Unread; cadence?: CadenceStatus };

/** A cheer is news for a week, then the feed keeps it. */
const NEWS_MS = 7 * 86_400_000;
const later = (a: InboxItem, b: InboxItem) => (Date.parse(b.at ?? "") || 0) - (Date.parse(a.at ?? "") || 0);

export function inboxItems({ owner, social, adventure, matches, coaching, proposed = [], messages, cadence, cordee, atlas, annonces = [] }: InboxData, now = Date.now()): InboxItem[] {
  const waiting: InboxItem[] = [];
  for (const r of social?.requests_in ?? []) waiting.push({ id: `friend-${r.id}`, waits: true, at: r.at, kind: "friend", user: r.id, name: r.name, avatar: r.avatar });
  for (const x of cordee?.invites ?? []) waiting.push({ id: `cordee-${x.crew}`, waits: true, at: null, kind: "cordee", quoi: "invite", nom: x.from?.name ?? "", de: x.name });
  for (const x of cordee?.outings ?? []) waiting.push({ id: `sortie-${x.id}`, waits: true, at: x.startsAt, kind: "cordee", quoi: "sortie", nom: x.who?.name ?? "", de: x.id });
  for (const x of cordee?.proposals ?? []) waiting.push({ id: `seance-${x.id}`, waits: true, at: x.day, kind: "cordee", quoi: "seance", nom: x.who?.name ?? "", de: "" });
  for (const x of cordee?.defis ?? []) waiting.push({ id: `defi-${x.id}`, waits: true, at: null, kind: "cordee", quoi: "defi", nom: x.who?.name ?? "", de: "" });
  for (const x of cordee?.shapes ?? []) waiting.push({ id: `meme-${x.id}`, waits: true, at: null, kind: "cordee", quoi: "meme", nom: x.who?.name ?? "", de: "" });
  for (const c of social?.challenges ?? []) if (c.my_status === "invited" && c.status === "active") waiting.push({ id: `challenge-${c.id}`, waits: true, at: c.ends_at, kind: "challenge", title: c.title });
  if (coaching?.owner === owner) for (const r of coaching.rows) if (r.link_state === "active" && r.can_act && (r.state === "awaiting" || r.state === "reproposed")) waiting.push({ id: `coach-${r.id}`, waits: true, at: r.planned_date, kind: "coach", coach: r.coach_name ?? "", title: r.title });
  if (!coaching) for (const s of proposed) waiting.push({ id: `coach-${s.id}`, waits: true, at: s.day, kind: "coach", coach: s.coach, title: s.title });
  if (messages?.athletes.length) waiting.push({ id: "message-athletes", waits: true, at: null, kind: "message", coach: "", athletes: messages.athletes.length });
  for (const c of messages?.coaches ?? []) waiting.push({ id: `message-${c.id}`, waits: true, at: null, kind: "message", coach: c.name, athletes: 0 });
  const review = (matches ?? []).filter((m) => m.needs_review);
  if (review.length) waiting.push({ id: "matches", waits: true, at: null, kind: "match", count: review.length, log: String(review[0]!.log_id) });
  if (!atlas && adventure?.owner === owner) for (const c of adventure.campaigns) if (c.chapter > 0 && c.chapter < 10 && Progress.campaignProgress(c).ready) waiting.push({ id: `beacon-${c.id}`, waits: true, at: null, kind: "beacon", world: c.id, chapter: c.chapter });
  for (const w of heldWeeks(cadence)) waiting.push({ id: `week-${w.week}`, waits: true, at: null, kind: "week", week: w.week, now: w.now, days: w.days, goal: w.target, reward: w.reward });
  const news: InboxItem[] = (social?.moments ?? []).filter((m) => m.mine && m.cheers > 0 && now - Date.parse(m.created_at) < NEWS_MS)
    .map((m) => ({ id: `cheer-${m.id}`, waits: false, at: m.created_at, kind: "cheer", title: m.title, count: m.cheers }));
  // Friend requests come first: someone is waiting. Then the rest in the order above, then the good news, the latest first.
  const friends = waiting.filter((i) => i.kind === "friend").sort(later);
  const dites = annonces.filter((a) => a.cloche).map((a): InboxItem => ({ id: a.id, waits: false, at: a.jour, kind: "annonce", annonce: a })), travaux = (i: InboxItem) => i.kind === "annonce" && i.annonce.maintenance;
  return [...dites.filter(travaux), ...friends, ...waiting.filter((i) => i.kind !== "friend"), ...news.sort(later), ...dites.filter((i) => !travaux(i))];
}

/** The list as this phone knows it, without asking the server anything. */
export function useInbox(): { items: InboxItem[]; waiting: number } {
  const owner = useOwner();
  const social = useQuery({ ...socialQuery(owner), enabled: false }).data;
  const adventure = useQuery({ ...adventureQuery(owner), enabled: false }).data;
  const matches = useQuery({ ...matchesQuery(owner), enabled: false }).data;
  const inbox = useQuery({ ...proposalsQuery(owner), enabled: false }).data;
  const cadence = useQuery({ ...cadenceQuery(owner), enabled: false }).data;
  // A closed flag hides what it hides on the other screens, even when an older answer is still on the phone.
  const flags = useQuery({ ...flagsQuery(owner), enabled: false }).data?.flags;
  const coaching = flags?.["screens.coach_followup"] === true ? inbox : null, memory = useCoachMemory(owner);
  const counts = useQuery({ ...unreadQuery(owner), enabled: false }).data, unread = flags?.["screens.coachtools"] === true ? counts : null;
  const attente = useQuery({ ...attenteQuery(owner), enabled: false }).data, cordee = flags?.[COMMUNE_FLAG] === true ? attente : null, atlasOuvert = useAtlasOuvert(), village = useVillageOuvert(), atlas = atlasOuvert || village;
  const annonces = useAnnonces();
  return useMemo(() => {
    const items = inboxItems({ owner, annonces, cordee, social, adventure, matches: Array.isArray(matches) ? matches : null, coaching, proposed: proposedTo(memory), messages: unreadOf(memory, unread), cadence, atlas });
    return { items, waiting: items.filter((i) => i.waits).length };
  }, [owner, social, adventure, matches, coaching, memory, unread, cadence, cordee, atlas, annonces]);
}
