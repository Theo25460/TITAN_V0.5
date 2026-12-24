/* Les chiffres choisis dans « Totaux » (Statistiques) : quatre au plus, gardés par compte sur l'appareil. Les trois indicateurs que la personne
   avait choisis dans l'ancien Profil valent tant qu'elle n'a rien choisi ici, comme sur le site (js/app/progres.js, lireTotaux). */
import { useCallback, useSyncExternalStore, useEffect } from "react";
import { onAccountErased, ownerKey, readJSON, writeJSON } from "./storage";
import { TOTAUX_IDS } from "./progresPhrases";

const ANCIENS: Record<string, string> = { sessions: "seances", time: "temps", weeks: "jours" };
export const totauxKey = (owner: string) => ownerKey("progress-totals", owner);
const anciennes = (owner: string) => ownerKey("profile-metrics", owner);
const valides = (xs: unknown): string[] => (Array.isArray(xs) ? [...new Set(xs as string[])].filter((x) => TOTAUX_IDS.includes(x)).slice(0, 4) : []);

const choisis = new Map<string, string[]>();
const ecouteurs = new Set<() => void>();
const dire = () => ecouteurs.forEach((f) => f());
const RIEN: string[] = [];

async function lire(owner: string) {
  if (choisis.has(owner)) return;
  const garde = valides(await readJSON<unknown>(totauxKey(owner), null));
  const ancien = garde.length ? garde : valides((await readJSON<unknown[] | null>(anciennes(owner), null))?.map?.((x) => ANCIENS[String(x)]));
  // Ce qui a été choisi pendant la lecture l'emporte.
  if (!choisis.has(owner)) { choisis.set(owner, ancien); dire(); }
}
export function garderTotaux(owner: string, ids: string[]) {
  const bons = valides(ids);
  choisis.set(owner, bons);
  dire();
  void writeJSON(totauxKey(owner), bons).catch(() => {});
}
/** Tout oublier en mémoire : les essais, et un compte supprimé. */
export function oublierTotaux(owner?: string) {
  if (owner) choisis.delete(owner); else choisis.clear();
  dire();
}
onAccountErased(oublierTotaux);

const abonner = (f: () => void) => { ecouteurs.add(f); return () => { ecouteurs.delete(f); }; };
export function useTotauxChoisis(owner: string): [string[], (ids: string[]) => void] {
  const ids = useSyncExternalStore(abonner, () => choisis.get(owner) ?? RIEN);
  useEffect(() => { void lire(owner); }, [owner]);
  return [ids, useCallback((x) => garderTotaux(owner, x), [owner])];
}
