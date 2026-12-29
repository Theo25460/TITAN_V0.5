/* The adventure starts by itself (HUMAN DESIGN III, decision D3). The existing « start » call (La vallée de l'Aube, route « rhythm »)
   leaves once, at the first of two moments: before the first session is sent, or when the Aventure tab opens for the first time.
   Nothing here decides a gain: the server keeps its rules. A start that fails never holds a session back: it is noted on the phone, then
   made again at the next send or at the next opening. While the Atlas is open (N6) the old Adventure does not start; a server that does not
   have the Atlas yet gives this start back at the next opening. Same rules as the website (js/app/aventure-depart.js). */
import type { QueryClient } from "@tanstack/react-query";
import type { AdventureSnapshot } from "../core/types";
import { ownerKey, readJSON, writeJSON } from "../lib/storage";
import { adventureAction } from "./api";
import { atlasOuvertPour } from "./atlas";
import { villageOuvertPour } from "./village";
import type { adventureQuery } from "./hooks";
import { queueSnapshot } from "./queue";

type Read = ReturnType<typeof adventureQuery>;
type Mark = "done" | "again" | null;
export type Departure = "atlas" | "village" | "already" | "started" | "later" | "failed" | "unavailable" | "slow";

/** How long the first session waits for the start at most. */
export const WAIT_MS = 6000;
/** A reading made a moment ago by the screen in front serves again: opening the tab does not ask twice. */
const JUST_READ_MS = 10_000;
const markKey = (owner: string) => ownerKey("depart", owner);
const read = async (owner: string) => (await readJSON<{ state: Mark } | null>(markKey(owner), null))?.state ?? null;
const note = (owner: string, state: Mark) => writeJSON(markKey(owner), { state }).catch(() => {});
const started = (s: AdventureSnapshot | null | undefined) => !!s?.campaigns.some((c) => c.chapter > 0);
/** The queue holds the account in front: after a change of account nothing is asked for the previous one. */
const here = (owner: string) => queueSnapshot().owner === owner;

async function leave(qc: QueryClient, owner: string, query: Read, sending: boolean): Promise<Departure> {
  const mark = await read(owner);
  // An adventure never goes back to its start: even an old copy is enough to know that it has begun.
  if (started(qc.getQueryData(query.queryKey))) { await note(owner, "done"); return "already"; }
  const look = (staleTime: number) => qc.fetchQuery({ ...query, staleTime, retry: false }).catch(() => null);
  const s = await look(JUST_READ_MS);
  if (!here(owner)) return "unavailable";
  if (!s || s.owner !== owner) { await note(owner, "again"); return "failed"; }
  if (started(s)) { await note(owner, "done"); return "already"; }
  // An account that already has a history does not start while it sends a session: it will when the tab opens.
  if (sending && mark !== "again" && (s.level > 1 || s.xp > 0)) return "later";
  // Noted before the call: an application closed while it waits does not lose the start.
  await note(owner, "again");
  if (!here(owner)) return "unavailable";
  try {
    const next = await adventureAction(s, "start", { world: "aube", route: "rhythm" }, Intl.DateTimeFormat().resolvedOptions().timeZone || "Europe/Paris");
    if (!here(owner)) return "unavailable";
    if (next?.owner === owner) qc.setQueryData(query.queryKey, next);
  } catch (e) {
    // It may have started at the same moment on another device: the next reading says so. After any other failure a reading teaches nothing:
    // a start that went through without its answer meets this same conflict at the next try.
    if ((e as Error)?.message !== "ADVENTURE_CONFLICT") return "failed";
    if (!here(owner) || !started(await look(0)) || !here(owner)) return "failed";
  }
  await note(owner, "done");
  return "started";
}

const flights = new Map<string, Promise<Departure>>();
/** One start at a time for an account, and never an error for the caller. */
function ask(qc: QueryClient, owner: string, query: Read, sending: boolean): Promise<Departure> {
  if (atlasOuvertPour(owner)) return Promise.resolve("atlas");
  if (villageOuvertPour(owner)) return Promise.resolve("village");
  const flying = flights.get(owner);
  if (flying) return flying;
  const flight = leave(qc, owner, query, sending).catch((): Departure => "failed").finally(() => { if (flights.get(owner) === flight) flights.delete(owner); });
  flights.set(owner, flight);
  return flight;
}

/** Before the queue sends. `known`: the account already has sessions on the server. Gives way after six seconds at the latest, and never fails. */
export const beforeFirstSend = (qc: QueryClient, owner: string, query: Read, known: boolean): Promise<Departure> =>
  waitForStart(qc, owner, query, known).catch((): Departure => "failed");
async function waitForStart(qc: QueryClient, owner: string, query: Read, known: boolean): Promise<Departure> {
  if (!here(owner) || !queueSnapshot().items.some((i) => i.status === "pending")) return "unavailable";
  const mark = await read(owner);
  if (mark === "done") return "already";
  if (mark !== "again" && known) return "later";
  let timer: ReturnType<typeof setTimeout> | undefined;
  const slow = new Promise<Departure>((go) => { timer = setTimeout(() => {
    // An answer that does not come is waited for once: the next send asks again instead of waiting for the same one.
    flights.delete(owner);
    go("slow");
  }, WAIT_MS); });
  return Promise.race([ask(qc, owner, query, true), slow]).finally(() => clearTimeout(timer));
}
/** When the Aventure tab opens. */
export const atOpening = (qc: QueryClient, owner: string, query: Read) => ask(qc, owner, query, false);
