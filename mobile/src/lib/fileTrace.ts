/* N3: the trace of a watch file, when the athlete asks to keep it. Without that choice it is written nowhere. It waits beside the draft (too
   heavy to be written again at each key), then joins the outbox of the recorded routes, private and linked to its session. */
import { accords } from "../data/accords";
import { formatDate, t } from "../i18n";
import type { EncodedTrack } from "./gpsTrack";
import { pendingRoutes, queueRoute, stripPendingHeartRate } from "./routeSync";
import { ownerKey, readJSON, remove, writeJSON } from "./storage";
import { trace } from "./trace";

const key = (owner: string) => ownerKey("trace-draft", owner);
/** Whether a trace waits, once known: the draft is written at each key, and most drafts have none. */
const waiting = new Map<string, boolean>();
export async function holdTrace(owner: string, doc: EncodedTrack | null): Promise<void> {
  if (doc) { waiting.set(owner, true); await writeJSON(key(owner), doc); return; }
  if (waiting.get(owner) === false) return;
  await remove(key(owner));
  waiting.set(owner, false);
}
export const heldTrace = (owner: string) => readJSON<EncodedTrack | null>(key(owner), null);

const YEAR_KEPT_MS = 399 * 86_400_000;
/** Puts the trace in the outbox and answers its id, the same for the same trace. The heart rate only enters it with the agreement (R7). */
export async function queueTrace(owner: string, doc: EncodedTrack, o: { sport: string; startedAt: number; distanceKm: number; minutes: number; ascent: number | null; now?: number }): Promise<string> {
  const clientRouteId = `fic-${doc.t0.toString(36)}-${doc.segs.reduce((n, s) => n + s.length, 0)}`;
  await queueRoute(owner, {
    clientRouteId, sport: o.sport, startedAt: new Date(o.startedAt).toISOString(), distanceM: Math.max(0, Math.round(o.distanceKm * 1000)), durationS: Math.max(0, Math.round(o.minutes * 60)), ascentM: o.ascent, attempts: 0,
    track: accords.get().owner === owner && accords.get().healthAgreed ? doc : trace().sansSante(doc),
    // The server dates an outing of more than a year from its arrival: its name keeps the real day.
    ...((o.now ?? Date.now()) - o.startedAt > YEAR_KEPT_MS ? { name: t("session.file.oldTrace", { day: formatDate(new Date(o.startedAt), { day: "numeric", month: "long", year: "numeric" }) }) } : {}),
  });
  return clientRouteId;
}

/** Taking the agreement back: how many traces of this phone carry a heart rate, and its removal. The traces stay. */
export async function heartRateHere(owner: string, erase: boolean): Promise<number> {
  const count = (await pendingRoutes(owner)).filter((r) => r.track.hr).length, draft = await heldTrace(owner);
  if (erase) {
    if (count) await stripPendingHeartRate(owner);
    if (draft?.hr) await holdTrace(owner, trace().sansSante(draft));
    // N7: the lab keeps a summary of each outing it has read; its heart rate leaves too, whether the lab is open or not.
    const lab = await readJSON<{ r?: Record<string, { coeur?: unknown }> } | null>(ownerKey("lab-traces", owner), null);
    if (Object.values(lab?.r ?? {}).some((r) => r && "coeur" in r)) await writeJSON(ownerKey("lab-traces", owner), { ...lab, r: Object.fromEntries(Object.entries(lab!.r!).map(([id, { coeur: _, ...r }]) => [id, r])) });
  }
  return count;
}
