/* N4 : ce qui peut quitter le compte. Le serveur coupe : les zones privées d'abord, puis les deux bouts (titan_route_shared_v1). Le téléphone ne
   coupe lui-même, avec la même règle (lib/coupeTrace.ts), que là où aucune zone ne peut exister : un serveur sans la fonction, ou un compte sans
   zone dont le parcours attend encore son envoi. Dans tout autre cas (pas de réseau, un refus), rien ne part. Le site suit la même règle :
   js/app/parcours.js. */
import * as api from "../data/api";
import { coupeTrace } from "./coupeTrace";
import type { Track } from "./gpsTrack";
import { isOnline } from "./network";

export type Partage = { track: Track } | { track: null; raison: "court" | "horsLigne" | "panne" };

async function ici(owner: string, track: Track): Promise<Partage> {
  const cle = await api.cleDeCoupe(owner);
  if (!cle) return { track: null, raison: isOnline() ? "panne" : "horsLigne" };
  const segs = coupeTrace().coupe(track.segs, cle);
  return segs ? { track: { segs, rejected: 0 } } : { track: null, raison: "court" };
}

/** `id` : le parcours tel que le compte le connaît ; null tant qu'il n'est que sur ce téléphone. */
export async function aPartager(owner: string, id: string | null, track: Track): Promise<Partage> {
  if (!isOnline()) return { track: null, raison: "horsLigne" };
  try {
    if (!id) return (await api.privateZones(owner))?.length ? { track: null, raison: "panne" } : await ici(owner, track);
    const coupe = await api.routeShared(owner, id);
    if (!coupe) return await ici(owner, track);
    const segs = (coupe.segs ?? []).map((s) => s.map(([lat, lon]) => ({ lat: lat / 1e5, lon: lon / 1e5, alt: null, altAcc: null, acc: null, t: 0 }))).filter((s) => s.length > 1);
    return segs.length ? { track: { segs, rejected: 0 } } : { track: null, raison: "court" };
  } catch { return { track: null, raison: isOnline() ? "panne" : "horsLigne" }; }
}
