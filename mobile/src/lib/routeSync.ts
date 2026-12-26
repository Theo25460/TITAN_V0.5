/* Routes recorded with the GPS wait in a durable local outbox until the server has them. The server answers the same client route id
   with the first row, so a retry, a lost answer or two phones never duplicate a route (and a route never creates XP). */
import { ownerKey, readJSONStrict as readJSON, writeJSON } from "./storage";
import type { GpsStretch } from "../core";
import { ascentM, encodeTrack, MAX_ROUTE_POINTS, type EncodedTrack, type Track } from "./gpsTrack";
import { trace } from "./trace";

export type PendingRoute = { clientRouteId: string; sport: string; startedAt: string; distanceM: number; durationS: number; ascentM: number | null; track: EncodedTrack; attempts: number; rejected?: boolean; /** V1.7.7: the GPS engine's digest of the outing (moving, total, stopped time…), kept with the route when the server has the v2 library. */ summary?: Record<string, unknown> | null; name?: string };
export type Saver = (r: Omit<PendingRoute, "attempts">) => Promise<unknown>;
export type Linker = (clientRouteId: string, eventId: string) => Promise<unknown>;
export type PendingLink = { clientRouteId: string; eventId: string; attempts: number };
const LINKS = (o: string) => ownerKey("routes-links", o);
// Only local mutations hold this lock; network uploads must not prevent a new recording from being saved.
let mutations = new Map<string, Promise<unknown>>();
function mutate<T>(owner: string, fn: () => Promise<T>): Promise<T> {
  const run = (mutations.get(owner) ?? Promise.resolve()).then(fn, fn);
  mutations.set(owner, run.catch(() => {}));
  return run;
}

/** A confirmed session can link only to the route id carried by its own GPS draft. */
export async function queueRouteLink(owner: string, clientRouteId: string, eventId: string) {
  return mutate(owner, async () => {
    const list = await readJSON<PendingLink[]>(LINKS(owner), []);
    if (list.some((l) => l.clientRouteId === clientRouteId)) return;
    if (list.length >= MAX_PENDING) throw new Error("ROUTE_OUTBOX_FULL");
    await writeJSON(LINKS(owner), [...list, { clientRouteId, eventId, attempts: 0 }]);
  });
}
export const pendingLinks = (owner: string) => readJSON<PendingLink[]>(LINKS(owner), []);
const KEY = (o: string) => ownerKey("routes-outbox", o);
const MAX_PENDING = 20;

export const newRouteId = (rand: () => number = Math.random, now = Date.now) => `r${now().toString(36)}-${Math.floor(rand() * 36 ** 8).toString(36).padStart(8, "0")}`;

function withPauses(track: Track, stretches: readonly GpsStretch[] = []): EncodedTrack | null {
  if (stretches.length < 2) return null;
  const pauses = trace().pausesDe(stretches), reliable = ascentM(track) !== null;
  return pauses.length ? trace().encoder({ segs: track.segs.map((s) => (reliable ? s : s.map((f) => ({ ...f, alt: null })))), pauses }, { max: MAX_ROUTE_POINTS }) : null;
}

export function buildPending(opts: { track: Track; sport: string; startedAt: number; distanceKm: number; activeSeconds: number; ascent: number | null; id?: string; summary?: Record<string, unknown> | null; /** N3: the periods the recording was running; given, the pauses between them are kept. */ stretches?: readonly GpsStretch[] }): PendingRoute | null {
  const track = withPauses(opts.track, opts.stretches) ?? encodeTrack(opts.track);
  if (!track) return null;
  return {
    clientRouteId: opts.id ?? newRouteId(),
    sport: opts.sport,
    startedAt: new Date(opts.startedAt).toISOString(),
    distanceM: Math.max(0, Math.round(opts.distanceKm * 1000)),
    durationS: Math.max(0, Math.round(opts.activeSeconds)),
    ascentM: opts.ascent,
    track,
    attempts: 0,
    ...(opts.summary ? { summary: opts.summary } : {}),
  };
}

