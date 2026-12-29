/* « Partager » (before V2): the route of a session as a shape for its story card. The track comes from the phone's route outbox
   (a route just recorded may not be on the server yet) or from the account's own route library; what may leave is decided by
   lib/partage.ts, as for a shared GPX (the private zones and both ends are gone, no route when nothing can hide them; the whole
   trace comes with it, for whoever shows their start), and only
   planar offsets in metres from the south-west corner leave this module: no coordinate reaches the card, no map server is contacted. */
import * as api from "../data/api";
import { decodeTrack, type EncodedTrack, type Track } from "./gpsTrack";
import { aPartager, type Part } from "./partage";
import { pendingLinks, pendingRoutes } from "./routeSync";

/** A trimmed track → planar offsets in metres (x east, y north) from the south-west corner of its bounding box. */
export function toPlanar(track: Track): { segs: number[][][] } | null {
  const pts = track.segs.flat();
  if (pts.length < 2) return null;
  const lat0 = Math.min(...pts.map((p) => p.lat));
  const lon0 = Math.min(...pts.map((p) => p.lon));
  const k = Math.cos((((lat0 + Math.max(...pts.map((p) => p.lat))) / 2) * Math.PI) / 180);
  return { segs: track.segs.filter((s) => s.length).map((s) => s.map((p) => [Math.round((p.lon - lon0) * k * 111320), Math.round((p.lat - lat0) * 110574)])) };
}

/** The track of a session: from the phone's route outbox (`routeId`: a session still waiting to be sent), else from the account. */
export const sessionTrack = async (owner: string, eventId: string | null | undefined, routeId?: string): Promise<Track | null> => (await sessionRoute(owner, eventId, routeId))?.track ?? null;

/** Le même tracé avec son parcours, quand le compte l'a déjà : la fiche l'ouvre d'un toucher. `doc` : la trace telle que gardée (N4). */
export async function sessionRoute(owner: string, eventId: string | null | undefined, routeId?: string): Promise<{ id: string | null; track: Track; doc: EncodedTrack } | null> {
  if (!owner || !eventId) return null;
  const waiting = routeId ?? (await pendingLinks(owner).catch(() => [])).find((l) => l.eventId === eventId)?.clientRouteId;
  if (waiting) {
    const pending = (await pendingRoutes(owner).catch(() => [])).find((r) => r.clientRouteId === waiting);
    if (pending) return { id: null, track: decodeTrack(pending.track), doc: pending.track };
  }
  const meta = await api.routeForEvent(owner, eventId).catch(() => null);
  const full = meta?.id ? await api.routeGet(owner, meta.id).catch(() => null) : null;
  return meta?.id && full?.track ? { id: meta.id, track: decodeTrack(full.track), doc: full.track } : null;
}

/** `part`: the length and the time of what is drawn, when something is hidden. `whole`: the same route with its start, or null. */
export type StoryRoute = { segs: number[][][]; part: Part | null; whole: { segs: number[][][]; part: Part | null } | null };

export async function storyRoute(owner: string, eventId: string | null | undefined): Promise<StoryRoute | null> {
  const found = await sessionRoute(owner, eventId);
  if (!found) return null;
  const { id, track, doc } = found, pauses = (doc.pauses ?? []).map((p) => p.map((s) => doc.t0 + s * 1000));
  const [hidden, asked] = await Promise.all([aPartager(owner, id, track, { pauses }), aPartager(owner, id, track, { entier: true })]);
  const shape = hidden.track ? toPlanar(hidden.track) : null;
  if (!hidden.track || !shape) return null;
  // The server does not know the choice: the phone answers only where it was already the one to cut, so where no zone can exist.
  const all = asked.track ? asked : asked.inconnu && hidden.ici ? { track, part: null } : null;
  const whole = all?.track ? toPlanar(all.track) : null;
  return { ...shape, part: hidden.part, whole: whole ? { ...whole, part: all!.part ?? null } : null };
}
