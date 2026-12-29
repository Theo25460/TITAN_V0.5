/* N4 : ce qui peut quitter le compte. Le serveur coupe : les zones privées d'abord, puis les deux bouts (titan_route_shared_v1). Le téléphone ne
   coupe lui-même, avec la même règle (lib/coupeTrace.ts), que là où aucune zone ne peut exister : un serveur sans la fonction, ou un compte sans
   zone dont le parcours attend encore son envoi. Dans tout autre cas (pas de réseau, un refus), rien ne part. Le site suit la même règle :
   js/app/parcours.js. */
import * as api from "../data/api";
import { coupeTrace } from "./coupeTrace";
import type { Track } from "./gpsTrack";
import { isOnline } from "./network";

/** `part` : la longueur en mètres et le temps en secondes de ce qui se montre ; null quand rien n'est caché. `ici` : le téléphone a décidé. */
export type Part = { m: number; s: number | null };
export type Partage = { track: Track; part: Part | null; ici?: true } | { track: null; raison: "court" | "horsLigne" | "panne"; inconnu?: true };

async function ici(owner: string, track: Track, pauses: number[][], entier: boolean): Promise<Partage> {
  if (entier) return { track, part: null, ici: true };
  const cle = await api.cleDeCoupe(owner);
  if (!cle) return { track: null, raison: isOnline() ? "panne" : "horsLigne" };
  const p = coupeTrace().partie(track.segs, cle, pauses);
  return p ? { track: { segs: p.segs, rejected: 0 }, part: { m: p.m, s: p.s }, ici: true } : { track: null, raison: "court" };
}

/** `id` : le parcours tel que le compte le connaît ; null tant qu'il n'est que sur ce téléphone. `entier` : la personne montre son départ et son
    arrivée ; ses zones privées restent cachées. `pauses` : dans l'unité des heures des points. */
export async function aPartager(owner: string, id: string | null, track: Track, { entier = false, pauses = [] }: { entier?: boolean; pauses?: number[][] } = {}): Promise<Partage> {
  if (!isOnline()) return { track: null, raison: "horsLigne" };
  try {
    if (!id) return (await api.privateZones(owner))?.length ? { track: null, raison: "panne" } : await ici(owner, track, pauses, entier);
    const coupe = await (entier ? api.routeShared(owner, id, true) : api.routeShared(owner, id));
    // Le tracé entier sans le serveur : lib/storyRoute.ts seul sait si des zones peuvent exister.
    if (!coupe) return entier ? { track: null, raison: "panne", inconnu: true } : await ici(owner, track, pauses, false);
    const segs = (coupe.segs ?? []).map((s) => s.map(([lat, lon]) => ({ lat: lat / 1e5, lon: lon / 1e5, alt: null, altAcc: null, acc: null, t: 0 }))).filter((s) => s.length > 1);
    return segs.length ? { track: { segs, rejected: 0 }, part: coupe.cut === false ? null : { m: Number(coupe.distanceM) || 0, s: Number(coupe.seconds) || null } } : { track: null, raison: "court" };
  } catch { return { track: null, raison: isOnline() ? "panne" : "horsLigne" }; }
}