export async function queueRoute(owner: string, r: PendingRoute) {
  return mutate(owner, async () => {
    const list = await readJSON<PendingRoute[]>(KEY(owner), []);
    if (list.some((x) => x.clientRouteId === r.clientRouteId)) return;
    if (list.length >= MAX_PENDING) throw new Error("ROUTE_OUTBOX_FULL");
    await writeJSON(KEY(owner), [...list, r]);
  });
}
export const pendingRoutes = (owner: string) => readJSON<PendingRoute[]>(KEY(owner), []);

/** The athlete removes a route still waiting on this phone (a trace the server refuses for good, or one they do not want to keep).
    Its pending session link goes with it: it could never be sent without the route. Runs under the same per-account lock as the
    other local writes, so a flush in flight only finds the route gone. Returns whether something was removed. */
export async function discardPendingRoute(owner: string, clientRouteId: string): Promise<boolean> {
  return mutate(owner, async () => {
    const list = await readJSON<PendingRoute[]>(KEY(owner), []);
    const kept = list.filter((r) => r.clientRouteId !== clientRouteId);
    if (kept.length === list.length) return false;
    await writeJSON(KEY(owner), kept);
    const links = await readJSON<PendingLink[]>(LINKS(owner), []);
    const keptLinks = links.filter((l) => l.clientRouteId !== clientRouteId);
    if (keptLinks.length !== links.length) await writeJSON(LINKS(owner), keptLinks);
    return true;
  });
}

/** R7: the agreement on health data was taken back. The routes still here lose their heart rate, and only that. */
export const stripPendingHeartRate = (owner: string) => mutate(owner, async () => writeJSON(KEY(owner), (await readJSON<PendingRoute[]>(KEY(owner), [])).map((r) => (r.track.hr ? { ...r, track: trace().sansSante(r.track) } : r))));

let flushing = new Map<string, Promise<void>>();
/** Sends oldest first. Failures keep the only local copy; each item is independent, so a refused route never blocks the others.
    Apply each answer to the current outbox, preserving routes queued while the request was in flight. */
export async function flushRoutes(owner: string, save: Saver, link?: Linker): Promise<{ sent: number; left: number }> {
  const inProgress = flushing.get(owner);
  if (inProgress) {
    await inProgress;
    return flushRoutes(owner, save, link);
  }
  let release!: () => void;
  flushing.set(owner, new Promise((resolve) => { release = resolve; }));
  let sent = 0;
  try {
    const list = await pendingRoutes(owner);
    for (const r of list) {
      let failed = false;
      let rejected = false;
      try {
        const { attempts: _a, rejected: _r, ...payload } = r;
        void _a; void _r;
        await save(payload);
        sent++;
      } catch (e) {
        failed = true;
        rejected = /BAD_|SPORT_UNKNOWN|TRACK_TOO_LARGE|ROUTE_LIMIT/.test(String((e as Error)?.message ?? ""));
      }
      await mutate(owner, async () => {
        const current = await pendingRoutes(owner);
        await writeJSON(KEY(owner), failed
          ? current.map((x) => x.clientRouteId === r.clientRouteId ? { ...x, attempts: x.attempts + 1, rejected } : x)
          : current.filter((x) => x.clientRouteId !== r.clientRouteId));
      });
    }
    // Links go after the routes they point at; a link whose route is still waiting simply stays.
    if (link) {
      const waiting = new Set((await pendingRoutes(owner)).map((r) => r.clientRouteId));
      for (const l of await pendingLinks(owner)) {
        if (waiting.has(l.clientRouteId)) {
          continue;
        }
        let failed = false;
        try {
          failed = await link(l.clientRouteId, l.eventId) === false;
        } catch (e) {
          void e;
          failed = true;
        }
        await mutate(owner, async () => {
          const current = await pendingLinks(owner);
          await writeJSON(LINKS(owner), failed
            ? current.map((x) => x.clientRouteId === l.clientRouteId && x.eventId === l.eventId ? { ...x, attempts: x.attempts + 1 } : x)
            : current.filter((x) => x.clientRouteId !== l.clientRouteId || x.eventId !== l.eventId));
        });
      }
    }
    return { sent, left: (await pendingRoutes(owner)).length };
  } finally {
    flushing.delete(owner);
    release();
  }
}
export const _resetForTests = () => {
  flushing = new Map();
  mutations = new Map();
};
