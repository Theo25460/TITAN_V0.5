/* La première semaine (R8) : ce que la personne a répondu à « Ta prochaine séance, c'est quand ? » et « Combien de jours par semaine te
   conviennent ? », gardé sur ce téléphone pour ce compte, comme le site le garde dans le navigateur (js/app/data.js). Quelle question se pose,
   et quand, est décidé par core/planning.ts (Prochaine). */
import { queryOptions, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { ownerKey, readJSON, writeJSON } from "./storage";

/** `jour`, `but` : l'heure de « Je ne sais pas » et de « Plus tard » ; `choisie` : les jours visés viennent d'elle, pas d'une ancienne version. */
export type Premieres = { jour?: number; but?: number; choisie?: boolean };
const cle = (owner: string) => ownerKey("first-week", owner);
const lecture = (owner: string) => queryOptions({
  queryKey: ["premiere-semaine", owner] as const, staleTime: Infinity, networkMode: "always",
  queryFn: async (): Promise<Premieres> => { const v = await readJSON<Premieres | null>(cle(owner), null); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; },
});

/** `null` tant que le téléphone n'a pas été lu : aucune question ne se pose pour disparaître aussitôt. */
export function usePremieres(owner: string): { reponses: Premieres | null; repondre: (plus: Premieres) => void } {
  const garde = useQueryClient(), reponses = useQuery(lecture(owner)).data ?? null;
  const repondre = useCallback((plus: Premieres) => {
    const { queryKey } = lecture(owner);
    const ecrire = (avant: Premieres) => { const suite = { ...avant, ...plus }; garde.setQueryData(queryKey, suite); return writeJSON(cle(owner), suite); };
    // Le téléphone est déjà lu quand une question se montre : la réponse compte aussitôt.
    const lues = garde.getQueryData(queryKey);
    void (lues ? ecrire(lues) : garde.ensureQueryData(lecture(owner)).then(ecrire)).catch(() => {});
  }, [garde, owner]);
  return { reponses, repondre };
}

/** Une séance vient d'être notée, même datée d'hier : l'Accueil le sait en revenant de l'écran de résultat, pendant une heure. */
const RECENTE = 3_600_000, cleNotee = (owner: string) => ["seance-notee", owner] as const;
export const noter = (garde: QueryClient, owner: string) => { garde.setQueryData(cleNotee(owner), Date.now()); };
export function useVientDeNoter(owner: string): boolean {
  const { data } = useQuery<number>({ queryKey: cleNotee(owner), queryFn: () => 0, enabled: false });
  return Boolean(data) && Date.now() - data! >= 0 && Date.now() - data! < RECENTE;
}
