/* What TITAN announces (administration, « Annonces »): read once an hour at most, kept on the phone, the same for everybody. The rule is the
   website's (core/web/annonces.js). Where it shows: the mailbox of the village, the list behind the bell, and one line at the top of the
   screens on the very day of a maintenance. An ordinary one opens nothing, rings nothing and puts no dot on the bell. */
import { useMemo, useSyncExternalStore } from "react";
import type { Annonce } from "../core/village";
import { useLocale } from "../i18n";
import { isOnline } from "../lib/network";
import { readJSON, writeJSON } from "../lib/storage";
import { supabase } from "../lib/supabase";

/* eslint-disable @typescript-eslint/no-require-imports */
require("../core/web/annonces.js");
/* eslint-enable @typescript-eslint/no-require-imports */
const regle = (globalThis as unknown as { TitanAnnonces: { lire(lignes: unknown, o: { maintenant: number; decale: number; langue: string }): Annonce[] } }).TitanAnnonces;

const CLE = "titan.annonces.v1", UNE_HEURE = 3_600_000;
type Copie = { le: number; lignes: unknown[] };
let copie: Copie | null = null, montre = false, vol: Promise<void> | null = null;
const listeners = new Set<() => void>(), dire = () => { listeners.forEach((l) => l()); };
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };

/** Called while the village is open for this account. A failure keeps the last ones known. Never rejects. */
export function relireAnnonces(): Promise<void> {
  return (vol ??= (async () => {
    try {
      const garde = copie ?? await readJSON<Copie | null>(CLE, null);
      if (!montre || !copie) { copie = Array.isArray(garde?.lignes) ? garde : { le: 0, lignes: [] }; montre = true; dire(); }
      const age = Date.now() - copie!.le;
      if (!isOnline() || (age >= 0 && age < UNE_HEURE)) return;
      // « * »: an older server does not have the column of the translations.
      const { data, error } = await supabase.from("announcements").select("*").eq("is_active", true).order("starts_at", { ascending: false }).limit(40);
      if (error || !Array.isArray(data)) return;
      copie = { le: Date.now(), lignes: data };
      dire();
      await writeJSON(CLE, copie);
    } catch { /* the next return to the app tries again */ } finally { vol = null; }
  })());
}
/** The village closed again: nothing of it stays on the screen. */
export function cacherAnnonces() { if (montre) { montre = false; dire(); } }

export const annonces = (langue: string, lignes: unknown = montre ? copie?.lignes : null): Annonce[] => (lignes ? regle.lire(lignes, { maintenant: Date.now(), decale: new Date().getTimezoneOffset(), langue }) : []);
/** Those of now, in the person's language. Asks the server for nothing. */
export function useAnnonces(): Annonce[] {
  const lignes = useSyncExternalStore(subscribe, () => (montre ? copie?.lignes ?? null : null)), langue = useLocale();
  return useMemo(() => annonces(langue, lignes), [langue, lignes]);
}
/** Tests only. */
export const oublierAnnoncesPourLesEssais = (lignes: unknown[] | null = null) => { copie = lignes ? { le: Date.now(), lignes } : null; montre = !!lignes; vol = null; dire(); };
